import {
  browserLocalPersistence,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth } from './client.ts';
import { mapFirebaseAuthError } from './firebaseErrors.ts';

export interface FirebaseAuthActionResult<T = void> {
  readonly ok: boolean;
  readonly data?: T;
  readonly errorCode?: string;
  readonly message?: string;
}

export async function ensureLocalPersistence(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch {
    // Non-fatal in private browsing contexts where persistence falls back to memory.
  }
}

export async function signInWithGooglePopup(): Promise<FirebaseAuthActionResult<User>> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return { ok: false, errorCode: 'firebase/not-configured', message: 'Firebase is not configured.' };
  }
  try {
    await ensureLocalPersistence();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const credential = await signInWithPopup(auth, provider);
    return { ok: true, data: credential.user };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { ok: false, errorCode: mapped.code, message: mapped.message };
  }
}

/**
 * Email/password sign-in helper.
 * Requires the owner to manually enable Email/Password provider in Firebase Console.
 * Note: Public self-registration is intentionally omitted from the public marketing site.
 */
export async function signInWithEmail(
  email: string,
  password: string,
): Promise<FirebaseAuthActionResult<User>> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return { ok: false, errorCode: 'firebase/not-configured', message: 'Firebase is not configured.' };
  }
  try {
    await ensureLocalPersistence();
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    return { ok: true, data: credential.user };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { ok: false, errorCode: mapped.code, message: mapped.message };
  }
}

export async function sendVerificationForCurrentUser(): Promise<FirebaseAuthActionResult> {
  const auth = getFirebaseAuth();
  if (!auth?.currentUser) {
    return { ok: false, errorCode: 'auth/no-current-user', message: 'No signed-in user.' };
  }
  try {
    await sendEmailVerification(auth.currentUser);
    return { ok: true };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { ok: false, errorCode: mapped.code, message: mapped.message };
  }
}

export async function requestPasswordReset(email: string): Promise<FirebaseAuthActionResult> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return { ok: false, errorCode: 'firebase/not-configured', message: 'Firebase is not configured.' };
  }
  try {
    await sendPasswordResetEmail(auth, email.trim());
    return { ok: true };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { ok: false, errorCode: mapped.code, message: mapped.message };
  }
}

export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  const auth = getFirebaseAuth();
  if (!auth?.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function refreshSessionToken(): Promise<FirebaseAuthActionResult<string>> {
  const token = await getFreshIdToken(true);
  if (!token) {
    return { ok: false, errorCode: 'auth/no-current-user', message: 'No active authenticated session.' };
  }
  return { ok: true, data: token };
}

export async function reauthenticateAndDeleteAccount(
  passwordForEmailUser?: string,
): Promise<FirebaseAuthActionResult> {
  const auth = getFirebaseAuth();
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    return { ok: false, errorCode: 'auth/no-current-user', message: 'No signed-in user.' };
  }
  try {
    if (passwordForEmailUser && currentUser.email) {
      const cred = EmailAuthProvider.credential(currentUser.email, passwordForEmailUser);
      await reauthenticateWithCredential(currentUser, cred);
    } else if (
      currentUser.providerData.some((p) => p.providerId === GoogleAuthProvider.PROVIDER_ID)
    ) {
      await reauthenticateWithPopup(currentUser, new GoogleAuthProvider());
    }
    await deleteUser(currentUser);
    return { ok: true };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { ok: false, errorCode: mapped.code, message: mapped.message };
  }
}

export async function signOutFirebase(): Promise<FirebaseAuthActionResult> {
  const auth = getFirebaseAuth();
  if (!auth) return { ok: true };
  try {
    await signOut(auth);
    return { ok: true };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { ok: false, errorCode: mapped.code, message: mapped.message };
  }
}
