import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from './decorators/auth.decorators';
import { FirebaseAuthService } from './firebase-auth.service';
import { FirebaseLoginDto, FirebaseLoginResponseDto, FirebaseUserDto } from './dto/firebase-auth.dto';

@ApiTags('auth')
@Controller('auth/firebase')
export class FirebaseAuthController {
  constructor(private readonly firebaseAuthService: FirebaseAuthService) {}

  /**
   * Verify a Firebase ID token and establish a browser session.
   * This route is public (no API key required) — it is the entry point for Firebase-authenticated users.
   */
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with Firebase ID token' })
  @ApiBody({ type: FirebaseLoginDto })
  @ApiResponse({ status: 200, description: 'Firebase token verified, browser session established', type: FirebaseLoginResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or expired Firebase ID token' })
  async login(
    @Body() dto: FirebaseLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<FirebaseLoginResponseDto> {
    // Verify the Firebase ID token
    const decodedToken = await this.firebaseAuthService.verifyIdToken(dto.idToken);

    // Find or create the user and their API key
    const { user, apiKey } = await this.firebaseAuthService.findOrCreateUser(decodedToken);

    // Create browser session and set cookie
    const sessionResult = await this.firebaseAuthService.createBrowserSession(user, apiKey, req, res);

    return {
      valid: sessionResult.valid,
      role: sessionResult.role,
      engineType: undefined, // Will be set by the dashboard on session hydration
      scoped: false,
      userId: sessionResult.userId,
      email: sessionResult.email,
      displayName: sessionResult.displayName,
    };
  }

  /**
   * Get the current authenticated Firebase user.
   * Requires an active browser session (set by /auth/firebase/login or /auth/session).
   */
  @Get('me')
  @ApiOperation({ summary: 'Get current Firebase user' })
  @ApiResponse({ status: 200, description: 'Current user details', type: FirebaseUserDto })
  @ApiResponse({ status: 401, description: 'No active session' })
  async me(@Req() req: Request): Promise<FirebaseUserDto> {
    const apiKey = (req as Request & { apiKey?: { id: string; role: string; name?: string } }).apiKey;
    if (!apiKey) {
      throw new UnauthorizedException('No active session');
    }

    const user = await this.firebaseAuthService.getUserById(apiKey.id);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName ?? undefined,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      createdAt: user.createdAt,
    };
  }

  /**
   * Logout: clear the browser session cookie.
   */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout and clear browser session' })
  @ApiResponse({ status: 200, description: 'Session cleared' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<{ ok: boolean }> {
    this.firebaseAuthService.clearBrowserSession(res, req);
    return { ok: true };
  }
}
