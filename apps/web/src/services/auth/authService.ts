import {
  getFirebaseAuth,
  getFreshIdToken,
  reauthenticateAndDeleteAccount,
  refreshSessionToken,
  requestPasswordReset,
  sendVerificationForCurrentUser,
  signInWithEmail,
  signInWithGooglePopup,
  signOutFirebase,
  type FirebaseAuthActionResult,
} from '../../lib/firebase/index.ts';
import type { User } from 'firebase/auth';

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

export async function signInWithGoogle(): Promise<FirebaseAuthActionResult<User>> {
  return signInWithGooglePopup();
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
): Promise<FirebaseAuthActionResult<User>> {
  return signInWithEmail(email, password);
}

export async function sendVerificationEmail(): Promise<FirebaseAuthActionResult> {
  return sendVerificationForCurrentUser();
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
): Promise<FirebaseAuthActionResult> {
  return reauthenticateAndDeleteAccount(passwordForEmailUser);
}

export async function signOutUser(): Promise<FirebaseAuthActionResult> {
  return signOutFirebase();
}
