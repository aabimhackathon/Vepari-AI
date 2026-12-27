import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { getFirebaseApp, getFirebaseAuth } from './client.ts';
import { getFirebaseRuntimeConfig } from './config.ts';
import {
  deleteDocumentSafe,
  serverNow,
  setDocumentSafe,
  sha256Hex,
} from './firestore.ts';

export type WebPushStatus =
  | 'UNSUPPORTED'
  | 'NOT_CONFIGURED'
  | 'PERMISSION_DENIED'
  | 'PERMISSION_DEFAULT'
  | 'REGISTERED'
  | 'ERROR';

export interface WebPushRegistrationResult {
  readonly status: WebPushStatus;
  readonly tokenHash?: string;
}

const VALID_DEVICE_KEY_REGEX = /^[a-zA-Z0-9_-]{4,128}$/;

export async function getWebNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

/**
 * Registers the current browser's FCM token directly into Firestore
 * (`users/{uid}/devices/{deviceKey}`), storing only a SHA-256 hash of the token.
 * Requires verified Firebase Authentication (`email_verified == true`).
 */
export async function registerWebPushDevice(deviceKey: string): Promise<WebPushRegistrationResult> {
  const cfg = getFirebaseRuntimeConfig();
  if (!cfg.isConfigured || !cfg.vapidKey) {
    return { status: 'NOT_CONFIGURED' };
  }
  if (!VALID_DEVICE_KEY_REGEX.test(deviceKey)) {
    return { status: 'ERROR' };
  }
  if (typeof window === 'undefined' || !(await isSupported())) {
    return { status: 'UNSUPPORTED' };
  }
  if (!('Notification' in window)) {
    return { status: 'UNSUPPORTED' };
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission === 'denied') return { status: 'PERMISSION_DENIED' };
  if (permission !== 'granted') return { status: 'PERMISSION_DEFAULT' };

  const app = getFirebaseApp();
  const auth = getFirebaseAuth();
  const currentUser = auth?.currentUser;
  if (!app || !currentUser || !currentUser.emailVerified) {
    return { status: 'NOT_CONFIGURED' };
  }

  try {
    const messaging = getMessaging(app);
    const fcmToken = await getToken(messaging, { vapidKey: cfg.vapidKey });
    if (!fcmToken) {
      return { status: 'ERROR' };
    }

    const tokenHash = await sha256Hex(fcmToken);
    await setDocumentSafe(
      `users/${currentUser.uid}/devices/${deviceKey}`,
      {
        ownerId: currentUser.uid,
        deviceKey,
        platform: 'WEB',
        tokenHash,
        appVersion: '0.1.0',
        isActive: true,
        updatedAt: serverNow(),
      },
      { merge: true },
    );

    return { status: 'REGISTERED', tokenHash };
  } catch {
    return { status: 'ERROR' };
  }
}

export async function unregisterWebPushDevice(deviceKey: string): Promise<boolean> {
  const auth = getFirebaseAuth();
  const currentUser = auth?.currentUser;
  if (!currentUser || !VALID_DEVICE_KEY_REGEX.test(deviceKey)) {
    return false;
  }
  try {
    await deleteDocumentSafe(`users/${currentUser.uid}/devices/${deviceKey}`);
    return true;
  } catch {
    return false;
  }
}

export async function subscribeForegroundMessages(
  onPayload: (payload: { title?: string; body?: string; deepLinkPath?: string }) => void,
): Promise<() => void> {
  const cfg = getFirebaseRuntimeConfig();
  if (!cfg.isConfigured || !cfg.vapidKey || typeof window === 'undefined') {
    return () => {};
  }
  if (!(await isSupported())) {
    return () => {};
  }
  const app = getFirebaseApp();
  if (!app) return () => {};
  try {
    const messaging = getMessaging(app);
    return onMessage(messaging, (message) => {
      const rawPath = message.data?.deepLinkPath;
      const safePath =
        typeof rawPath === 'string' && rawPath.startsWith('/') && !rawPath.startsWith('//')
          ? rawPath
          : undefined;
      onPayload({
        title: message.notification?.title,
        body: message.notification?.body,
        deepLinkPath: safePath,
      });
    });
  } catch {
    return () => {};
  }
}
