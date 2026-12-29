import crypto from 'node:crypto';
import type {
  ChannelCapabilityEntry,
  NotificationChannel,
  NotificationDeliveryStatus,
  NotificationRecord,
  WebPushSubscriptionRecord,
} from '../contracts/types.js';
import {
  PermanentDeliveryError,
  TransientDeliveryError,
  executeWithBoundedBackoff,
} from '../notifications/deliveryAndDigest.js';
import { sanitizeErrorMessage, validateSafePushEndpointUrl } from '../security/monitoringSecurity.js';

export interface ChannelDispatchOutcome {
  readonly channel: NotificationChannel;
  readonly status: NotificationDeliveryStatus;
  readonly attempts: number;
  readonly reason: string | null;
  readonly providerMessageId: string | null;
}

export interface EmailSendRequest {
  readonly toEmail: string;
  readonly subject: string;
  readonly textSummary: string;
  readonly sourceName: string;
  readonly sourceUrl: string;
  readonly notificationId: string;
}

export interface EmailDeliveryTransport {
  send(request: EmailSendRequest): Promise<{ readonly messageId: string }>;
}

export interface WebPushSendRequest {
  readonly subscription: WebPushSubscriptionRecord;
  readonly title: string;
  readonly body: string;
  readonly deepLinkPath: string;
  readonly notificationId: string;
}

export interface WebPushDeliveryTransport {
  send(request: WebPushSendRequest): Promise<{ readonly statusCode: number; readonly messageId?: string }>;
}

export interface NotificationChannelAdapter {
  readonly channel: NotificationChannel;
  getCapabilityStatus(): ChannelCapabilityEntry;
  dispatch(context: {
    readonly notification: NotificationRecord;
    readonly subscriptions?: readonly WebPushSubscriptionRecord[];
    readonly recipientEmail?: string | null;
  }): Promise<ChannelDispatchOutcome>;
}

export class InAppNotificationAdapter implements NotificationChannelAdapter {
  readonly channel: NotificationChannel = 'in_app';

  getCapabilityStatus(): ChannelCapabilityEntry {
    return {
      channel: 'in_app',
      label: 'In-App Notification Centre',
      status: 'ACTIVE',
      description: 'Authenticated in-app alert inbox with read/unread state, filtering, pagination, and deep source attribution.',
      limitations: 'Stored within server workspace session/gateway; Firestore client collection writes remain restricted by security rules.',
      requiredCredentials: [],
    };
  }

  async dispatch(context: {
    readonly notification: NotificationRecord;
  }): Promise<ChannelDispatchOutcome> {
    return {
      channel: 'in_app',
      status: 'delivered',
      attempts: 1,
      reason: null,
      providerMessageId: `inapp-${context.notification.id}`,
    };
  }
}

export class WebPushNotificationAdapter implements NotificationChannelAdapter {
  readonly channel: NotificationChannel = 'web_push';
  private readonly vapidPublicKey: string;
  private readonly vapidPrivateKey: string;
  private readonly contactSubject: string;
  private readonly transport?: WebPushDeliveryTransport;

  constructor(options?: {
    readonly vapidPublicKey?: string;
    readonly vapidPrivateKey?: string;
    readonly contactSubject?: string;
    readonly transport?: WebPushDeliveryTransport;
  }) {
    this.vapidPublicKey = (options?.vapidPublicKey ?? process.env.WEB_PUSH_VAPID_PUBLIC_KEY ?? '').trim();
    this.vapidPrivateKey = (options?.vapidPrivateKey ?? process.env.WEB_PUSH_VAPID_PRIVATE_KEY ?? '').trim();
    this.contactSubject = (options?.contactSubject ?? process.env.WEB_PUSH_CONTACT_SUBJECT ?? '').trim();
    this.transport = options?.transport;
  }

  isServerDispatchConfigured(): boolean {
    return Boolean(this.vapidPublicKey && this.vapidPrivateKey && this.contactSubject);
  }

