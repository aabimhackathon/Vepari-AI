import type {
  BusinessIntelligenceProfile,
  DigestBatch,
  MonitoringExecutionSummary,
  MonitoringRule,
  NotificationDeliveryAttempt,
  NotificationPreferences,
  NotificationRecord,
  WebPushSubscriptionRecord,
} from '../contracts/types.js';
import { MonitoringError } from '../security/monitoringSecurity.js';

export interface MonitoringRepository {
  getProfile(businessId: string, ownerUid: string): BusinessIntelligenceProfile | null;
  saveProfile(profile: BusinessIntelligenceProfile): BusinessIntelligenceProfile;

  listRules(businessId: string, ownerUid: string): readonly MonitoringRule[];
  getRule(businessId: string, ownerUid: string, ruleId: string): MonitoringRule | null;
  saveRule(rule: MonitoringRule): MonitoringRule;
  deleteRule(businessId: string, ownerUid: string, ruleId: string): boolean;

  getPreferences(businessId: string, ownerUid: string): NotificationPreferences | null;
  savePreferences(preferences: NotificationPreferences): NotificationPreferences;

  listNotifications(businessId: string, ownerUid: string): readonly NotificationRecord[];
  findNotificationByDedupKey(
    businessId: string,
    ownerUid: string,
    dedupKey: string,
  ): NotificationRecord | null;
  saveNotification(record: NotificationRecord): NotificationRecord;
  markNotificationRead(
    businessId: string,
    ownerUid: string,
    notificationId: string,
    readAtIso: string,
  ): NotificationRecord | null;
  markAllNotificationsRead(businessId: string, ownerUid: string, readAtIso: string): number;

  listDeliveryAttempts(businessId: string, ownerUid: string): readonly NotificationDeliveryAttempt[];
  appendDeliveryAttempt(attempt: NotificationDeliveryAttempt): NotificationDeliveryAttempt;

  listPushSubscriptions(businessId: string, ownerUid: string): readonly WebPushSubscriptionRecord[];
  upsertPushSubscription(subscription: WebPushSubscriptionRecord): WebPushSubscriptionRecord;
  deactivatePushSubscription(
    businessId: string,
    ownerUid: string,
    subscriptionId: string,
    nowIso: string,
  ): boolean;

  listExecutions(businessId: string, ownerUid: string): readonly MonitoringExecutionSummary[];
  appendExecution(summary: MonitoringExecutionSummary): MonitoringExecutionSummary;

  listDigests(businessId: string, ownerUid: string): readonly DigestBatch[];
  appendDigest(batch: DigestBatch): DigestBatch;
}

const MAX_NOTIFICATIONS_PER_TENANT = 250;
const MAX_ATTEMPTS_PER_TENANT = 500;
const MAX_EXECUTIONS_PER_TENANT = 40;
const MAX_DIGESTS_PER_TENANT = 30;
const MAX_PUSH_SUBS_PER_TENANT = 10;

interface TenantBucket {
  readonly ownerUid: string;
  readonly businessId: string;
  profile: BusinessIntelligenceProfile | null;
  preferences: NotificationPreferences | null;
  readonly rules: Map<string, MonitoringRule>;
  readonly notifications: Map<string, NotificationRecord>;
  readonly dedupIndex: Map<string, string>;
  readonly attempts: NotificationDeliveryAttempt[];
  readonly pushSubscriptions: Map<string, WebPushSubscriptionRecord>;
  readonly executions: MonitoringExecutionSummary[];
  readonly digests: DigestBatch[];
}

export class InMemoryMonitoringRepository implements MonitoringRepository {
  private readonly tenants = new Map<string, TenantBucket>();
  private readonly businessOwners = new Map<string, string>();

  private tenantKey(businessId: string, ownerUid: string): string {
    return `${businessId}::${ownerUid}`;
  }

