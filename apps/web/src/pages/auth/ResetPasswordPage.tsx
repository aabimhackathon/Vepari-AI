import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  formatCooldownLabel,
  getCooldownRemainingMs,
  sendPasswordReset,
  validateResetEmailInput,
} from '../../services/auth/authService.ts';
import { AuthShell } from './AuthShell.tsx';

const RESET_COOLDOWN_KEY = 'vepari_reset_email_last_sent';

function readLastReset(): number | null {
  try {
    const raw = window.sessionStorage.getItem(RESET_COOLDOWN_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export default function ResetPasswordPage() {
  const { firebaseConfigured, user } = useAuth();
  const [email, setEmail] = useState(user?.email ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    getCooldownRemainingMs(readLastReset()),
  );

  useEffect(() => {
    if (remainingMs <= 0) return;
    const timer = window.setInterval(() => {
      setRemainingMs(getCooldownRemainingMs(readLastReset()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [remainingMs]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitted(false);

    if (remainingMs > 0) return;

    const validated = validateResetEmailInput(email);
    if (!validated.ok) {
      setError(validated.message);
      return;
    }

    setSubmitting(true);
    const result = await sendPasswordReset(validated.email);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    const now = Date.now();
    try {
      window.sessionStorage.setItem(RESET_COOLDOWN_KEY, String(now));
    } catch {
      // sessionStorage may be unavailable
    }
    setRemainingMs(getCooldownRemainingMs(now));
    setSubmitted(true);
  };

  return (
    <AuthShell
      eyebrow="Password Recovery"
      title="Reset your password"
      subtitle="Enter your email address. If a matching email/password account exists, Firebase Authentication will send a reset link."
      footer={
        <span>
          Remembered your password?{' '}
          <Link
            to="/auth/sign-in"
            className="font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline"
          >
            Return to Sign In
          </Link>
        </span>
      }
    >
      {error && (
        <div
          role="alert"
          className="rounded-[4px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#9E4C3C] dark:text-[#E28A79] flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {submitted && (
        <div
          role="status"
          className="rounded-[4px] border border-[#5A6B4F]/35 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#B9CEAA] flex items-start gap-2.5"
        >
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            If an eligible account is registered for that address, a password reset link has been sent. Please check your inbox and spam folder.
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="reset-email" className="block text-xs font-semibold tracking-wide">
            Email address
          </label>
          <input
            id="reset-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="neo-inset-well w-full px-3.5 py-2.5 text-sm text-[#3B2F2A] dark:text-[#F2E8D6] placeholder:text-[#3B2F2A]/45 dark:placeholder:text-[#F2E8D6]/45 focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
            placeholder="you@example.com"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || remainingMs > 0 || !firebaseConfigured}
          className="w-full neo-btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <KeyRound className="h-4 w-4" />
          )}
          <span>
            {remainingMs > 0
              ? `Try again in ${formatCooldownLabel(remainingMs)}`
              : submitting
                ? 'Sending link…'
                : 'Send Reset Link'}
          </span>
        </button>
      </form>
    </AuthShell>
  );
}