  getCapabilityStatus(): ChannelCapabilityEntry {
    if (this.isServerDispatchConfigured() && this.transport) {
      return {
        channel: 'web_push',
        label: 'Browser Web Push',
        status: 'ACTIVE_WITH_LIMITATIONS',
        description: 'VAPID Web Push dispatch with explicit browser permission and service-worker click routing.',
        limitations: 'Requires user consent, active browser subscription, and HTTPS worker registration.',
        requiredCredentials: [],
      };
    }
    return {
      channel: 'web_push',
      label: 'Browser Web Push',
      status: 'REQUIRES_CREDENTIALS',
      description:
        'Browser push subscription storage, endpoint SSRF validation, consent gating, and /vepari-push-sw.js worker are implemented.',
      limitations:
        'Background server push fanout requires server VAPID keys and push relay transport.',
      requiredCredentials: [
        'WEB_PUSH_VAPID_PUBLIC_KEY',
        'WEB_PUSH_VAPID_PRIVATE_KEY',
        'WEB_PUSH_CONTACT_SUBJECT',
      ],
    };
  }

  async dispatch(context: {
    readonly notification: NotificationRecord;
    readonly subscriptions?: readonly WebPushSubscriptionRecord[];
  }): Promise<ChannelDispatchOutcome> {
    const activeSubs = (context.subscriptions ?? []).filter((s) => s.isActive);
    if (activeSubs.length === 0) {
      return {
        channel: 'web_push',
        status: 'suppressed',
        attempts: 0,
        reason: 'No explicit browser Web Push subscription registered by user.',
        providerMessageId: null,
      };
    }

    if (!this.isServerDispatchConfigured() || !this.transport) {
      return {
        channel: 'web_push',
        status: 'failed',
        attempts: 0,
        reason:
          'Web Push server dispatch requires WEB_PUSH_VAPID_PUBLIC_KEY, WEB_PUSH_VAPID_PRIVATE_KEY, and WEB_PUSH_CONTACT_SUBJECT.',
        providerMessageId: null,
      };
    }

    const sub = activeSubs[0]!;
    validateSafePushEndpointUrl(sub.endpoint);

    const retry = await executeWithBoundedBackoff(async () => {
      const res = await this.transport!.send({
        subscription: sub,
        title: context.notification.title,
        body: context.notification.summary,
        deepLinkPath: '/app/monitoring',
        notificationId: context.notification.id,
      });
      if (res.statusCode >= 400 && res.statusCode < 500) {
        throw new PermanentDeliveryError(`Push service rejected subscription with HTTP ${res.statusCode}.`);
      }
      if (res.statusCode >= 500) {
        throw new TransientDeliveryError(`Push gateway temporary error HTTP ${res.statusCode}.`);
      }
      return res;
    });

    if (!retry.ok || !retry.result) {
      return {
        channel: 'web_push',
        status: 'failed',
        attempts: retry.attempts,
        reason: sanitizeErrorMessage(retry.errorMessage ?? 'Web Push delivery failed.'),
        providerMessageId: null,
      };
    }

    return {
      channel: 'web_push',
      status: 'sent',
      attempts: retry.attempts,
      reason: null,
      providerMessageId: retry.result.messageId ?? `push-${crypto.randomUUID().slice(0, 10)}`,
    };
  }
}

export class EmailNotificationAdapter implements NotificationChannelAdapter {
  readonly channel: NotificationChannel = 'email';
  private readonly enabled: boolean;
  private readonly providerName: string;
  private readonly apiKey: string;
  private readonly fromAddress: string;
  private readonly transport?: EmailDeliveryTransport;

  constructor(options?: {
    readonly enabled?: boolean;
    readonly providerName?: string;
    readonly apiKey?: string;
    readonly fromAddress?: string;
    readonly transport?: EmailDeliveryTransport;
  }) {
    this.enabled =
      options?.enabled ?? process.env.EMAIL_NOTIFICATIONS_ENABLED?.toLowerCase() === 'true';
    this.providerName = (options?.providerName ?? process.env.EMAIL_PROVIDER ?? '').trim();
    this.apiKey = (options?.apiKey ?? process.env.EMAIL_API_KEY ?? '').trim();
    this.fromAddress = (options?.fromAddress ?? process.env.EMAIL_FROM_ADDRESS ?? '').trim();
    this.transport = options?.transport;
  }

