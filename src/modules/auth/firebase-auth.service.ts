import {
  Injectable,
  Logger,
  UnauthorizedException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { initializeApp, getApps, cert, type App as FirebaseApp } from 'firebase-admin/app';
import { getAuth as firebaseGetAuth, type Auth as FirebaseAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { randomBytes } from 'crypto';
import { User } from './entities/user.entity';
import { ApiKey, ApiKeyRole } from './entities/api-key.entity';
import { BrowserSessionService } from './browser-session.service';
import {
  formatSessionSetCookie,
  formatSessionClearCookie,
  isSecureCookieRequest,
} from './browser-session.util';
import { resolveClientIp } from '../../common/utils/ip';
import { ConfigService } from '@nestjs/config';
import type { Response, Request } from 'express';
import { EngineFactory } from '../../engine/engine.factory';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '../audit/entities/audit-log.entity';
import { AuthService } from './auth.service';

/**
 * Firebase Admin SDK app instance. Initialized once from the NestJS ConfigModule configuration.
 */
let firebaseApp: FirebaseApp | null = null;

function getFirebaseApp(configService: ConfigService): FirebaseApp {
  if (firebaseApp) return firebaseApp;

  const firebaseConfig = configService.get<{
    projectId?: string;
    clientEmail?: string;
    privateKey?: string;
  }>('firebase');

  const projectId = firebaseConfig?.projectId;
  const clientEmail = firebaseConfig?.clientEmail;
  const privateKey = firebaseConfig?.privateKey?.replace(/\\n/g, '\n');

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      'Firebase Admin SDK not configured: set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY environment variables',
    );
  }

  if (getApps().length === 0) {
    firebaseApp = initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });
  } else {
    firebaseApp = getApps()[0];
  }

  return firebaseApp;
}

let firebaseAuth: FirebaseAuth | null = null;

function getFirebaseAuth(configService: ConfigService): FirebaseAuth {
  if (firebaseAuth) return firebaseAuth;
  firebaseAuth = firebaseGetAuth(getFirebaseApp(configService));
  return firebaseAuth;
}

@Injectable()
export class FirebaseAuthService {
  private readonly logger = new Logger(FirebaseAuthService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(ApiKey)
    private readonly apiKeyRepository: Repository<ApiKey>,
    private readonly browserSessionService: BrowserSessionService,
    @Inject(forwardRef(() => AuthService))
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    private readonly engineFactory: EngineFactory,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Verify a Firebase ID token and return the decoded claims.
   * Throws UnauthorizedException if the token is invalid or expired.
   */
  async verifyIdToken(idToken: string): Promise<DecodedIdToken> {
    try {
      getFirebaseApp(this.configService);
      const decoded = await getFirebaseAuth(this.configService).verifyIdToken(idToken);
      return decoded;
    } catch (error) {
      this.logger.warn(
        `Firebase ID token verification failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new UnauthorizedException('Invalid or expired Firebase ID token');
    }
  }

  /**
   * Find or create a User from Firebase claims, and ensure an ApiKey exists for them.
   */
  async findOrCreateUser(decodedToken: DecodedIdToken): Promise<{ user: User; apiKey: ApiKey }> {
    const { uid, email, name, email_verified: emailVerified } = decodedToken;

    if (!email) {
      throw new UnauthorizedException('Firebase account has no email address');
    }

    // Find or create User
    let user = await this.userRepository.findOne({ where: { firebaseUid: uid } });

    if (!user) {
      // Try to find by email (in case user was created before Firebase linking)
      user = await this.userRepository.findOne({ where: { email } });
      if (user) {
        // Link existing user to Firebase UID
        user.firebaseUid = uid;
        user.displayName = name ?? user.displayName;
        user.isEmailVerified = emailVerified ?? user.isEmailVerified;
        user = await this.userRepository.save(user);
      } else {
        // Create new user
        user = this.userRepository.create({
          firebaseUid: uid,
          email,
          displayName: name ?? null,
          role: 'viewer',
          isEmailVerified: emailVerified ?? false,
        });
        user = await this.userRepository.save(user);
      }
    } else {
      // Update user info from Firebase
      user.email = email;
      user.displayName = name ?? user.displayName;
      user.isEmailVerified = emailVerified ?? user.isEmailVerified;
      user = await this.userRepository.save(user);
    }

    // Find or create an ApiKey for this user (for browser session linkage)
    let apiKey = await this.apiKeyRepository.findOne({
      where: { name: `firebase-user-${user.id}` },
    });

    if (!apiKey) {
      const rawKey = `owa_firebase_${randomBytes(16).toString('hex')}`;
      apiKey = this.apiKeyRepository.create({
        name: `firebase-user-${user.id}`,
        keyPrefix: rawKey.slice(0, 12),
        role: user.role as ApiKeyRole,
        isActive: true,
      });
      // Hash the raw key using the same method as AuthService
      const { hashApiKey } = await import('./api-key-hash.js');
      apiKey.keyHash = hashApiKey(rawKey);
      apiKey = await this.apiKeyRepository.save(apiKey);
    } else {
      // Sync role from user
      if (apiKey.role !== user.role) {
        apiKey.role = user.role as ApiKeyRole;
        apiKey = await this.apiKeyRepository.save(apiKey);
      }
    }

    return { user, apiKey };
  }

  /**
   * Create a browser session for the authenticated Firebase user.
   * Sets the HttpOnly session cookie on the response.
   */
  async createBrowserSession(
    user: User,
    apiKey: ApiKey,
    req: Request,
    res: Response,
  ): Promise<{ valid: boolean; role: string; userId: string; email: string; displayName?: string }> {
    const trustedProxies = this.configService.get<string[]>('security.trustedProxies') ?? [];
    const secureOverride = this.configService.get<boolean | undefined>('auth.dashboardSessionCookieSecure');
    const secure = isSecureCookieRequest(req, trustedProxies, secureOverride);

    const { token, session, ttlMs } = await this.browserSessionService.createSession(apiKey);

    res.setHeader('Set-Cookie', formatSessionSetCookie(token, Math.floor(ttlMs / 1000), secure));
    res.setHeader('Cache-Control', 'no-store');

    await this.auditService.logInfo(AuditAction.BROWSER_SESSION_CREATED, {
      apiKey,
      ipAddress: resolveClientIp(req, trustedProxies),
      userAgent: req.headers?.['user-agent'],
      method: req.method,
      path: req.path,
      metadata: { browserSessionId: session.id, userId: user.id, authProvider: 'firebase' },
    });

    return {
      valid: true,
      role: user.role,
      userId: user.id,
      email: user.email,
      displayName: user.displayName ?? undefined,
    };
  }

  /**
   * Clear the browser session cookie (logout).
   */
  clearBrowserSession(res: Response, req: Request): void {
    const trustedProxies = this.configService.get<string[]>('security.trustedProxies') ?? [];
    const secureOverride = this.configService.get<boolean | undefined>('auth.dashboardSessionCookieSecure');
    const secure = isSecureCookieRequest(req, trustedProxies, secureOverride);
    res.setHeader('Set-Cookie', formatSessionClearCookie(secure));
    res.setHeader('Cache-Control', 'no-store');
  }

  /**
   * Get user by ID.
   */
  async getUserById(userId: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id: userId } });
  }

  /**
   * Get user by email.
   */
  async getUserByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { email } });
  }
}
