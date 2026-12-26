import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AlertTriangle, RefreshCw, ShieldAlert, ShieldOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { evaluateRouteAccess, resolveSafeRedirectPath } from '../../services/auth/authValidation.ts';
import type { AdminRoleCode } from '../../services/auth/authService.ts';
import { BrandMark } from '../BrandMark.tsx';

function StateSurface({
  eyebrow,
  title,
  description,
  icon,
  actions,
}: {
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly icon: ReactNode;
  readonly actions: ReactNode;
}) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[#FAF7F2] dark:bg-[#1F1815] px-4 py-12 text-[#3B2F2A] dark:text-[#F2E8D6]">
      <div className="spatial-glass-panel w-full max-w-lg p-7 sm:p-9 space-y-5 text-center">
        <div className="flex justify-center">
          <BrandMark compact />
        </div>
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#C8A96B]/40 bg-[#F2E8D6]/80 dark:bg-[#2B221E] text-[#7D622D] dark:text-[#C8A96B]">
          {icon}
        </div>
        <div className="space-y-2">
          <p className="neo-eyebrow text-[11px] font-semibold tracking-[0.14em] uppercase">
            {eyebrow}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
            {description}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">{actions}</div>
      </div>
    </main>
  );
}

export function AuthLoadingView({ label = 'Checking your session…' }: { readonly label?: string }) {
  return (
    <main
      role="status"
      aria-live="polite"
      className="min-h-screen flex flex-col items-center justify-center gap-5 bg-[#FAF7F2] dark:bg-[#1F1815] px-4 text-[#3B2F2A] dark:text-[#F2E8D6]"
    >
      <BrandMark compact />
      <div className="spatial-glass-panel px-7 py-5 flex items-center gap-3">
        <span
          aria-hidden="true"
          className="h-4 w-4 rounded-full border-2 border-[#C8A96B]/30 border-t-[#7D622D] dark:border-t-[#C8A96B] animate-spin"
        />
        <span className="text-sm font-medium text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
          {label}
        </span>
      </div>
    </main>
  );
}

export function SuspendedAccountView() {
  const { signOut } = useAuth();
  return (
    <StateSurface
      eyebrow="Account Restricted"
      title="Your account is currently suspended"
      description="Access to the VEPARI AI workspace is disabled for suspended accounts. If you believe this is a mistake, contact our support team through the public contact page."
      icon={<ShieldOff className="h-5 w-5 text-[#9E4C3C] dark:text-[#E28A79]" />}
      actions={
        <>
          <Link to="/contact" className="neo-btn-primary px-5 py-2.5 text-sm font-semibold">
            Contact Support
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="neo-btn-secondary px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            Sign Out
          </button>
        </>
      }
    />
  );
}

export function ProfileErrorView({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry: () => void;
}) {
  const { signOut } = useAuth();
  return (
    <StateSurface
      eyebrow="Profile Unavailable"
      title="We could not verify your account profile"
      description={message}
      icon={<AlertTriangle className="h-5 w-5 text-[#9E4C3C] dark:text-[#E28A79]" />}
      actions={
        <>
          <button
            type="button"
            onClick={onRetry}
            className="neo-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="neo-btn-secondary px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            Sign Out
          </button>
        </>
      }
    />
  );
}

export function AccessDeniedView({
  title = 'Access restricted',
  description = 'Your current account does not hold the required platform role to view this console.',
  backTo = '/app',
  backLabel = 'Return to Workspace',
}: {
  readonly title?: string;
  readonly description?: string;
  readonly backTo?: string;
  readonly backLabel?: string;
}) {
  return (
    <StateSurface
      eyebrow="Permission Denied"
      title={title}
      description={description}
      icon={<ShieldAlert className="h-5 w-5 text-[#9E4C3C] dark:text-[#E28A79]" />}
      actions={
        <>
          <Link to={backTo} className="neo-btn-primary px-5 py-2.5 text-sm font-semibold">
            {backLabel}
          </Link>
          <Link to="/" className="neo-btn-secondary px-5 py-2.5 text-sm font-semibold">
            Public Website
          </Link>
        </>
      }
    />
  );
}