  /**
   * Enforces strict business + owner tenant isolation: if a businessId was claimed by
   * a different authenticated user, cross-tenant reads/writes are blocked with 403.
   */
  private assertTenantBucket(businessId: string, ownerUid: string): TenantBucket {
    const existingOwner = this.businessOwners.get(businessId);
    if (existingOwner && existingOwner !== ownerUid) {
      throw new MonitoringError(
        {
          code: 'FORBIDDEN',
          message: 'Access denied: caller does not own or belong to the requested business workspace.',
        },
        403,
      );
    }

    const key = this.tenantKey(businessId, ownerUid);
    let bucket = this.tenants.get(key);
    if (!bucket) {
      this.businessOwners.set(businessId, ownerUid);
      bucket = {
        ownerUid,
        businessId,
        profile: null,
        preferences: null,
        rules: new Map(),
        notifications: new Map(),
        dedupIndex: new Map(),
        attempts: [],
        pushSubscriptions: new Map(),
        executions: [],
        digests: [],
      };
      this.tenants.set(key, bucket);
    }
    return bucket;
  }

  getProfile(businessId: string, ownerUid: string): BusinessIntelligenceProfile | null {
    return this.assertTenantBucket(businessId, ownerUid).profile;
  }

  saveProfile(profile: BusinessIntelligenceProfile): BusinessIntelligenceProfile {
    const bucket = this.assertTenantBucket(profile.businessId, profile.ownerUid);
    bucket.profile = profile;
    return profile;
  }