  isConfigured(): boolean {
    return Boolean(this.enabled && this.providerName && this.apiKey && this.fromAddress);
  }

  getCapabilityStatus(): ChannelCapabilityEntry {
    if (this.isConfigured() && this.transport) {
      return {
        channel: 'email',
        label: 'Email Alerts & Digests',
        status: 'ACTIVE',
        description: `Configured email delivery via ${this.providerName}.`,
        limitations: 'Requires verified recipient email address.',
        requiredCredentials: [],
      };
    }
    return {
      channel: 'email',
      label: 'Email Alerts & Digests',
      status: 'REQUIRES_CREDENTIALS',
      description: 'Clean server-side EmailNotificationProvider contract & digest formatting implemented.',
      limitations: 'Email dispatch is disabled until a licensed transactional email provider key and sender domain are configured.',
      requiredCredentials: [
        'EMAIL_PROVIDER',
        'EMAIL_API_KEY',
        'EMAIL_FROM_ADDRESS',
        'EMAIL_NOTIFICATIONS_ENABLED',
      ],
    };
  }

  async dispatch(context: {
    readonly notification: NotificationRecord;
    readonly recipientEmail?: string | null;
  }): Promise<ChannelDispatchOutcome> {
    if (!this.isConfigured() || !this.transport) {
      return {
        channel: 'email',
        status: 'failed',
        attempts: 0,
        reason:
          'Email delivery is disabled: configure EMAIL_PROVIDER, EMAIL_API_KEY, EMAIL_FROM_ADDRESS, and EMAIL_NOTIFICATIONS_ENABLED=true.',
        providerMessageId: null,
      };
    }

    const email = (context.recipientEmail ?? '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return {
        channel: 'email',
        status: 'suppressed',
        attempts: 0,
        reason: 'Recipient email address missing or unverified.',
        providerMessageId: null,
      };
    }

    const retry = await executeWithBoundedBackoff(async () => {
      try {
        return await this.transport!.send({
          toEmail: email,
          subject: `[VEPARI AI] ${context.notification.title}`,
          textSummary: context.notification.summary,
          sourceName: context.notification.sourceName,
          sourceUrl: context.notification.sourceUrl,
          notificationId: context.notification.id,
        });
      } catch (err) {
        if (err instanceof PermanentDeliveryError || err instanceof TransientDeliveryError) {
          throw err;
        }
        throw new TransientDeliveryError(err instanceof Error ? err.message : 'Email provider error.');
      }
    });

    if (!retry.ok || !retry.result) {
      return {
        channel: 'email',
        status: 'failed',
        attempts: retry.attempts,
        reason: sanitizeErrorMessage(retry.errorMessage ?? 'Email delivery failed.'),
        providerMessageId: null,
      };
    }

    return {
      channel: 'email',
      status: 'delivered',
      attempts: retry.attempts,
      reason: null,
      providerMessageId: retry.result.messageId,
    };
  }
}

export class MobilePushNotificationAdapter implements NotificationChannelAdapter {
  readonly channel: NotificationChannel = 'mobile_push';

  getCapabilityStatus(): ChannelCapabilityEntry {
    return {
      channel: 'mobile_push',
      label: 'Mobile App Push',
      status: 'NOT_IMPLEMENTED',
      description: 'Extensibility contract stub reserved for future Android/iOS mobile app releases.',
      limitations: 'Native mobile push notifications are out of scope for Phase 04 web workspace delivery.',
      requiredCredentials: [],
    };
  }

  async dispatch(): Promise<ChannelDispatchOutcome> {
    return {
      channel: 'mobile_push',
      status: 'suppressed',
      attempts: 0,
      reason: 'Mobile push delivery is not implemented in Phase 04.',
      providerMessageId: null,
    };
  }
}
