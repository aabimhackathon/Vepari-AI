import { getFirebaseAuth } from '../../lib/firebase/index.ts';
import { isSafeExternalHttpsUrl } from '../intelligence/intelligenceApiClient.ts';

export type NotificationChannelDto = 'in_app' | 'web_push' | 'email' | 'mobile_push';
export type ChannelStatusDto =
  | 'ACTIVE'
  | 'ACTIVE_WITH_LIMITATIONS'
  | 'REQUIRES_CREDENTIALS'
  | 'BLOCKED_BY_EXTERNAL_DEPENDENCY'
  | 'UNAVAILABLE'
  | 'NOT_IMPLEMENTED';

export type BusinessSizeDto = 'aspiring_or_idea' | 'micro' | 'small' | 'medium' | 'large';
export type RelevanceBandDto =
  | 'highly_relevant'
  | 'relevant'
  | 'potentially_relevant'
  | 'not_relevant';
export type NotificationFrequencyDto = 'immediate' | 'daily_digest' | 'weekly_digest';

export interface SectorGroupDto {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly isExtensibleSlot: boolean;
  readonly keywords: readonly string[];
  readonly typicalActivities: readonly string[];
  readonly regulatoryThemes: readonly string[];
  readonly relevantIntelligenceCategories: readonly string[];
}

export interface BusinessIntelligenceProfileDto {
  readonly businessId: string;
  readonly ownerUid: string;
  readonly countryCode: string;
  readonly jurisdictionOrState: string;
  readonly cityOrLocality: string | null;
  readonly businessSize: BusinessSizeDto;
  readonly primarySector: string;
  readonly secondarySectors: readonly string[];
  readonly businessActivities: readonly string[];
  readonly productsAndServices: readonly string[];
  readonly exportImportInvolvement: 'none' | 'exporter' | 'importer' | 'both';
  readonly operatingCurrencies: readonly string[];
  readonly targetMarkets: readonly string[];
  readonly regulatoryAndPolicyInterests: readonly string[];
  readonly monitoredCategories: readonly string[];
  readonly preferredLanguage: string;
  readonly timezone: string;
  readonly updatedAt: string;
}

export interface MonitoringPresetDto {
  readonly presetId: string;
  readonly name: string;
  readonly description: string;
  readonly defaultCategories: readonly string[];
  readonly defaultKeywords: readonly string[];
  readonly defaultCountries: readonly string[];
  readonly defaultOfficialSourcesOnly: boolean;
  readonly defaultMinimumRelevanceScore: number;
  readonly defaultCooldownMinutes: number;
}

export interface MonitoringRuleDto {
  readonly id: string;
  readonly businessId: string;
  readonly ownerUid: string;
  readonly name: string;
  readonly presetId: string | null;
  readonly isPaused: boolean;
  readonly countries: readonly string[];
  readonly sectors: readonly string[];
  readonly categories: readonly string[];
  readonly keywords: readonly string[];
  readonly excludedKeywords: readonly string[];
  readonly minimumImportance: 'high' | 'medium' | 'low';
  readonly minimumRelevanceScore: number;
  readonly officialSourcesOnly: boolean;
  readonly deliveryChannels: readonly NotificationChannelDto[];
  readonly frequency: NotificationFrequencyDto;
  readonly cooldownMinutes: number;
  readonly lastTriggeredAt: string | null;
  readonly triggerCount: number;
  readonly updatedAt: string;
}

export interface EvaluatedIntelligenceItemDto {
  readonly recordId: string;
  readonly headline: string;
  readonly summary: string | null;
  readonly sourceName: string;
  readonly sourceUrl: string;
  readonly officialSourceUrl: string | null;
  readonly publishedAt: string | null;
  readonly retrievedAt: string;
  readonly countryCodes: readonly string[];
  readonly category: string;
  readonly verificationStatus: string;
  readonly importance: 'high' | 'medium' | 'low';
  readonly sectors: readonly string[];
  readonly relevance: {
    readonly overallScore: number;
    readonly band: RelevanceBandDto;
    readonly matchedSectors: readonly string[];
    readonly matchedCountries: readonly string[];
    readonly matchedKeywords: readonly string[];
    readonly explanationReasons: readonly string[];
    readonly confidenceLimitations: readonly string[];
    readonly factorBreakdown: {
      readonly geographicScore: number;
      readonly sectorScore: number;
      readonly activityScore: number;
      readonly keywordScore: number;
      readonly policyScore: number;
      readonly financialRegulatoryScore: number;
      readonly businessSizeScore: number;
      readonly sourceReliabilityScore: number;
      readonly recencyScore: number;
      readonly importanceScore: number;
    };
  };
}

