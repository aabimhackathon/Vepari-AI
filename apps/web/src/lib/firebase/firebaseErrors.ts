import type { Auth } from 'firebase/auth';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  readonly code: string;
  readonly error: string;
  readonly operationType: OperationType;
  readonly path: string | null;
  readonly authInfo: {
    readonly authenticated: boolean;
    readonly userId?: string | null;
    readonly emailVerified?: boolean | null;
    readonly isAnonymous?: boolean | null;
    readonly tenantId?: string | null;
    readonly providerInfo?: readonly {
      readonly providerId?: string | null;
    }[];
  };
}

export interface MappedFirebaseError {
  readonly code: string;
  readonly message: string;
  readonly isUnavailable: boolean;
}

export function extractFirebaseErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code);
  }
  return 'firebase/unknown';
}

export function isFirebaseUnavailableError(error: unknown): boolean {
  const code = extractFirebaseErrorCode(error);
  if (
    code === 'unavailable' ||
    code === 'firestore/unavailable' ||
    code === 'failed-precondition' ||
    code === 'firestore/failed-precondition' ||
    code === 'firebase/not-configured' ||
    code === 'firebase/offline-sensitive-blocked'
  ) {
    return true;
  }
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore') ||
    msg.includes('network-request-failed') ||
    msg.includes('browser appears offline')
  );
}

export function mapFirebaseAuthError(error: unknown): { code: string; message: string } {
  const code = extractFirebaseErrorCode(error);
  switch (code) {
    case 'auth/popup-closed-by-user':
      return { code, message: 'Sign-in window was closed before completion.' };
    case 'auth/cancelled-popup-request':
      return { code, message: 'Another sign-in window is already open. Please finish or close it first.' };
    case 'auth/popup-blocked':
      return {
        code,
        message: 'Your browser blocked the sign-in popup. Use the redirect sign-in option or allow popups for this site.',
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message: 'An account already exists with this email using a different sign-in method. Sign in with your original method.',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message: 'Unable to create an account with this email address. If you already registered, try signing in or resetting your password.',
      };
    case 'auth/invalid-email':
      return { code, message: 'Please enter a valid email address.' };
    case 'auth/weak-password':
      return { code, message: 'Please choose a stronger password (at least 8 characters with letters and numbers).' };
    case 'auth/missing-password':
      return { code, message: 'Please enter your password.' };
    case 'auth/user-disabled':
      return {
        code,
        message: 'This account has been disabled. Please contact VEPARI AI support if you believe this is an error.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { code, message: 'Invalid email or password.' };
    case 'auth/requires-recent-login':
      return {
        code,
        message: 'Please re-authenticate recently before completing this sensitive action.',
      };
    case 'auth/too-many-requests':
      return { code, message: 'Too many attempts. Please wait a moment and try again.' };
    case 'auth/network-request-failed':
      return { code, message: 'Network error while reaching the authentication service. Check your connection and try again.' };
    case 'auth/operation-not-allowed':
      return {
        code,
        message: 'This sign-in provider is not enabled yet in the Firebase Console.',
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: 'This domain is not yet authorized for Firebase Authentication in the Firebase Console.',
      };
    default:
      return { code, message: 'Authentication request could not be completed.' };
  }
}

export function mapFirestoreError(error: unknown): MappedFirebaseError {
  const code = extractFirebaseErrorCode(error);
  if (code === 'permission-denied' || code === 'firestore/permission-denied') {
    return {
      code,
      message: 'Permission denied by Firestore security rules.',
      isUnavailable: false,
    };
  }
  if (code === 'already-exists' || code === 'firestore/already-exists') {
    return {
      code,
      message: 'A matching record already exists.',
      isUnavailable: false,
    };
  }
  if (code === 'invalid-argument' || code === 'firestore/invalid-argument') {
    return {
      code,
      message: 'Submitted data did not pass validation requirements.',
      isUnavailable: false,
    };
  }
  if (isFirebaseUnavailableError(error)) {
    return {
      code,
      message: 'Firestore service is unreachable or offline in this environment.',
      isUnavailable: true,
    };
  }
  return {
    code,
    message: 'Could not complete the Firestore request.',
    isUnavailable: false,
  };
}

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const JWT_PATTERN = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g;
const BEARER_PATTERN = /Bearer\s+\S+/gi;
const GSTIN_PATTERN = /\b[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g;
const PAN_PATTERN = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g;
const AADHAAR_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;

function isProductionRuntime(): boolean {
  const env = ((import.meta as { env?: Record<string, unknown> }).env ?? {}) as Record<
    string,
    unknown
  >;
  const firebaseEnv = String(env.VITE_FIREBASE_ENV ?? '').trim().toLowerCase();
  const mode = String(env.MODE ?? '').trim().toLowerCase();
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  const nodeEnv = proc?.env?.NODE_ENV?.trim().toLowerCase() ?? '';
  return (
    firebaseEnv === 'production' ||
    env.PROD === true ||
    mode === 'production' ||
    nodeEnv === 'production'
  );
}

export function redactPotentialPii(message: string): string {
  return message
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(JWT_PATTERN, '[REDACTED_TOKEN]')
    .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]')
    .replace(GSTIN_PATTERN, '[REDACTED_GSTIN]')
    .replace(PAN_PATTERN, '[REDACTED_PAN]')
    .replace(AADHAAR_PATTERN, '[REDACTED_AADHAAR]');
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  auth: Auth | null,
  options: { readonly isProduction?: boolean } = {},
): FirestoreErrorInfo {
  const isProd = options.isProduction ?? isProductionRuntime();
  const currentUser = auth?.currentUser;
  const code = extractFirebaseErrorCode(error);
  const rawMessage = error instanceof Error ? error.message : String(error);
  const safeError = redactPotentialPii(rawMessage);
  const providerInfo =
    currentUser?.providerData?.map((provider) => ({
      providerId: provider.providerId,
    })) ?? [];

  if (isProd) {
    return {
      code,
      error: safeError,
      operationType,
      path,
      authInfo: {
        authenticated: Boolean(currentUser),
        emailVerified: currentUser?.emailVerified ?? null,
        isAnonymous: currentUser?.isAnonymous ?? null,
        providerInfo,
      },
    };
  }

  return {
    code,
    error: safeError,
    operationType,
    path,
    authInfo: {
      authenticated: Boolean(currentUser),
      userId: currentUser?.uid ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo,
    },
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  auth: Auth | null = null,
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path, auth);
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
