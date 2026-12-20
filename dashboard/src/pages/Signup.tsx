import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Languages } from 'lucide-react';
import { GithubIcon } from '../components/GithubIcon';
import { CustomSelect } from '../components/CustomSelect';
import { languageOptions, resolveSupportedLanguage, type SupportedLanguage } from '../i18n';
import { registerWithEmail, signInWithGoogle } from '../services/firebase';
import './Login.css';

interface SignupProps {
  onSignup: (email: string) => void;
  onGoToLogin: () => void;
  notice?: string;
}

export function Signup({ onSignup, notice }: SignupProps) {
  const { t, i18n } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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
      setError(t('signup.emailRequired'));
      return;
    }
    if (!password) {
      setError(t('signup.passwordRequired'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('signup.passwordsDoNotMatch'));
      return;
    }
    if (password.length < 6) {
      setError(t('signup.passwordTooShort'));
      return;
    }

    setIsLoading(true);

    try {
      await registerWithEmail(email, password);
      onSignup(email);
    } catch (err: any) {
      const message = err?.code === 'auth/email-already-in-use'
        ? t('signup.emailAlreadyInUse')
        : err?.message || t('signup.signupFailed');
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setIsLoading(true);
    setError('');
    try {
      await signInWithGoogle();
      onSignup('');
    } catch (err: any) {
      setError(err?.message || t('signup.googleSignupFailed'));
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
            {t('signup.version', {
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
            <label htmlFor="email">{t('signup.email')}</label>
            <div className="input-wrapper">
              <input
                id="email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={t('signup.emailPlaceholder')}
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
            <label htmlFor="password">{t('signup.password')}</label>
            <div className="input-wrapper">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={t('signup.passwordPlaceholder')}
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

          <div className="input-group">
            <label htmlFor="confirmPassword">{t('signup.confirmPassword')}</label>
            <div className="input-wrapper">
              <input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder={t('signup.confirmPasswordPlaceholder')}
                className={error ? 'error' : ''}
              />
            </div>
          </div>

          <button type="submit" className="connect-btn" disabled={isLoading}>
            {isLoading ? t('signup.creatingAccount') : t('signup.createAccount')}
          </button>
        </form>

        <div className="login-divider">
          <span>{t('signup.or')}</span>
        </div>

        <button
          type="button"
          className="connect-btn google-btn"
          onClick={handleGoogleSignup}
          disabled={isLoading}
        >
          {isLoading ? t('signup.connecting') : t('signup.continueWithGoogle')}
        </button>

        <p className="login-help">
          {t('signup.alreadyHaveAccount')}{' '}
          <a href="#" onClick={e => { e.preventDefault(); onGoToLogin(); }} className="login-help-link">
            {t('signup.signIn')}
          </a>
        </p>

        <p className="login-help">
          {t('signup.help')}{' '}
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
