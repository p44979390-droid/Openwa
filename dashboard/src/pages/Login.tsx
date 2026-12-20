import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Languages } from 'lucide-react';
import { GithubIcon } from '../components/GithubIcon';
import { CustomSelect } from '../components/CustomSelect';
import { languageOptions, resolveSupportedLanguage, type SupportedLanguage } from '../i18n';
import { authApi } from '../services/api';
import { normalizeDeniedPermissions } from '../utils/authLifecycle';
import { signInWithEmail, signInWithGoogle, getFirebaseIdToken } from '../services/firebase';
import './Login.css';

export interface LoginSessionResult {
  role?: string;
  engineType?: string;
  scoped?: boolean;
  apiKeyId?: string;
  deniedPermissions?: string[];
  userId?: string;
  email?: string;
  displayName?: string;
}

interface LoginProps {
  onLogin: (session: LoginSessionResult) => void;
  onGoToSignup?: () => void;
  notice?: string;
}

export function Login({ onLogin, onGoToSignup, notice }: LoginProps) {
  const { t, i18n } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const currentLang = resolveSupportedLanguage(i18n.resolvedLanguage || i18n.language);

  const changeLanguage = (language: SupportedLanguage) => {
    void i18n.changeLanguage(language);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email) {
      setError(t('login.emailRequired'));
      return;
    }
    if (!password) {
      setError(t('login.passwordRequired'));
      return;
    }

    setIsLoading(true);

    try {
      // Sign in with Firebase
      await signInWithEmail(email, password);

      // Get Firebase ID token
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        setError(t('login.tokenFailed'));
        return;
    }

      // Exchange Firebase ID token for OpenWA browser session
      const response = await authApi.createFirebaseSession(idToken);

      if (response.ok) {
        const data: {
          valid?: unknown;
          role?: string;
          engineType?: string;
          scoped?: unknown;
          apiKeyId?: unknown;
          userId?: unknown;
          email?: unknown;
          displayName?: unknown;
          deniedPermissions?: unknown;
        } = await response.json().catch(() => ({}));

        if (data.valid !== true) {
          setError(t('login.connectionError'));
          return;
        }

        if ((await authApi.getSession()).status === 401) {
          setError(t('login.sessionNotKept'));
          return;
        }

        setEmail('');
        setPassword('');
        onLogin({
          role: typeof data.role === 'string' ? data.role : 'viewer',
          engineType: typeof data.engineType === 'string' ? data.engineType : undefined,
          scoped: data.scoped === true,
          apiKeyId: typeof data.apiKeyId === 'string' && data.apiKeyId.length > 0 ? data.apiKeyId : undefined,
          userId: typeof data.userId === 'string' ? data.userId : undefined,
          email: typeof data.email === 'string' ? data.email : undefined,
          displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
          deniedPermissions: normalizeDeniedPermissions(data.deniedPermissions),
        });
      } else {
        const errorData: { message?: unknown } = await response.json().catch(() => ({}));
        const reason = response.status < 500 && typeof errorData.message === 'string' ? errorData.message : '';
        setError(reason || t(response.status === 401 ? 'login.invalidCredentials' : 'login.connectionError'));
      }
    } catch (err: any) {
      const message = err?.code === 'auth/wrong-password' || err?.code === 'auth/user-not-found'
        ? t('login.invalidCredentials')
        : err?.message || t('login.connectionError');
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError('');

    try {
      await signInWithGoogle();

      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        setError(t('login.tokenFailed'));
        return;
      }

      const response = await authApi.createFirebaseSession(idToken);

      if (response.ok) {
        const data: {
          valid?: unknown;
          role?: string;
          engineType?: string;
          scoped?: unknown;
          apiKeyId?: unknown;
          userId?: unknown;
          email?: unknown;
          displayName?: unknown;
          deniedPermissions?: unknown;
        } = await response.json().catch(() => ({}));

        if (data.valid !== true) {
          setError(t('login.connectionError'));
          return;
        }

        if ((await authApi.getSession()).status === 401) {
          setError(t('login.sessionNotKept'));
          return;
        }

        setEmail('');
        setPassword('');
        onLogin({
          role: typeof data.role === 'string' ? data.role : 'viewer',
          engineType: typeof data.engineType === 'string' ? data.engineType : undefined,
          scoped: data.scoped === true,
          apiKeyId: typeof data.apiKeyId === 'string' && data.apiKeyId.length > 0 ? data.apiKeyId : undefined,
          userId: typeof data.userId === 'string' ? data.userId : undefined,
          email: typeof data.email === 'string' ? data.email : undefined,
          displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
          deniedPermissions: normalizeDeniedPermissions(data.deniedPermissions),
        });
      } else {
        const errorData: { message?: unknown } = await response.json().catch(() => ({}));
        const reason = response.status < 500 && typeof errorData.message === 'string' ? errorData.message : '';
        setError(reason || t(response.status === 401 ? 'login.invalidCredentials' : 'login.connectionError'));
      }
    } catch (err: any) {
      setError(err?.message || t('login.googleLoginFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-logo">
          <img src="/openwa_logo.webp" alt="OpenWA" className="logo-icon" />
          <span className="version-info">
            {t('login.version', {
              version: __APP_VERSION__,
              date: new Date(__BUILD_TIME__).toISOString().slice(0, 10).replace(/-/g, ''),
            })}
          </span>
        </div>

        <div className="login-language">
          <Languages size={18} />
          <CustomSelect
            value={currentLang}
            onChange={value => changeLanguage(value as SupportedLanguage)}
            options={languageOptions.map(opt => ({ value: opt.value, label: opt.label }))}
            ariaLabel={t('common.language')}
          />
        </div>

        {notice && (
          <div className="login-notice" role="alert">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          <div className="input-group">
            <label htmlFor="email">{t('login.email')}</label>
            <div className="input-wrapper">
              <input
                id="email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={t('login.emailPlaceholder')}
                className={error ? 'error' : ''}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'email-error' : undefined}
              />
            </div>
            {error && (
              <span id="email-error" className="error-message" role="alert">
                {error}
              </span>
            )}
          </div>

          <div className="input-group">
            <label htmlFor="password">{t('login.password')}</label>
            <div className="input-wrapper">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={t('login.passwordPlaceholder')}
                className={error ? 'error' : ''}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'password-error' : undefined}
              />
              <button
                type="button"
                className="toggle-visibility"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? t('common.hidePassword') : t('common.showPassword')}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            {error && (
              <span id="password-error" className="error-message" role="alert">
                {error}
              </span>
            )}
          </div>

          <button type="submit" className="connect-btn" disabled={isLoading}>
            {isLoading ? t('login.signingIn') : t('login.signIn')}
          </button>
        </form>

        <div className="login-divider">
          <span>{t('login.or')}</span>
        </div>

        <button
          type="button"
          className="connect-btn google-btn"
          onClick={handleGoogleLogin}
          disabled={isLoading}
        >
          {isLoading ? t('login.connecting') : t('login.continueWithGoogle')}
        </button>

        <p className="login-help">
          {t('login.dontHaveAccount')}{' '}
          <a href="#" onClick={e => { e.preventDefault(); onGoToSignup?.(); }} className="login-help-link">
            {t('login.signUp')}
          </a>
        </p>

        <p className="login-help">
          {t('login.help')}{' '}
          <a href="https://docs.open-wa.org" target="_blank" rel="noopener noreferrer">
            {t('login.viewDocs')}
          </a>
        </p>
      </div>

      <footer className="login-footer">
        <span>{t('login.footer')}</span>
        <a
          href="https://github.com/rmyndharis/OpenWA"
          target="_blank"
          rel="noopener noreferrer"
          className="github-link"
          aria-label="GitHub"
        >
          <GithubIcon size={18} />
        </a>
      </footer>
    </div>
  );
}
