import { SUPPORTED_LANGUAGES } from '@vepari/i18n-heritage';
import type { User } from 'firebase/auth';
import {
  createDocumentSafe,
  deleteDocumentSafe,
  getDocumentOrNull,
  getFirebaseAuth,
  serverNow,
  updateDocumentSafe,
} from '../../lib/firebase/index.ts';
import { buildSyncedUserProfilePayload, sanitizeDisplayName } from '../auth/authValidation.ts';

export type UserAccountStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING_DELETION';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface UserProfileRecord {
  readonly uid: string;
  readonly email?: string;
  readonly displayName?: string;
  readonly photoURL?: string;
  readonly accountStatus: UserAccountStatus;
  readonly preferredLanguage: string;
  readonly themePreference: ThemePreference;
  readonly createdAt?: unknown;
  readonly updatedAt?: unknown;
  readonly lastLoginAt?: unknown;
}

export interface UserProfilePatchInput {
  readonly displayName?: string;
  readonly preferredLanguage?: string;
  readonly themePreference?: ThemePreference;
}

const VALID_LANGUAGE_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));
const VALID_THEMES = new Set<ThemePreference>(['light', 'dark', 'system']);

export function isSupportedHeritageLanguage(code: string): boolean {
  return VALID_LANGUAGE_CODES.has(code);
}

export function validateUserProfilePatch(
  patch: UserProfilePatchInput,
): { ok: true; value: UserProfilePatchInput } | { ok: false; message: string } {
  const clean: {
    displayName?: string;
    preferredLanguage?: string;
    themePreference?: ThemePreference;
  } = {};

  if (patch.displayName !== undefined) {
    const trimmed = sanitizeDisplayName(patch.displayName);
    if (trimmed.length < 1 || trimmed.length > 100) {
      return { ok: false, message: 'Display name must be between 1 and 100 characters.' };
    }
    clean.displayName = trimmed;
  }

  if (patch.preferredLanguage !== undefined) {
    if (!isSupportedHeritageLanguage(patch.preferredLanguage)) {
      return { ok: false, message: 'Preferred language is not in the supported 23-language set.' };
    }
    clean.preferredLanguage = patch.preferredLanguage;
  }

  if (patch.themePreference !== undefined) {
    if (!VALID_THEMES.has(patch.themePreference)) {
      return { ok: false, message: 'Theme preference must be light, dark, or system.' };
    }
    clean.themePreference = patch.themePreference;
  }

  return { ok: true, value: clean };
}

export async function getUserProfile(uid: string): Promise<UserProfileRecord | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    throw new Error('Invalid user ID format.');
  }
  return getDocumentOrNull<UserProfileRecord>(`users/${uid}`);
}

/**
 * Synchronizes `/users/{uid}` after verified sign-in.
 * - Skips write entirely when email is not verified (`firestore.rules` requires `isVerifiedUser()`).
 * - Preserves existing user preferences and displayName on return logins while refreshing `lastLoginAt`.
 * - Never attempts to mutate a `SUSPENDED` account.
 */
export async function syncAuthenticatedUserProfile(
  user: User,
  localTheme?: ThemePreference,
): Promise<UserProfileRecord | null> {
  if (!user.emailVerified) {
    return null;
  }

  const existing = await getUserProfile(user.uid);
  const now = serverNow();
  const plan = buildSyncedUserProfilePayload(
    {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      localTheme,
      existingProfile: existing,
    },
    now,
  );

  if (plan.mode === 'skip') {
    return existing;
  }

  if (plan.mode === 'create') {
    await createDocumentSafe(`users/${user.uid}`, plan.data);
  } else {
    await updateDocumentSafe(`users/${user.uid}`, plan.data);
  }

  return getUserProfile(user.uid);
}

export async function upsertCurrentUserProfile(
  patch: UserProfilePatchInput,
): Promise<{ ok: true; profile?: UserProfileRecord | null } | { ok: false; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, message: 'Verified authentication is required to update profile.' };
  }

  const validated = validateUserProfilePatch(patch);
  if (!validated.ok) return validated;

  const existing = await getUserProfile(user.uid);
  if (existing?.accountStatus === 'SUSPENDED') {
    return { ok: false, message: 'Suspended accounts cannot modify profile settings.' };
  }

  const now = serverNow();

  if (!existing) {
    const cleanName = validated.value.displayName ?? (user.displayName ? sanitizeDisplayName(user.displayName).slice(0, 100) : undefined);
    await createDocumentSafe(`users/${user.uid}`, {
      uid: user.uid,
      ...(user.email ? { email: user.email.trim().toLowerCase() } : {}),
      ...(cleanName ? { displayName: cleanName } : {}),
      ...(user.photoURL && user.photoURL.startsWith('https://')
        ? { photoURL: user.photoURL.slice(0, 500) }
        : {}),
      accountStatus: 'ACTIVE',
      preferredLanguage: validated.value.preferredLanguage ?? 'en-IN',
      themePreference: validated.value.themePreference ?? 'system',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    });
  } else {
    const updatePatch: Record<string, unknown> = {
      updatedAt: now,
      ...(validated.value.displayName !== undefined
        ? { displayName: validated.value.displayName }
        : {}),
      ...(validated.value.preferredLanguage !== undefined
        ? { preferredLanguage: validated.value.preferredLanguage }
        : {}),
      ...(validated.value.themePreference !== undefined
        ? { themePreference: validated.value.themePreference }
        : {}),
    };
    await updateDocumentSafe(`users/${user.uid}`, updatePatch);
  }

  const refreshed = await getUserProfile(user.uid);
  return { ok: true, profile: refreshed };
}

export async function updateCurrentUserThemePreference(
  themePreference: ThemePreference,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const result = await upsertCurrentUserProfile({ themePreference });
  return result.ok ? { ok: true } : result;
}

export async function deleteCurrentUserProfile(): Promise<void> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user || !user.emailVerified) {
    return;
  }
  const existing = await getUserProfile(user.uid);
  if (!existing || existing.accountStatus === 'SUSPENDED') {
    return;
  }
  await deleteDocumentSafe(`users/${user.uid}`);
}
