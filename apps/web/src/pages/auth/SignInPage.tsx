import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  resolveSafeRedirectPath,
  signInWithEmailPassword,
  signInWithGoogle,
  signInWithGoogleRedirectFallback,
  validateSignInInput,
  type SignInFieldErrors,
} from '../../services/auth/authService.ts';
import { AuthShell } from './AuthShell.tsx';

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.3l3.2 2.3C7.7 7.7 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5c-3.7 0-6.8 2-8.4 4.8z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.6-.8 6.1-2.3l-2.8-2.3c-.8.6-1.9 1.1-3.3 1.1-2.5 0-4.7-1.7-5.4-4l-3.2 2.5c1.6 3 4.8 5 8.6 5z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.2-1 2.2-2.1 2.9l2.8 2.3c1.7-1.5 3-3.9 3-7.5z"
      />
    </svg>
  );
}

export default function SignInPage() {
  const { authReady, firebaseConfigured, user, emailVerified, redirectError, clearRedirectError } =
    useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const safeNext = resolveSafeRedirectPath(searchParams.get('next'), '/app');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<SignInFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);
  const [submitting, setSubmitting] = useState<'email' | 'google' | 'redirect' | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    if (redirectError) {
      setFormError(redirectError);
      clearRedirectError();
    }
  }, [clearRedirectError, redirectError]);

  useEffect(() => {
    if (!authReady || !user || submitting !== null) return;
    if (!emailVerified) {
      navigate('/auth/verify-email', { replace: true });
      return;
    }
    navigate(safeNext, { replace: true });
  }, [authReady, emailVerified, navigate, safeNext, submitting, user]);

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setStatusNotice(null);
    setShowRedirectFallback(false);

    const validated = validateSignInInput(email, password);
    if (!validated.ok) {
      setFieldErrors(validated.errors);
      return;
    }
    setFieldErrors({});
    setSubmitting('email');

    const result = await signInWithEmailPassword(
      validated.email,
      validated.password,
      rememberSession,
    );

    if (!result.ok) {
      setSubmitting(null);
      setFormError(result.message);
      return;
    }

    setStatusNotice('Signed in. Preparing your workspace…');
    if (!result.data.emailVerified) {
      navigate('/auth/verify-email', { replace: true });
    } else {
      navigate(safeNext, { replace: true });
    }
  };

  const handleGooglePopup = async () => {
    setFormError(null);
    setStatusNotice(null);
    setShowRedirectFallback(false);
    setSubmitting('google');

    const result = await signInWithGoogle(rememberSession);

    if (!result.ok) {
      setSubmitting(null);
      setFormError(result.message);
      if (result.errorCode === 'auth/popup-blocked') {
        setShowRedirectFallback(true);
      }
      return;
    }

    setStatusNotice('Google account verified. Redirecting…');
    navigate(result.data.emailVerified ? safeNext : '/auth/verify-email', { replace: true });
  };

  const handleGoogleRedirect = async () => {
    setFormError(null);
    setSubmitting('redirect');
    const result = await signInWithGoogleRedirectFallback(rememberSession);
    if (!result.ok) {
      setSubmitting(null);
      setFormError(result.message);
    }
  };

  const isBusy = submitting !== null;

  return (
    <AuthShell
      eyebrow="Sign In"
      title="Welcome back to VEPARI AI"
      subtitle="Access your verified account profile, language preference, and workspace entry."
      footer={
        <span>
          New to VEPARI AI?{' '}
          <Link
            to="/auth/register"
            className="font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline"
          >
            Create an account
          </Link>
        </span>
      }
    >
      {!firebaseConfigured && (
        <div
          role="alert"
          className="rounded-[4px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#9E4C3C] dark:text-[#E28A79] flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>Firebase Authentication is not configured in this environment yet.</span>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="rounded-[4px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#9E4C3C] dark:text-[#E28A79] space-y-2"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{formError}</span>
          </div>
          {showRedirectFallback && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleGoogleRedirect()}
              className="neo-btn-secondary px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {submitting === 'redirect' ? 'Redirecting to Google…' : 'Continue with Google redirect'}
            </button>
          )}
        </div>
      )}

      {statusNotice && (
        <div
          role="status"
          className="rounded-[4px] border border-[#5A6B4F]/35 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#B9CEAA] flex items-center gap-2.5"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      <button
        type="button"
        disabled={isBusy || !firebaseConfigured}
        onClick={() => void handleGooglePopup()}
        className="w-full neo-btn-secondary px-4 py-2.5 text-sm font-semibold flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
      >
        {submitting === 'google' ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <GoogleMark />
        )}
        <span>Continue with Google</span>
      </button>

      <div className="relative flex items-center justify-center">
        <span className="w-full border-t border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12" />
        <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-[#3B2F2A]/60 dark:text-[#F2E8D6]/60 bg-[#FAF7F2]/80 dark:bg-[#2B221E]/80 whitespace-nowrap">
          Or sign in with email
        </span>
        <span className="w-full border-t border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12" />
      </div>

      <form onSubmit={handleEmailSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="signin-email" className="block text-xs font-semibold tracking-wide">
            Email address
          </label>
          <input
            id="signin-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
            }}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'signin-email-error' : undefined}
            className="neo-inset-well w-full px-3.5 py-2.5 text-sm text-[#3B2F2A] dark:text-[#F2E8D6] placeholder:text-[#3B2F2A]/45 dark:placeholder:text-[#F2E8D6]/45 focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
            placeholder="you@example.com"
          />
          {fieldErrors.email && (
            <p id="signin-email-error" role="alert" className="text-xs text-[#9E4C3C] dark:text-[#E28A79]">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="signin-password" className="block text-xs font-semibold tracking-wide">
              Password
            </label>
            <Link
              to="/auth/reset-password"
              className="text-xs font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="signin-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'signin-password-error' : undefined}
              className="neo-inset-well w-full px-3.5 py-2.5 pr-11 text-sm text-[#3B2F2A] dark:text-[#F2E8D6] placeholder:text-[#3B2F2A]/45 dark:placeholder:text-[#F2E8D6]/45 focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
              placeholder="Enter your password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#7D622D] dark:text-[#C8A96B] hover:opacity-80 cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p id="signin-password-error" role="alert" className="text-xs text-[#9E4C3C] dark:text-[#E28A79]">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberSession}
            onChange={(e) => setRememberSession(e.target.checked)}
            className="h-4 w-4 rounded border-[#C8A96B]/50 accent-[#3B2F2A] dark:accent-[#C8A96B]"
          />
          Keep me signed in on this device
        </label>

        <button
          type="submit"
          disabled={isBusy || !firebaseConfigured}
          className="w-full neo-btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {submitting === 'email' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogIn className="h-4 w-4" />
          )}
          <span>{submitting === 'email' ? 'Signing in…' : 'Sign In'}</span>
        </button>
      </form>
    </AuthShell>
  );
}
