import {
  completeGoogleRedirectResult,
  getFirebaseAuth,
  getFreshIdToken,
  reauthenticateAndDeleteAccount,
  refreshSessionToken,
  registerWithEmail,
  reloadCurrentAuthUser,
  requestPasswordReset,
  sendVerificationForCurrentUser,
  signInWithEmail,
  signInWithGooglePopup,
  signInWithGoogleRedirect,
  signOutFirebase,
  type FirebaseAuthActionResult,
} from '../../lib/firebase/index.ts';
import type { User } from 'firebase/auth';

export {
  RESEND_COOLDOWN_MS,
  detectAuthProvider,
  evaluatePasswordStrength,
  evaluateRouteAccess,
  formatCooldownLabel,
  getCooldownRemainingMs,
  isValidEmailAddress,
  normalizeThemePreference,
  resolveSafeRedirectPath,
  sanitizeDisplayName,
  validateRegistrationInput,
  validateResetEmailInput,
  validateSignInInput,
  type AuthProviderKind,
  type PasswordStrengthResult,
  type RegistrationFieldErrors,
  type RegistrationFormInput,
  type RouteAccessDecision,
  type SignInFieldErrors,
} from './authValidation.ts';

export type AdminRoleCode =
  | 'SUPER_ADMIN'
  | 'CONTENT_PUBLISHER'
  | 'CONTENT_EDITOR'
  | 'ENQUIRY_MANAGER';

export function getCurrentAuthUser(): User | null {
  return getFirebaseAuth()?.currentUser ?? null;
}

export function isCurrentUserEmailVerified(): boolean {
  return Boolean(getFirebaseAuth()?.currentUser?.emailVerified);
}

export async function signInWithGoogle(
  rememberSession = true,
): Promise<FirebaseAuthActionResult<User>> {
  return signInWithGooglePopup(rememberSession);
}

export async function signInWithGoogleRedirectFallback(
  rememberSession = true,
): Promise<FirebaseAuthActionResult> {
  return signInWithGoogleRedirect(rememberSession);
}

export async function finishGoogleRedirect(): Promise<FirebaseAuthActionResult<User | null>> {
  return completeGoogleRedirectResult();
}

export async function registerWithEmailPassword(
  email: string,
  password: string,
  displayName: string,
): Promise<FirebaseAuthActionResult<User>> {
  return registerWithEmail(email, password, displayName);
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
  rememberSession = true,
): Promise<FirebaseAuthActionResult<User>> {
  return signInWithEmail(email, password, rememberSession);
}

export async function sendVerificationEmail(): Promise<FirebaseAuthActionResult> {
  return sendVerificationForCurrentUser();
}

export async function reloadAuthUser(): Promise<FirebaseAuthActionResult<User>> {
  return reloadCurrentAuthUser();
}

export async function sendPasswordReset(email: string): Promise<FirebaseAuthActionResult> {
  return requestPasswordReset(email);
}

export async function getActiveIdToken(forceRefresh = false): Promise<string | null> {
  return getFreshIdToken(forceRefresh);
}

export async function refreshSession(): Promise<FirebaseAuthActionResult<string>> {
  return refreshSessionToken();
}

export async function deleteAccountWithReauth(
  passwordForEmailUser?: string,
  options?: { deleteProfileBeforeAuth?: () => Promise<void> },
): Promise<FirebaseAuthActionResult> {
  return reauthenticateAndDeleteAccount(passwordForEmailUser, options);
}

export async function signOutUser(): Promise<FirebaseAuthActionResult> {
  return signOutFirebase();
}
