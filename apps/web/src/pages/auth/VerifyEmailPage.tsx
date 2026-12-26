import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  formatCooldownLabel,
  getCooldownRemainingMs,
  sendVerificationEmail,
} from '../../services/auth/authService.ts';
import { resolveSafeRedirectPath } from '../../services/auth/authValidation.ts';
import { AuthShell } from './AuthShell.tsx';

const COOLDOWN_STORAGE_KEY = 'vepari_verify_email_last_sent';

function readLastSent(): number | null {
  try {
    const raw = window.sessionStorage.getItem(COOLDOWN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export default function VerifyEmailPage() {
  const { authReady, user, emailVerified, refreshAuthUser, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialWarning = (location.state as { verificationWarning?: string } | null)
    ?.verificationWarning;
  const nextTarget = resolveSafeRedirectPath(searchParams.get('next'), '/app');

  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialWarning ?? null);
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    getCooldownRemainingMs(readLastSent()),
  );

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      navigate('/auth/sign-in', { replace: true });
      return;
    }
    if (emailVerified) {
      navigate(nextTarget, { replace: true });
    }
  }, [authReady, emailVerified, navigate, nextTarget, user]);

  useEffect(() => {
    if (remainingMs <= 0) return;
    const timer = window.setInterval(() => {
      setRemainingMs(getCooldownRemainingMs(readLastSent()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [remainingMs]);

  const handleCheckVerification = async () => {
    setChecking(true);
    setError(null);
    setNotice(null);
    const updated = await refreshAuthUser();
    setChecking(false);

    if (updated?.emailVerified) {
      setNotice('Email verified. Taking you to your workspace…');
      navigate(nextTarget, { replace: true });
    } else {
      setNotice(
        'Your email is not verified yet. Open the verification link in your inbox, then check again.',
      );
    }
  };

  const handleResend = async () => {
    if (remainingMs > 0) return;
    setResending(true);
    setError(null);
    setNotice(null);
    const result = await sendVerificationEmail();
    setResending(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    const now = Date.now();
    try {
      window.sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(now));
    } catch {
      // sessionStorage may be unavailable
    }
    setRemainingMs(getCooldownRemainingMs(now));
    setNotice('A fresh verification email has been sent. Please check your inbox and spam folder.');
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      navigate('/auth/sign-in', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Email Verification"
      title="Confirm your email address"
      subtitle="Verified email is required before your profile record is created or workspace routes are unlocked."
      footer={
        <span>
          Wrong account?{' '}
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline disabled:opacity-60 cursor-pointer"
          >
            {signingOut ? 'Signing out…' : 'Sign in with a different email'}
          </button>
        </span>
      }
    >
      <div className="neo-inset-well p-4 flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C8A96B]/40 bg-[#FAF7F2] dark:bg-[#2B221E] text-[#7D622D] dark:text-[#C8A96B]">
          <MailCheck className="h-4 w-4" />
        </span>
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Pending Verification
          </p>
          <p className="text-sm font-medium break-all">
            {user?.email ?? 'Signed-in account'}
          </p>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 leading-relaxed">
            Click the verification link sent by Firebase Authentication. After confirming, select &ldquo;Check Verification Status&rdquo; below to refresh your session token.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[4px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#9E4C3C] dark:text-[#E28A79] flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-[4px] border border-[#5A6B4F]/35 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#B9CEAA] flex items-start gap-2.5"
        >
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="space-y-3">
        <button
          type="button"
          disabled={checking}
          onClick={() => void handleCheckVerification()}
          className="w-full neo-btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {checking ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          <span>{checking ? 'Checking status…' : 'Check Verification Status'}</span>
        </button>

        <button
          type="button"
          disabled={resending || remainingMs > 0}
          onClick={() => void handleResend()}
          className="w-full neo-btn-secondary px-5 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {resending && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>
            {remainingMs > 0
              ? `Resend available in ${formatCooldownLabel(remainingMs)}`
              : 'Resend Verification Email'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-[#9E4C3C] dark:text-[#E28A79] hover:underline cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </AuthShell>
  );
}