  listRules(businessId: string, ownerUid: string): readonly MonitoringRule[] {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    return [...bucket.rules.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getRule(businessId: string, ownerUid: string, ruleId: string): MonitoringRule | null {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    return bucket.rules.get(ruleId) ?? null;
  }

  saveRule(rule: MonitoringRule): MonitoringRule {
    const bucket = this.assertTenantBucket(rule.businessId, rule.ownerUid);
    bucket.rules.set(rule.id, rule);
    return rule;
  }

  deleteRule(businessId: string, ownerUid: string, ruleId: string): boolean {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    return bucket.rules.delete(ruleId);
  }

  getPreferences(businessId: string, ownerUid: string): NotificationPreferences | null {
    return this.assertTenantBucket(businessId, ownerUid).preferences;
  }

  savePreferences(preferences: NotificationPreferences): NotificationPreferences {
    const bucket = this.assertTenantBucket(preferences.businessId, preferences.ownerUid);
    bucket.preferences = preferences;
    return preferences;
  }

  listNotifications(businessId: string, ownerUid: string): readonly NotificationRecord[] {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    return [...bucket.notifications.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  findNotificationByDedupKey(
    businessId: string,
    ownerUid: string,
    dedupKey: string,
  ): NotificationRecord | null {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    const id = bucket.dedupIndex.get(dedupKey);
    return id ? bucket.notifications.get(id) ?? null : null;
  }

  saveNotification(record: NotificationRecord): NotificationRecord {
    const bucket = this.assertTenantBucket(record.businessId, record.ownerUid);
    if (!bucket.notifications.has(record.id) && bucket.notifications.size >= MAX_NOTIFICATIONS_PER_TENANT) {
      const oldest = [...bucket.notifications.values()].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      )[0];
      if (oldest) {
        bucket.notifications.delete(oldest.id);
        bucket.dedupIndex.delete(oldest.dedupKey);
      }
    }
    bucket.notifications.set(record.id, record);
    bucket.dedupIndex.set(record.dedupKey, record.id);
    return record;
  }

  markNotificationRead(
    businessId: string,
    ownerUid: string,
    notificationId: string,
    readAtIso: string,
  ): NotificationRecord | null {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    const existing = bucket.notifications.get(notificationId);
    if (!existing) return null;
    const updated: NotificationRecord = existing.isRead
      ? existing
      : { ...existing, isRead: true, readAt: readAtIso };
    bucket.notifications.set(notificationId, updated);
    return updated;
  }

  markAllNotificationsRead(businessId: string, ownerUid: string, readAtIso: string): number {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    let updatedCount = 0;
    for (const [id, rec] of bucket.notifications.entries()) {
      if (!rec.isRead) {
        bucket.notifications.set(id, { ...rec, isRead: true, readAt: readAtIso });
        updatedCount += 1;
      }
    }
    return updatedCount;
  }

  listDeliveryAttempts(businessId: string, ownerUid: string): readonly NotificationDeliveryAttempt[] {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    return [...bucket.attempts].reverse();
  }

  appendDeliveryAttempt(attempt: NotificationDeliveryAttempt): NotificationDeliveryAttempt {
    const bucket = this.assertTenantBucket(attempt.businessId, attempt.ownerUid);
    bucket.attempts.push(attempt);
    if (bucket.attempts.length > MAX_ATTEMPTS_PER_TENANT) {
      bucket.attempts.splice(0, bucket.attempts.length - MAX_ATTEMPTS_PER_TENANT);
    }
    return attempt;
  }

  listPushSubscriptions(businessId: string, ownerUid: string): readonly WebPushSubscriptionRecord[] {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    return [...bucket.pushSubscriptions.values()];
  }

  upsertPushSubscription(subscription: WebPushSubscriptionRecord): WebPushSubscriptionRecord {
    const bucket = this.assertTenantBucket(subscription.businessId, subscription.ownerUid);
    const existingByEndpoint = [...bucket.pushSubscriptions.values()].find(
      (s) => s.endpoint === subscription.endpoint,
    );
    if (existingByEndpoint) {
      const merged: WebPushSubscriptionRecord = {
        ...subscription,
        id: existingByEndpoint.id,
        createdAt: existingByEndpoint.createdAt,
      };
      bucket.pushSubscriptions.set(merged.id, merged);
      return merged;
    }

    if (bucket.pushSubscriptions.size >= MAX_PUSH_SUBS_PER_TENANT) {
      const firstId = bucket.pushSubscriptions.keys().next().value;
      if (firstId) bucket.pushSubscriptions.delete(firstId);
    }
    bucket.pushSubscriptions.set(subscription.id, subscription);
    return subscription;
  }

  deactivatePushSubscription(
    businessId: string,
    ownerUid: string,
    subscriptionId: string,
    nowIso: string,
  ): boolean {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    const existing = bucket.pushSubscriptions.get(subscriptionId);
    if (!existing) return false;
    bucket.pushSubscriptions.set(subscriptionId, {
      ...existing,
      isActive: false,
      updatedAt: nowIso,
    });
    return true;
  }

  listExecutions(businessId: string, ownerUid: string): readonly MonitoringExecutionSummary[] {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    return [...bucket.executions].reverse();
  }

  appendExecution(summary: MonitoringExecutionSummary): MonitoringExecutionSummary {
    const bucket = this.assertTenantBucket(summary.businessId, summary.ownerUid);
    bucket.executions.push(summary);
    if (bucket.executions.length > MAX_EXECUTIONS_PER_TENANT) {
      bucket.executions.splice(0, bucket.executions.length - MAX_EXECUTIONS_PER_TENANT);
    }
    return summary;
  }

  listDigests(businessId: string, ownerUid: string): readonly DigestBatch[] {
    const bucket = this.assertTenantBucket(businessId, ownerUid);
    return [...bucket.digests].reverse();
  }

  appendDigest(batch: DigestBatch): DigestBatch {
    const bucket = this.assertTenantBucket(batch.businessId, batch.ownerUid);
    bucket.digests.push(batch);
    if (bucket.digests.length > MAX_DIGESTS_PER_TENANT) {
      bucket.digests.splice(0, bucket.digests.length - MAX_DIGESTS_PER_TENANT);
    }
    return batch;
  }

  resetAll(): void {
    this.tenants.clear();
    this.businessOwners.clear();
  }
}

export const sharedMonitoringRepository = new InMemoryMonitoringRepository();
