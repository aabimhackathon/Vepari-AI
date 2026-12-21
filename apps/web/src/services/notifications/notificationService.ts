import { orderBy } from 'firebase/firestore';
import {
  getDocumentOrNull,
  getFirebaseAuth,
  getWebNotificationPermission,
  listCollectionBounded,
  registerWebPushDevice,
  serverNow,
  setDocumentSafe,
  subscribeForegroundMessages,
  unregisterWebPushDevice,
  updateDocumentSafe,
  type WebPushRegistrationResult,
} from '../../lib/firebase/index.ts';

import {
  validateSafeNotificationPayload,
  type NotificationCategory,
} from './notificationValidation.ts';

export { validateSafeNotificationPayload, type NotificationCategory };

export interface UserNotificationPreferences {
  readonly ownerId: string;
  readonly inAppUpdatesEnabled: boolean;
  readonly productNewsOptIn: boolean;
  readonly securityAlertsEnabled: boolean;
  readonly localeCode: string;
  readonly updatedAt?: unknown;
}

export interface BusinessNotificationRecord {
  readonly businessId: string;
  readonly category: NotificationCategory;
  readonly title: string;
  readonly bodySummary: string;
  readonly read: boolean;
  readonly createdAt?: unknown;
}

export async function getMyNotificationPreferences(
  prefId = 'default',
): Promise<UserNotificationPreferences | null> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user || !/^[a-zA-Z0-9_-]{1,128}$/.test(prefId)) return null;
  return getDocumentOrNull<UserNotificationPreferences>(`users/${user.uid}/preferences/${prefId}`);
}

export async function saveMyNotificationPreferences(
  input: Omit<UserNotificationPreferences, 'ownerId' | 'updatedAt'>,
  prefId = 'default',
): Promise<void> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified authentication is required to update notification preferences.');
  }
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(prefId)) {
    throw new Error('Invalid preference document ID.');
  }
  await setDocumentSafe(`users/${user.uid}/preferences/${prefId}`, {
    ownerId: user.uid,
    inAppUpdatesEnabled: input.inAppUpdatesEnabled,
    productNewsOptIn: input.productNewsOptIn,
    securityAlertsEnabled: input.securityAlertsEnabled,
    localeCode: input.localeCode,
    updatedAt: serverNow(),
  });
}

export async function listBusinessNotifications(
  businessId: string,
  pageSize = 20,
): Promise<{ items: BusinessNotificationRecord[]; hasMore: boolean }> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(businessId)) {
    throw new Error('Invalid business ID.');
  }
  return listCollectionBounded<BusinessNotificationRecord>(
    `businesses/${businessId}/notifications`,
    [orderBy('createdAt', 'desc')],
    pageSize,
  );
}

export async function markBusinessNotificationRead(
  businessId: string,
  notificationId: string,
): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(businessId) || !/^[a-zA-Z0-9_-]{1,128}$/.test(notificationId)) {
    throw new Error('Invalid business or notification ID.');
  }
  await updateDocumentSafe(`businesses/${businessId}/notifications/${notificationId}`, {
    read: true,
  });
}

/**
 * Automated background FCM dispatch and email notifications cannot execute securely
 * from untrusted browser clients without a server or Cloud Functions (Blaze).
 */
export function requestServerNotificationDispatch(): {
  readonly ok: false;
  readonly reason: 'SPARK_PLAN_SERVER_REQUIRED';
  readonly message: string;
} {
  return {
    ok: false,
    reason: 'SPARK_PLAN_SERVER_REQUIRED',
    message:
      'Server-originated FCM push fanout requires trusted Admin SDK dispatch (unavailable under the zero-cost Spark plan). Client registration and preference storage remain active.',
  };
}

export {
  getWebNotificationPermission,
  registerWebPushDevice,
  subscribeForegroundMessages,
  unregisterWebPushDevice,
  type WebPushRegistrationResult,
};
