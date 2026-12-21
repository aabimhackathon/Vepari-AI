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
  readonly error: string;
  readonly operationType: OperationType;
  readonly path: string | null;
  readonly authInfo: {
    readonly userId?: string | null;
    readonly email?: string | null;
    readonly emailVerified?: boolean | null;
    readonly isAnonymous?: boolean | null;
    readonly tenantId?: string | null;
    readonly providerInfo?: readonly {
      readonly providerId?: string | null;
      readonly email?: string | null;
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
      return { code, message: 'Too many attempts. Please try again later.' };
    case 'auth/network-request-failed':
      return { code, message: 'Network error while reaching authentication service.' };
    case 'auth/operation-not-allowed':
      return {
        code,
        message: 'This sign-in provider is not enabled yet in the Firebase Console.',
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

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  auth: Auth | null,
): FirestoreErrorInfo {
  const currentUser = auth?.currentUser;
  return {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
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