export interface NotificationRecordDto {
  readonly id: string;
  readonly businessId: string;
  readonly title: string;
  readonly summary: string;
  readonly whyMatched: readonly string[];
  readonly sourceName: string;
  readonly sourceUrl: string;
  readonly category: string;
  readonly sectors: readonly string[];
  readonly countries: readonly string[];
  readonly urgency: 'high' | 'medium' | 'low';
  readonly relevanceScore: number;
  readonly relevanceBand: RelevanceBandDto;
  readonly verificationStatus: string;
  readonly publishedAt: string | null;
  readonly isRead: boolean;
  readonly readAt: string | null;
  readonly deliveryStatus: string;
  readonly suppressedReason: string | null;
  readonly createdAt: string;
}

export interface NotificationPreferencesDto {
  readonly businessId: string;
  readonly ownerUid: string;
  readonly enabledChannels: readonly NotificationChannelDto[];
  readonly mutedCategories: readonly string[];
  readonly frequency: NotificationFrequencyDto;
  readonly digestDayOfWeek: number;
  readonly digestHourLocal: number;
  readonly minimumRelevanceScore: number;
  readonly timezone: string;
  readonly quietHours: {
    readonly enabled: boolean;
    readonly startHourLocal: number;
    readonly startMinuteLocal: number;
    readonly endHourLocal: number;
    readonly endMinuteLocal: number;
    readonly bypassForHighUrgency: boolean;
  };
  readonly updatedAt: string;
}

export interface ChannelCapabilityDto {
  readonly channel: NotificationChannelDto;
  readonly label: string;
  readonly status: ChannelStatusDto;
  readonly description: string;
  readonly limitations: string;
  readonly requiredCredentials: readonly string[];
}

export interface WebPushSubscriptionDto {
  readonly id: string;
  readonly endpointHost: string;
  readonly consentConfirmedAt: string;
  readonly isActive: boolean;
}

export interface DigestBatchDto {
  readonly id: string;
  readonly cadence: 'daily_digest' | 'weekly_digest';
  readonly windowStartIso: string;
  readonly windowEndIso: string;
  readonly timezone: string;
  readonly totalItems: number;
  readonly generatedAt: string;
  readonly entries: readonly {
    readonly notificationId: string;
    readonly headline: string;
    readonly sourceName: string;
    readonly sourceUrl: string;
    readonly category: string;
    readonly relevanceScore: number;
    readonly publishedAt: string | null;
    readonly whyMatched: readonly string[];
  }[];
}

export interface MonitoringOverviewDto {
  readonly profile: BusinessIntelligenceProfileDto;
  readonly preferences: NotificationPreferencesDto;
  readonly rules: readonly MonitoringRuleDto[];
  readonly presets: readonly MonitoringPresetDto[];
  readonly recentNotifications: readonly NotificationRecordDto[];
  readonly unreadCount: number;
  readonly channels: readonly ChannelCapabilityDto[];
  readonly pushSubscriptions: readonly WebPushSubscriptionDto[];
  readonly recentExecutions: readonly {
    readonly executionId: string;
    readonly startedAt: string;
    readonly recordsInspected: number;
    readonly recordsMatched: number;
    readonly notificationsCreated: number;
    readonly duplicatesSuppressed: number;
    readonly cooldownSuppressed: number;
    readonly quietHoursDeferred: number;
  }[];
  readonly latestDigest: DigestBatchDto | null;
}

export interface MonitoringEnvelope<T> {
  readonly ok: boolean;
  readonly data: T | null;
  readonly error: {
    readonly code: string;
    readonly message: string;
  } | null;
}

export { isSafeExternalHttpsUrl };

