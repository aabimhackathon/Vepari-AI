import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getRedirectResult,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  reauthenticateWithRedirect,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth } from './client.ts';
import { mapFirebaseAuthError } from './firebaseErrors.ts';

export type FirebaseAuthActionResult<T = undefined> =
  | (T extends undefined
      ? { readonly ok: true; readonly data?: T; readonly warning?: string }
      : { readonly ok: true; readonly data: T; readonly warning?: string })
  | { readonly ok: false; readonly errorCode?: string; readonly message: string };

export async function ensureLocalPersistence(): Promise<void> {
  await setAuthPersistence(true);
}

export async function setAuthPersistence(rememberSession: boolean): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  try {
    await setPersistence(
      auth,
      rememberSession ? browserLocalPersistence : browserSessionPersistence,
    );
  } catch {
    // Non-fatal in private browsing contexts where persistence falls back to memory.
  }
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export async function signInWithGooglePopup(
  rememberSession = true,
): Promise<FirebaseAuthActionResult<User>> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return { ok: false, errorCode: 'firebase/not-configured', message: 'Firebase is not configured.' };
  }
  try {
    await setAuthPersistence(rememberSession);
    const credential = await signInWithPopup(auth, buildGoogleProvider());
    return { ok: true, data: credential.user };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { ok: false, errorCode: mapped.code, message: mapped.message };
  }
}

export async function signInWithGoogleRedirect(
  rememberSession = true,
): Promise<FirebaseAuthActionResult> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return { ok: false, errorCode: 'firebase/not-configured', message: 'Firebase is not configured.' };
  }
  try {
    await setAuthPersistence(rememberSession);
    await signInWithRedirect(auth, buildGoogleProvider());
    return { ok: true };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { ok: false, errorCode: mapped.code, message: mapped.message };
  }
}

export async function completeGoogleRedirectResult(): Promise<FirebaseAuthActionResult<User | null>> {
  const auth = getFirebaseAuth();
  if (!auth) return { ok: true, data: null };
  try {
    const credential = await getRedirectResult(auth);
    return { ok: true, data: credential?.user ?? null };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { ok: false, errorCode: mapped.code, message: mapped.message };
  }
}

/**
 * Registers a new Email/Password user, sets display name on Auth profile,
 * and requests email verification. Firestore profile creation waits until
 * `email_verified == true` per firestore.rules.
 */
export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string,
): Promise<FirebaseAuthActionResult<User>> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return { ok: false, errorCode: 'firebase/not-configured', message: 'Firebase is not configured.' };
  }
  try {
    await setAuthPersistence(true);
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = displayName.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, 100);
    if (cleanName) {
      await updateProfile(credential.user, { displayName: cleanName }).catch(() => {
        // Non-fatal; user can update display name after verifying email.
      });
    }
    let warning: string | undefined;
    try {
      await sendEmailVerification(credential.user);
    } catch {
      warning = 'Your account was created, but the verification email could not be sent automatically. Use the resend button below.';
    }
    return { ok: true, data: credential.user, warning };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { ok: false, errorCode: mapped.code, message: mapped.message };
  }
}

export async function signInWithEmail(
  email: string,
  password: string,
  rememberSession = true,
): Promise<FirebaseAuthActionResult<User>> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return { ok: false, errorCode: 'firebase/not-configured', message: 'Firebase is not configured.' };
  }
  try {
    await setAuthPersistence(rememberSession);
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

export async function reloadCurrentAuthUser(): Promise<FirebaseAuthActionResult<User>> {
  const auth = getFirebaseAuth();
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    return { ok: false, errorCode: 'auth/no-current-user', message: 'No signed-in user.' };
  }
  try {
    await reload(currentUser);
    // Refresh the ID token so updated `email_verified` claims reach Firestore Security Rules immediately.
    if (currentUser.emailVerified) {
      await currentUser.getIdToken(true);
    }
    return { ok: true, data: auth.currentUser ?? currentUser };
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

/**
 * Re-authenticates the current user FIRST, optionally cleans up the user's
 * own Firestore profile document while the token is still valid, and then
 * deletes the Firebase Authentication account.
 * Note: Associated multi-tenant business records are NOT automatically deleted.
 */
export async function reauthenticateAndDeleteAccount(
  passwordForEmailUser?: string,
  options?: {
    readonly deleteProfileBeforeAuth?: () => Promise<void>;
  },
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
      try {
        await reauthenticateWithPopup(currentUser, buildGoogleProvider());
      } catch (popupError) {
        const code = (popupError as { code?: string } | null)?.code;
        if (code === 'auth/popup-blocked') {
          try {
            window.sessionStorage.setItem('vepari_pending_google_reauth', '1');
          } catch {
            // sessionStorage may be unavailable
          }
          await reauthenticateWithRedirect(currentUser, buildGoogleProvider());
          return {
            ok: false,
            errorCode: 'auth/reauth-redirect-started',
            message:
              'Your browser blocked the Google confirmation popup. Redirecting to confirm your account — please repeat deletion after returning.',
          };
        }
        throw popupError;
      }
    } else {
      return {
        ok: false,
        errorCode: 'auth/requires-recent-login',
        message: 'Please provide your current password or re-authenticate before deleting your account.',
      };
    }

    if (options?.deleteProfileBeforeAuth) {
      try {
        await options.deleteProfileBeforeAuth();
      } catch {
        return {
          ok: false,
          errorCode: 'firestore/profile-cleanup-failed',
          message:
            'Could not remove your user profile record right now. Your authentication account was preserved. Suspended or restricted accounts require administrator review.',
        };
      }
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
