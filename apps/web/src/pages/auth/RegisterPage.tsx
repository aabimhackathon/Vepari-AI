import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Check, Eye, EyeOff, Loader2, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  evaluatePasswordStrength,
  registerWithEmailPassword,
  signInWithGoogle,
  signInWithGoogleRedirectFallback,
  validateRegistrationInput,
  type RegistrationFieldErrors,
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

const STRENGTH_COLORS = [
  'bg-[#9E4C3C]',
  'bg-[#B45B4A]',
  'bg-[#C8A96B]',
  'bg-[#5A6B4F]',
  'bg-[#4A6B45]',
];

export default function RegisterPage() {
  const { authReady, firebaseConfigured, user, emailVerified } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegistrationFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);
  const [submitting, setSubmitting] = useState<'email' | 'google' | 'redirect' | null>(null);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  useEffect(() => {
    if (!authReady || !user || submitting !== null) return;
    navigate(emailVerified ? '/app' : '/auth/verify-email', { replace: true });
  }, [authReady, emailVerified, navigate, submitting, user]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setShowRedirectFallback(false);

    const validated = validateRegistrationInput({
      fullName,
      email,
      password,
      confirmPassword,
      acceptedTerms,
    });

    if (!validated.ok) {
      setFieldErrors(validated.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting('email');
    const result = await registerWithEmailPassword(
      validated.email,
      validated.password,
      validated.fullName,
    );

    if (!result.ok) {
      setSubmitting(null);
      setFormError(result.message);
      return;
    }

    navigate('/auth/verify-email', {
      replace: true,
      state: result.warning ? { verificationWarning: result.warning } : undefined,
    });
  };

  const handleGooglePopup = async () => {
    setFormError(null);
    setShowRedirectFallback(false);
    setSubmitting('google');
    const result = await signInWithGoogle(true);
    if (!result.ok) {
      setSubmitting(null);
      setFormError(result.message);
      if (result.errorCode === 'auth/popup-blocked') {
        setShowRedirectFallback(true);
      }
      return;
    }
    navigate(result.data.emailVerified ? '/app' : '/auth/verify-email', { replace: true });
  };

  const handleGoogleRedirect = async () => {
    setFormError(null);
    setSubmitting('redirect');
    const result = await signInWithGoogleRedirectFallback(true);
    if (!result.ok) {
      setSubmitting(null);
      setFormError(result.message);
    }
  };

  const isBusy = submitting !== null;

  return (
    <AuthShell
      eyebrow="Create Account"
      title="Set up your VEPARI AI account"
      subtitle="Register with Google or email and password. Email accounts require verification before accessing the workspace."
      footer={
        <span>
          Already have an account?{' '}
          <Link
            to="/auth/sign-in"
            className="font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline"
          >
            Sign in
          </Link>
        </span>
      }
    >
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
              Continue with Google redirect
            </button>
          )}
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
        <span>Sign up with Google</span>
      </button>

      <div className="relative flex items-center justify-center">
        <span className="w-full border-t border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12" />
        <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-[#3B2F2A]/60 dark:text-[#F2E8D6]/60 bg-[#FAF7F2]/80 dark:bg-[#2B221E]/80 whitespace-nowrap">
          Or register with email
        </span>
        <span className="w-full border-t border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12" />
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="register-name" className="block text-xs font-semibold tracking-wide">
            Full name
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: undefined }));
            }}
            aria-invalid={Boolean(fieldErrors.fullName)}
            aria-describedby={fieldErrors.fullName ? 'register-name-error' : undefined}
            className="neo-inset-well w-full px-3.5 py-2.5 text-sm text-[#3B2F2A] dark:text-[#F2E8D6] placeholder:text-[#3B2F2A]/45 dark:placeholder:text-[#F2E8D6]/45 focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
            placeholder="Your full name"
          />
          {fieldErrors.fullName && (
            <p id="register-name-error" role="alert" className="text-xs text-[#9E4C3C] dark:text-[#E28A79]">
              {fieldErrors.fullName}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="register-email" className="block text-xs font-semibold tracking-wide">
            Email address
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
            }}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
            className="neo-inset-well w-full px-3.5 py-2.5 text-sm text-[#3B2F2A] dark:text-[#F2E8D6] placeholder:text-[#3B2F2A]/45 dark:placeholder:text-[#F2E8D6]/45 focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
            placeholder="you@example.com"
          />
          {fieldErrors.email && (
            <p id="register-email-error" role="alert" className="text-xs text-[#9E4C3C] dark:text-[#E28A79]">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="register-password" className="block text-xs font-semibold tracking-wide">
            Password
          </label>
          <div className="relative">
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'register-password-error' : undefined}
              className="neo-inset-well w-full px-3.5 py-2.5 pr-11 text-sm text-[#3B2F2A] dark:text-[#F2E8D6] placeholder:text-[#3B2F2A]/45 dark:placeholder:text-[#F2E8D6]/45 focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
              placeholder="At least 8 characters"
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

          {password.length > 0 && (
            <div className="pt-1 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">Password strength</span>
                <span className="font-semibold">{strength.label}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                {[0, 1, 2, 3].map((step) => (
                  <span
                    key={step}
                    className={`h-1.5 rounded-full transition-colors ${
                      step < Math.max(1, strength.score)
                        ? STRENGTH_COLORS[strength.score]
                        : 'bg-[#3B2F2A]/12 dark:bg-[#F2E8D6]/12'
                    }`}
                  />
                ))}
              </div>
              <ul className="grid grid-cols-2 gap-1 text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                <li className="inline-flex items-center gap-1">
                  <Check
                    className={`h-3 w-3 ${
                      strength.checks.minLength
                        ? 'text-[#5A6B4F] dark:text-[#9CB08E]'
                        : 'text-[#3B2F2A]/30 dark:text-[#F2E8D6]/30'
                    }`}
                  />
                  8+ characters
                </li>
                <li className="inline-flex items-center gap-1">
                  <Check
                    className={`h-3 w-3 ${
                      strength.checks.hasUpper && strength.checks.hasLower
                        ? 'text-[#5A6B4F] dark:text-[#9CB08E]'
                        : 'text-[#3B2F2A]/30 dark:text-[#F2E8D6]/30'
                    }`}
                  />
                  Upper &amp; lowercase
                </li>
                <li className="inline-flex items-center gap-1">
                  <Check
                    className={`h-3 w-3 ${
                      strength.checks.hasNumber
                        ? 'text-[#5A6B4F] dark:text-[#9CB08E]'
                        : 'text-[#3B2F2A]/30 dark:text-[#F2E8D6]/30'
                    }`}
                  />
                  Contains a number
                </li>
                <li className="inline-flex items-center gap-1">
                  <Check
                    className={`h-3 w-3 ${
                      strength.checks.hasSymbol
                        ? 'text-[#5A6B4F] dark:text-[#9CB08E]'
                        : 'text-[#3B2F2A]/30 dark:text-[#F2E8D6]/30'
                    }`}
                  />
                  Symbol (recommended)
                </li>
              </ul>
            </div>
          )}
          {fieldErrors.password && (
            <p id="register-password-error" role="alert" className="text-xs text-[#9E4C3C] dark:text-[#E28A79]">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="register-confirm" className="block text-xs font-semibold tracking-wide">
            Confirm password
          </label>
          <div className="relative">
            <input
              id="register-confirm"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((p) => ({ ...p, confirmPassword: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={fieldErrors.confirmPassword ? 'register-confirm-error' : undefined}
              className="neo-inset-well w-full px-3.5 py-2.5 pr-11 text-sm text-[#3B2F2A] dark:text-[#F2E8D6] placeholder:text-[#3B2F2A]/45 dark:placeholder:text-[#F2E8D6]/45 focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
              placeholder="Re-enter your password"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#7D622D] dark:text-[#C8A96B] hover:opacity-80 cursor-pointer"
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.confirmPassword && (
            <p id="register-confirm-error" role="alert" className="text-xs text-[#9E4C3C] dark:text-[#E28A79]">
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="register-terms"
            className="flex items-start gap-2.5 text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 cursor-pointer select-none"
          >
            <input
              id="register-terms"
              type="checkbox"
              checked={acceptedTerms}
              aria-invalid={Boolean(fieldErrors.acceptedTerms)}
              aria-describedby={fieldErrors.acceptedTerms ? 'register-terms-error' : undefined}
              onChange={(e) => {
                setAcceptedTerms(e.target.checked);
                if (fieldErrors.acceptedTerms) {
                  setFieldErrors((p) => ({ ...p, acceptedTerms: undefined }));
                }
              }}
              className="mt-0.5 h-4 w-4 rounded border-[#C8A96B]/50 accent-[#3B2F2A] dark:accent-[#C8A96B] shrink-0"
            />
            <span>
              I agree to the{' '}
              <Link
                to="/terms-and-conditions"
                className="underline text-[#7D622D] dark:text-[#C8A96B]"
              >
                Terms &amp; Conditions
              </Link>{' '}
              and{' '}
              <Link
                to="/privacy-policy"
                className="underline text-[#7D622D] dark:text-[#C8A96B]"
              >
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {fieldErrors.acceptedTerms && (
            <p id="register-terms-error" role="alert" className="text-xs text-[#9E4C3C] dark:text-[#E28A79]">
              {fieldErrors.acceptedTerms}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isBusy || !firebaseConfigured}
          className="w-full neo-btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {submitting === 'email' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          <span>{submitting === 'email' ? 'Creating account…' : 'Create Account'}</span>
        </button>
      </form>
    </AuthShell>
  );
}