async function callMonitoringApi<T>(
  path: string,
  options?: {
    readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    readonly params?: Record<string, string | undefined>;
    readonly body?: unknown;
    readonly requireAuth?: boolean;
  },
): Promise<MonitoringEnvelope<T>> {
  const qs = new URLSearchParams();
  if (options?.params) {
    for (const [k, v] of Object.entries(options.params)) {
      if (v !== undefined && v.trim() !== '') qs.set(k, v.trim());
    }
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (options?.requireAuth !== false) {
    const user = getFirebaseAuth()?.currentUser;
    if (!user) {
      return {
        ok: false,
        data: null,
        error: { code: 'UNAUTHORIZED', message: 'Sign in required to access workspace monitoring.' },
      };
    }
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }

  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const res = await fetch(`/api/monitoring/${path}${suffix}`, {
      method: options?.method ?? 'GET',
      headers,
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const text = await res.text();
    try {
      return JSON.parse(text) as MonitoringEnvelope<T>;
    } catch {
      return {
        ok: false,
        data: null,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Monitoring gateway endpoint is unavailable in this environment.',
        },
      };
    }
  } catch {
    return {
      ok: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Unable to reach the Phase 04 monitoring gateway endpoint.',
      },
    };
  }
}

export async function fetchMonitoringCatalog(): Promise<
  MonitoringEnvelope<{ readonly sectors: readonly SectorGroupDto[]; readonly presets: readonly MonitoringPresetDto[] }>
> {
  return callMonitoringApi('sectors', { requireAuth: false });
}

export async function fetchChannelCapabilities(): Promise<
  MonitoringEnvelope<{ readonly channels: readonly ChannelCapabilityDto[] }>
> {
  return callMonitoringApi('channels', { requireAuth: false });
}

export async function fetchMonitoringOverview(
  businessId: string,
): Promise<MonitoringEnvelope<MonitoringOverviewDto>> {
  return callMonitoringApi('overview', { params: { businessId } });
}

export async function updateBusinessIntelligenceProfile(
  businessId: string,
  patch: Partial<BusinessIntelligenceProfileDto>,
): Promise<MonitoringEnvelope<{ readonly profile: BusinessIntelligenceProfileDto }>> {
  return callMonitoringApi('profile', {
    method: 'PUT',
    params: { businessId },
    body: { ...patch, businessId },
  });
}

export async function fetchSectorDashboard(
  businessId: string,
  sectorId?: string,
): Promise<
  MonitoringEnvelope<{
    readonly sector: SectorGroupDto;
    readonly items: readonly EvaluatedIntelligenceItemDto[];
    readonly stale: boolean;
  }>
> {
  return callMonitoringApi('sector-dashboard', { params: { businessId, sectorId } });
}

export async function enableMonitoringPresets(
  businessId: string,
  presetIds: readonly string[],
): Promise<MonitoringEnvelope<{ readonly rules: readonly MonitoringRuleDto[] }>> {
  return callMonitoringApi('presets/enable', {
    method: 'POST',
    body: { businessId, presetIds },
  });
}

export async function createMonitoringRule(
  businessId: string,
  input: Record<string, unknown>,
): Promise<MonitoringEnvelope<{ readonly rule: MonitoringRuleDto }>> {
  return callMonitoringApi('rules', {
    method: 'POST',
    body: { ...input, businessId },
  });
}

export async function updateMonitoringRule(
  businessId: string,
  ruleId: string,
  patch: Record<string, unknown>,
): Promise<MonitoringEnvelope<{ readonly rule: MonitoringRuleDto }>> {
  return callMonitoringApi('rules', {
    method: 'PATCH',
    params: { businessId, ruleId },
    body: { ...patch, businessId, ruleId },
  });
}

export async function deleteMonitoringRule(
  businessId: string,
  ruleId: string,
): Promise<MonitoringEnvelope<{ readonly deleted: boolean }>> {
  return callMonitoringApi('rules', {
    method: 'DELETE',
    params: { businessId, ruleId },
  });
}

