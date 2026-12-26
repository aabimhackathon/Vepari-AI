export type AuthProviderKind = 'google.com' | 'password' | 'other';
export type AccountStatusValue = 'ACTIVE' | 'SUSPENDED' | 'PENDING_DELETION';
export type ThemePreferenceValue = 'light' | 'dark' | 'system';

export interface PasswordStrengthResult {
  readonly score: 0 | 1 | 2 | 3 | 4;
  readonly label: 'Very Weak' | 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  readonly meetsMinimum: boolean;
  readonly checks: {
    readonly minLength: boolean;
    readonly hasUpper: boolean;
    readonly hasLower: boolean;
    readonly hasNumber: boolean;
    readonly hasSymbol: boolean;
  };
}

export interface RegistrationFormInput {
  readonly fullName: string;
  readonly email: string;
  readonly password: string;
  readonly confirmPassword: string;
  readonly acceptedTerms: boolean;
}

export interface RegistrationFieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  acceptedTerms?: string;
}

export interface SignInFieldErrors {
  email?: string;
  password?: string;
}

export type RouteAccessDecision =
  | 'loading'
  | 'allow'
  | 'sign-in'
  | 'verify-email'
  | 'suspended'
  | 'profile-error'
  | 'denied';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const RESEND_COOLDOWN_MS = 60_000;

export function sanitizeDisplayName(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim();
}

export function isValidEmailAddress(email: string): boolean {
  const clean = email.trim();
  return clean.length >= 5 && clean.length <= 180 && EMAIL_PATTERN.test(clean);
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };

  let raw = 0;
  if (checks.minLength) raw += 1;
  if (checks.hasUpper && checks.hasLower) raw += 1;
  if (checks.hasNumber) raw += 1;
  if (checks.hasSymbol) raw += 1;
  if (password.length >= 12 && raw >= 3) raw = 4;

  const score = Math.min(4, Math.max(0, raw)) as 0 | 1 | 2 | 3 | 4;
  const labels: Record<0 | 1 | 2 | 3 | 4, PasswordStrengthResult['label']> = {
    0: 'Very Weak',
    1: 'Weak',
    2: 'Fair',
    3: 'Strong',
    4: 'Very Strong',
  };

  return {
    score,
    label: labels[score],
    meetsMinimum: checks.minLength && (checks.hasUpper || checks.hasLower) && checks.hasNumber,
    checks,
  };
}

export function validateSignInInput(
  email: string,
  password: string,
): { ok: true; email: string; password: string } | { ok: false; errors: SignInFieldErrors } {
  const cleanEmail = email.trim().toLowerCase();
  const errors: SignInFieldErrors = {};
  if (!isValidEmailAddress(cleanEmail)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!password || password.length === 0) {
    errors.password = 'Please enter your password.';
  }
  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, email: cleanEmail, password };
}

export function validateRegistrationInput(
  input: RegistrationFormInput,
):
  | { ok: true; fullName: string; email: string; password: string }
  | { ok: false; errors: RegistrationFieldErrors } {
  const cleanName = sanitizeDisplayName(input.fullName);
  const cleanEmail = input.email.trim().toLowerCase();
  const strength = evaluatePasswordStrength(input.password);
  const errors: RegistrationFieldErrors = {};

  if (cleanName.length < 2 || cleanName.length > 100) {
    errors.fullName = 'Please enter your full name (2–100 characters).';
  }
  if (!isValidEmailAddress(cleanEmail)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!strength.meetsMinimum) {
    errors.password = 'Password must be at least 8 characters and include letters and a number.';
  }
  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  if (!input.acceptedTerms) {
    errors.acceptedTerms = 'Please accept the Terms and Conditions and Privacy Policy to continue.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, fullName: cleanName, email: cleanEmail, password: input.password };
}

export function validateResetEmailInput(
  email: string,
): { ok: true; email: string } | { ok: false; message: string } {
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmailAddress(cleanEmail)) {
    return { ok: false, message: 'Please enter a valid email address.' };
  }
  return { ok: true, email: cleanEmail };
}

/**
 * Strictly validates internal redirect destinations to block open redirects
 * and prevent redirect loops back onto `/auth/*`.
 */
export function resolveSafeRedirectPath(rawTarget: string | null | undefined, fallback = '/app'): string {
  if (!rawTarget || typeof rawTarget !== 'string') {
    return fallback;
  }
  const trimmed = rawTarget.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    trimmed.includes('://') ||
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return fallback;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('/auth')) {
    return fallback;
  }
  return trimmed;
}

export function normalizeThemePreference(raw: string | null | undefined): ThemePreferenceValue {
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return 'system';
}

