import { orderBy } from 'firebase/firestore';
import {
  getDocumentOrNull,
  getFirebaseAuth,
  listCollectionBounded,
  serverNow,
  setDocumentSafe,
  updateDocumentSafe,
} from '../../lib/firebase/index.ts';
import type { AdminRoleCode } from '../auth/authService.ts';
import type { UserAccountStatus } from '../users/userService.ts';

export interface AdminMarkerRecord {
  readonly role: AdminRoleCode;
  readonly createdAt?: unknown;
}

export interface SystemConfigurationRecord {
  readonly key: string;
  readonly publicUpdatesFeedEnabled: boolean;
  readonly enquiriesIntakeEnabled: boolean;
  readonly updatedAt?: unknown;
}

export interface ActivityLogRecord {
  readonly businessId: string;
  readonly actorUid: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly payloadHash: string;
  readonly createdAt?: unknown;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

/**
 * Reads console-provisioned `/admins/{uid}` marker.
 * Client writes to `/admins` are strictly prohibited by Firestore Security Rules.
 */
export async function getCurrentAdminMarker(): Promise<AdminMarkerRecord | null> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user || !user.emailVerified) return null;
  return getDocumentOrNull<AdminMarkerRecord>(`admins/${user.uid}`);
}

export async function reviewUserAccountStatus(
  targetUid: string,
  nextStatus: UserAccountStatus,
  adminRole: AdminRoleCode,
): Promise<void> {
  if (adminRole !== 'SUPER_ADMIN') {
    throw new Error('Only SUPER_ADMIN may update user account status.');
  }
  if (!VALID_ID_REGEX.test(targetUid)) {
    throw new Error('Invalid target user ID.');
  }
  await updateDocumentSafe(`users/${targetUid}`, {
    accountStatus: nextStatus,
    updatedAt: serverNow(),
  });
}

export async function getSystemConfiguration(
  docId = 'public_features',
): Promise<SystemConfigurationRecord | null> {
  if (!VALID_ID_REGEX.test(docId)) throw new Error('Invalid configuration document ID.');
  return getDocumentOrNull<SystemConfigurationRecord>(`systemConfiguration/${docId}`);
}

export async function updateSystemConfiguration(
  docId: string,
  config: Omit<SystemConfigurationRecord, 'updatedAt'>,
  adminRole: AdminRoleCode,
): Promise<void> {
  if (adminRole !== 'SUPER_ADMIN') {
    throw new Error('Only SUPER_ADMIN may modify system configuration.');
  }
  if (!VALID_ID_REGEX.test(docId)) {
    throw new Error('Invalid configuration document ID.');
  }
  await setDocumentSafe(`systemConfiguration/${docId}`, {
    key: config.key,
    publicUpdatesFeedEnabled: config.publicUpdatesFeedEnabled,
    enquiriesIntakeEnabled: config.enquiriesIntakeEnabled,
    updatedAt: serverNow(),
  });
}

export async function listBusinessActivityLogs(
  businessId: string,
  pageSize = 20,
): Promise<{ items: ActivityLogRecord[]; hasMore: boolean }> {
  if (!VALID_ID_REGEX.test(businessId)) {
    throw new Error('Invalid business ID.');
  }
  return listCollectionBounded<ActivityLogRecord>(
    `businesses/${businessId}/activityLogs`,
    [orderBy('createdAt', 'desc')],
    pageSize,
  );
}