export async function triggerMonitoringEvaluation(
  businessId: string,
): Promise<
  MonitoringEnvelope<{
    readonly summary: {
      readonly recordsInspected: number;
      readonly recordsMatched: number;
      readonly notificationsCreated: number;
      readonly duplicatesSuppressed: number;
      readonly cooldownSuppressed: number;
      readonly quietHoursDeferred: number;
    };
    readonly createdNotifications: readonly NotificationRecordDto[];
  }>
> {
  return callMonitoringApi('evaluate', {
    method: 'POST',
    body: { businessId },
  });
}

export async function fetchMonitoringNotifications(
  businessId: string,
  params: { readonly filter?: 'all' | 'unread' | 'important'; readonly category?: string; readonly page?: number },
): Promise<
  MonitoringEnvelope<{
    readonly items: readonly NotificationRecordDto[];
    readonly total: number;
    readonly unreadCount: number;
    readonly page: number;
    readonly totalPages: number;
  }>
> {
  return callMonitoringApi('notifications', {
    params: {
      businessId,
      filter: params.filter,
      category: params.category,
      page: params.page ? String(params.page) : undefined,
      pageSize: '20',
    },
  });
}

export async function markMonitoringNotificationRead(
  businessId: string,
  notificationId?: string,
): Promise<MonitoringEnvelope<{ readonly updatedCount: number }>> {
  return callMonitoringApi('notifications/read', {
    method: 'POST',
    body: { businessId, notificationId },
  });
}

export async function generateMonitoringDigest(
  businessId: string,
  cadence: 'daily_digest' | 'weekly_digest',
): Promise<MonitoringEnvelope<{ readonly suppressed: boolean; readonly digest: DigestBatchDto | null }>> {
  return callMonitoringApi('digests/generate', {
    method: 'POST',
    body: { businessId, cadence },
  });
}

export async function updateMonitoringPreferences(
  businessId: string,
  patch: Partial<NotificationPreferencesDto>,
): Promise<MonitoringEnvelope<{ readonly preferences: NotificationPreferencesDto }>> {
  return callMonitoringApi('preferences', {
    method: 'PUT',
    params: { businessId },
    body: { ...patch, businessId },
  });
}

/**
 * Click-triggered explicit consent flow for browser Web Push subscription.
 * Never invoked automatically on mount. Registers /vepari-push-sw.js only when
 * browser Notification API, PushManager, and VITE_WEB_PUSH_VAPID_PUBLIC_KEY are present.
 */
export async function requestExplicitWebPushSubscription(businessId: string): Promise<{
  readonly ok: boolean;
  readonly message: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return { ok: false, message: 'Web Push notifications are not supported in this browser environment.' };
  }
  const vapidPublicKey = (import.meta.env.VITE_WEB_PUSH_VAPID_PUBLIC_KEY ?? '').trim();
  if (!vapidPublicKey) {
    return {
      ok: false,
      message:
        'Browser Web Push public VAPID key (VITE_WEB_PUSH_VAPID_PUBLIC_KEY) is not configured yet. In-App alerts remain active.',
    };
  }

  const permission =
    Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission === 'denied') {
    return { ok: false, message: 'Notification permission was denied in browser settings.' };
  }
  if (permission !== 'granted') {
    return { ok: false, message: 'Browser notification permission prompt was dismissed.' };
  }

  try {
    const registration = await navigator.serviceWorker.register('/vepari-push-sw.js');
    const binary = atob(vapidPublicKey.replace(/-/g, '+').replace(/_/g, '/'));
    const applicationServerKey = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
    const json = sub.toJSON();
    const res = await callMonitoringApi<{ readonly subscription: WebPushSubscriptionDto }>(
      'push-subscriptions',
      {
        method: 'POST',
        body: {
          businessId,
          endpoint: json.endpoint,
          p256dh: json.keys?.p256dh ?? '',
          auth: json.keys?.auth ?? '',
          userAgent: navigator.userAgent.slice(0, 160),
          userConsentConfirmed: true,
        },
      },
    );
    if (!res.ok) {
      return { ok: false, message: res.error?.message ?? 'Could not save Web Push subscription.' };
    }
    return { ok: true, message: 'Browser Web Push subscription saved with explicit consent.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Unable to register browser push worker.',
    };
  }
}