function buildSignInRedirect(pathname: string, search: string): string {
  const safeNext = resolveSafeRedirectPath(`${pathname}${search}`, '/app');
  return `/auth/sign-in?next=${encodeURIComponent(safeNext)}`;
}

export function ProtectedRoute({ children }: { readonly children: ReactNode }) {
  const { authReady, user, emailVerified, profileLoading, profileError, profile, refreshProfile } =
    useAuth();
  const location = useLocation();

  const decision = evaluateRouteAccess({
    authReady,
    hasUser: Boolean(user),
    emailVerified,
    profileLoading,
    profileError: Boolean(profileError),
    accountStatus: profile?.accountStatus ?? null,
    requireVerified: true,
  });

  if (decision === 'loading') return <AuthLoadingView />;
  if (decision === 'sign-in') {
    return <Navigate to={buildSignInRedirect(location.pathname, location.search)} replace />;
  }
  if (decision === 'verify-email') {
    return <Navigate to="/auth/verify-email" replace />;
  }
  if (decision === 'profile-error') {
    return (
      <ProfileErrorView
        message={profileError ?? 'Please check your connection and try again.'}
        onRetry={() => void refreshProfile()}
      />
    );
  }
  if (decision === 'suspended') {
    return <SuspendedAccountView />;
  }

  return <>{children}</>;
}

/**
 * Ensures an authenticated user has verified their email address without enforcing
 * a business link or admin marker.
 */
export function VerifiedEmailGuard({ children }: { readonly children: ReactNode }) {
  const { authReady, user, emailVerified } = useAuth();
  const location = useLocation();

  if (!authReady) return <AuthLoadingView />;
  if (!user) {
    return <Navigate to={buildSignInRedirect(location.pathname, location.search)} replace />;
  }
  if (!emailVerified) {
    return <Navigate to="/auth/verify-email" replace />;
  }
  return <>{children}</>;
}

/**
 * Phase 2 foundation guard: validates that an authenticated, verified user has
 * an active business context when business-scoped screens are introduced.
 */
export function BusinessRoleGuard({
  children,
  fallbackTo = '/app/onboarding',
}: {
  readonly children: ReactNode;
  readonly fallbackTo?: string;
}) {
  const { activeBusinessId } = useAuth();
  return (
    <ProtectedRoute>
      {activeBusinessId ? <>{children}</> : <Navigate to={fallbackTo} replace />}
    </ProtectedRoute>
  );
}

export function AdminGuard({
  children,
  allowedRoles,
}: {
  readonly children: ReactNode;
  readonly allowedRoles?: readonly AdminRoleCode[];
}) {
  const {
    authReady,
    user,
    emailVerified,
    profileLoading,
    profileError,
    profile,
    adminRole,
    refreshProfile,
  } = useAuth();
  const location = useLocation();

  const decision = evaluateRouteAccess({
    authReady,
    hasUser: Boolean(user),
    emailVerified,
    profileLoading,
    profileError: Boolean(profileError),
    accountStatus: profile?.accountStatus ?? null,
    requireVerified: true,
    requireAdmin: true,
    adminRole,
    allowedAdminRoles: allowedRoles,
  });

  if (decision === 'loading') return <AuthLoadingView label="Verifying administrator access…" />;
  if (decision === 'sign-in') {
    return <Navigate to={buildSignInRedirect(location.pathname, location.search)} replace />;
  }
  if (decision === 'verify-email') {
    return <Navigate to="/auth/verify-email" replace />;
  }
  if (decision === 'profile-error') {
    return (
      <ProfileErrorView
        message={profileError ?? 'Please check your connection and try again.'}
        onRetry={() => void refreshProfile()}
      />
    );
  }
  if (decision === 'suspended') {
    return <SuspendedAccountView />;
  }
  if (decision === 'denied') {
    return (
      <AccessDeniedView
        title="Administrator access required"
        description="This area is restricted to verified platform administrators provisioned in Firebase Console."
      />
    );
  }

  return <>{children}</>;
}