export function detectAuthProvider(
  providerIds: readonly string[] | undefined,
): AuthProviderKind {
  if (!providerIds || providerIds.length === 0) return 'other';
  if (providerIds.includes('google.com')) return 'google.com';
  if (providerIds.includes('password')) return 'password';
  return 'other';
}

export function evaluateRouteAccess(params: {
  readonly authReady: boolean;
  readonly hasUser: boolean;
  readonly emailVerified: boolean;
  readonly profileLoading: boolean;
  readonly profileError: boolean;
  readonly accountStatus: AccountStatusValue | null;
  readonly requireVerified?: boolean;
  readonly requireAdmin?: boolean;
  readonly adminRole?: string | null;
  readonly allowedAdminRoles?: readonly string[];
}): RouteAccessDecision {
  if (!params.authReady) {
    return 'loading';
  }
  if (!params.hasUser) {
    return 'sign-in';
  }
  if ((params.requireVerified ?? true) && !params.emailVerified) {
    return 'verify-email';
  }
  if (params.profileLoading) {
    return 'loading';
  }
  if (params.profileError) {
    return 'profile-error';
  }
  if (params.accountStatus === 'SUSPENDED') {
    return 'suspended';
  }
  if (params.requireAdmin) {
    if (!params.adminRole) {
      return 'denied';
    }
    if (
      params.allowedAdminRoles &&
      params.allowedAdminRoles.length > 0 &&
      !params.allowedAdminRoles.includes(params.adminRole)
    ) {
      return 'denied';
    }
  }
  return 'allow';
}

export interface SyncUserProfileInput {
  readonly uid: string;
  readonly email?: string | null;
  readonly displayName?: string | null;
  readonly photoURL?: string | null;
  readonly localTheme?: ThemePreferenceValue;
  readonly existingProfile: {
    readonly displayName?: string;
    readonly photoURL?: string;
    readonly preferredLanguage?: string;
    readonly themePreference?: ThemePreferenceValue;
    readonly accountStatus?: AccountStatusValue;
  } | null;
}

/**
 * Pure builder for creating or synchronizing `/users/{uid}`.
 * - Never writes role/admin fields or password data.
 * - Never overwrites existing user preferences or displayName on subsequent logins.
 * - Refreshes `lastLoginAt` and `updatedAt` on every sync.
 */
export function buildSyncedUserProfilePayload(
  input: SyncUserProfileInput,
  nowToken: unknown,
):
  | { readonly mode: 'create'; readonly data: Record<string, unknown> }
  | { readonly mode: 'update'; readonly data: Record<string, unknown> }
  | { readonly mode: 'skip'; readonly reason: 'SUSPENDED' } {
  if (!input.existingProfile) {
    const cleanName = input.displayName ? sanitizeDisplayName(input.displayName).slice(0, 100) : '';
    const safePhoto =
      input.photoURL && input.photoURL.startsWith('https://')
        ? input.photoURL.slice(0, 500)
        : undefined;
    const cleanEmail = input.email && isValidEmailAddress(input.email)
      ? input.email.trim().toLowerCase()
      : undefined;

    return {
      mode: 'create',
      data: {
        uid: input.uid,
        ...(cleanEmail ? { email: cleanEmail } : {}),
        ...(cleanName ? { displayName: cleanName } : {}),
        ...(safePhoto ? { photoURL: safePhoto } : {}),
        accountStatus: 'ACTIVE',
        preferredLanguage: 'en-IN',
        themePreference: input.localTheme ?? 'system',
        createdAt: nowToken,
        updatedAt: nowToken,
        lastLoginAt: nowToken,
      },
    };
  }

  if (input.existingProfile.accountStatus === 'SUSPENDED') {
    return { mode: 'skip', reason: 'SUSPENDED' };
  }

  const updatePatch: Record<string, unknown> = {
    lastLoginAt: nowToken,
    updatedAt: nowToken,
  };

  if (!input.existingProfile.displayName && input.displayName) {
    const cleanName = sanitizeDisplayName(input.displayName).slice(0, 100);
    if (cleanName) updatePatch.displayName = cleanName;
  }

  if (!input.existingProfile.photoURL && input.photoURL && input.photoURL.startsWith('https://')) {
    updatePatch.photoURL = input.photoURL.slice(0, 500);
  }

  return { mode: 'update', data: updatePatch };
}

export function getCooldownRemainingMs(
  lastSentAtMs: number | null,
  nowMs = Date.now(),
  cooldownMs = RESEND_COOLDOWN_MS,
): number {
  if (!lastSentAtMs || !Number.isFinite(lastSentAtMs)) return 0;
  return Math.max(0, cooldownMs - (nowMs - lastSentAtMs));
}

export function formatCooldownLabel(remainingMs: number): string {
  const seconds = Math.ceil(remainingMs / 1000);
  return seconds > 0 ? `${seconds}s` : '0s';
}
