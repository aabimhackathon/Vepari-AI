import crypto from 'node:crypto';
import {
  BASELINE_COUNTRIES,
  DEFAULT_COUNTRY,
} from '../../../../packages/global-registry/dist/index.js';
import type {
  ImportanceLevel,
  IntelligenceCategory,
  IntelligenceRecord,
} from '../../../../server/intelligence/dist/contracts/types.js';
import {
  IntelligenceService,
  sharedIntelligenceService,
} from '../../../../server/intelligence/dist/services/intelligenceService.js';
import {
  EmailNotificationAdapter,
  InAppNotificationAdapter,
  MobilePushNotificationAdapter,
  WebPushNotificationAdapter,
  type ChannelDispatchOutcome,
  type NotificationChannelAdapter,
} from '../channels/channelAdapters.js';
import type {
  BusinessIntelligenceProfile,
  BusinessSizeCategory,
  ChannelCapabilityEntry,
  DigestBatch,
  EvaluatedIntelligenceItem,
  MonitoringExecutionSummary,
  MonitoringPresetId,
  MonitoringRule,
  NotificationChannel,
  NotificationDeliveryAttempt,
  NotificationFrequency,
  NotificationPreferences,
  NotificationRecord,
  NotificationUrgency,
  SectorGroupDefinition,
  WebPushSubscriptionRecord,
} from '../contracts/types.js';
import {
  buildDigestBatch,
  computeNotificationDedupKey,
  isRuleInCooldown,
  isWithinQuietHours,
} from '../notifications/deliveryAndDigest.js';
import { evaluateRecordRelevance } from '../relevance/relevanceEngine.js';
import {
  MONITORING_PRESETS,
  buildPresetRuleInput,
  validateAndBuildMonitoringRule,
  type CreateOrUpdateRuleInput,
  type MonitoringPresetDefinition,
} from '../rules/monitoringRules.js';
import { SectorCatalogRegistry, sharedSectorCatalog } from '../sectors/sectorCatalog.js';
import {
  MonitoringError,
  assertValidIanaTimezone,
  assertValidIdentifier,
  requireSafeSourceUrl,
  sanitizePlainText,
  sanitizeStringList,
  validateSafePushEndpointUrl,
} from '../security/monitoringSecurity.js';
import {
  InMemoryMonitoringRepository,
  sharedMonitoringRepository,
  type MonitoringRepository,
} from '../store/monitoringRepository.js';

const VALID_BUSINESS_SIZES = new Set<BusinessSizeCategory>([
  'aspiring_or_idea',
  'micro',
  'small',
  'medium',
  'large',
]);
const VALID_TRADE_MODES = new Set(['none', 'exporter', 'importer', 'both'] as const);
const VALID_CHANNELS = new Set<NotificationChannel>(['in_app', 'web_push', 'email', 'mobile_push']);
const VALID_CATEGORIES = new Set<IntelligenceCategory>([
  'economy',
  'government_and_policy',
  'business_and_industry',
  'financial_and_regulatory',
  'global_developments',
]);
const IMPORTANCE_RANK: Record<ImportanceLevel, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

export interface MonitoringOverviewPayload {
  readonly profile: BusinessIntelligenceProfile;
  readonly preferences: NotificationPreferences;
  readonly rules: readonly MonitoringRule[];
  readonly presets: readonly MonitoringPresetDefinition[];
  readonly recentNotifications: readonly NotificationRecord[];
  readonly unreadCount: number;
  readonly channels: readonly ChannelCapabilityEntry[];
  readonly pushSubscriptions: readonly WebPushSubscriptionRecord[];
  readonly recentExecutions: readonly MonitoringExecutionSummary[];
  readonly latestDigest: DigestBatch | null;
}

export class MonitoringService {
  readonly repository: MonitoringRepository;
  readonly sectorCatalog: SectorCatalogRegistry;
  readonly intelligenceService: IntelligenceService;
  readonly inAppChannel: InAppNotificationAdapter;
  readonly webPushChannel: WebPushNotificationAdapter;
  readonly emailChannel: EmailNotificationAdapter;
  readonly mobilePushChannel: MobilePushNotificationAdapter;

  constructor(options?: {
    readonly repository?: MonitoringRepository;
    readonly sectorCatalog?: SectorCatalogRegistry;
    readonly intelligenceService?: IntelligenceService;
    readonly inAppChannel?: InAppNotificationAdapter;
    readonly webPushChannel?: WebPushNotificationAdapter;
    readonly emailChannel?: EmailNotificationAdapter;
    readonly mobilePushChannel?: MobilePushNotificationAdapter;
  }) {
    this.repository = options?.repository ?? sharedMonitoringRepository;
    this.sectorCatalog = options?.sectorCatalog ?? sharedSectorCatalog;
    this.intelligenceService = options?.intelligenceService ?? sharedIntelligenceService;
    this.inAppChannel = options?.inAppChannel ?? new InAppNotificationAdapter();
    this.webPushChannel = options?.webPushChannel ?? new WebPushNotificationAdapter();
    this.emailChannel = options?.emailChannel ?? new EmailNotificationAdapter();
    this.mobilePushChannel = options?.mobilePushChannel ?? new MobilePushNotificationAdapter();
  }

  listSectors(): readonly SectorGroupDefinition[] {
    return this.sectorCatalog.listAll();
  }

  listPresets(): readonly MonitoringPresetDefinition[] {
    return MONITORING_PRESETS;
  }

  getChannelCapabilities(): readonly ChannelCapabilityEntry[] {
    return [
      this.inAppChannel.getCapabilityStatus(),
      this.webPushChannel.getCapabilityStatus(),
      this.emailChannel.getCapabilityStatus(),
      this.mobilePushChannel.getCapabilityStatus(),
    ];
  }

  private getDefaultProfile(businessId: string, ownerUid: string): BusinessIntelligenceProfile {
    return {
      businessId,
      ownerUid,
      countryCode: DEFAULT_COUNTRY,
      jurisdictionOrState: 'Maharashtra',
      cityOrLocality: null,
      businessSize: 'micro',
      primarySector: 'other_general',
      secondarySectors: [],
      businessActivities: [],
      productsAndServices: [],
      exportImportInvolvement: 'none',
      operatingCurrencies: ['INR'],
      targetMarkets: ['IN'],
      regulatoryAndPolicyInterests: ['MSME', 'GST', 'credit'],
      monitoredCategories: [
        'economy',
        'government_and_policy',
        'financial_and_regulatory',
        'business_and_industry',
      ],
      preferredLanguage: 'en-IN',
      timezone: 'Asia/Kolkata',
      updatedAt: new Date().toISOString(),
    };
  }

  private getDefaultPreferences(businessId: string, ownerUid: string): NotificationPreferences {
    return {
      businessId,
      ownerUid,
      enabledChannels: ['in_app'],
      mutedCategories: [],
      frequency: 'immediate',
      digestDayOfWeek: 1, // Monday
      digestHourLocal: 9,
      minimumRelevanceScore: 40,
      timezone: 'Asia/Kolkata',
      quietHours: {
        enabled: true,
        startHourLocal: 22,
        startMinuteLocal: 0,
        endHourLocal: 7,
        endMinuteLocal: 0,
        bypassForHighUrgency: true,
      },
      updatedAt: new Date().toISOString(),
    };
  }

  getOrInitializeProfile(businessIdRaw: string, ownerUid: string): BusinessIntelligenceProfile {
    const businessId = assertValidIdentifier(businessIdRaw, 'businessId');
    const existing = this.repository.getProfile(businessId, ownerUid);
    if (existing) return existing;
    return this.repository.saveProfile(this.getDefaultProfile(businessId, ownerUid));
  }

  upsertProfile(
    businessIdRaw: string,
    ownerUid: string,
    patch: Partial<Omit<BusinessIntelligenceProfile, 'businessId' | 'ownerUid' | 'updatedAt'>>,
  ): BusinessIntelligenceProfile {
    const current = this.getOrInitializeProfile(businessIdRaw, ownerUid);
    const countryInput = (patch.countryCode ?? current.countryCode).trim().toUpperCase();
    const countryValid =
      countryInput === 'WLD' ||
      BASELINE_COUNTRIES.some((c) => c.alpha2 === countryInput);
    if (!countryValid) {
      throw new MonitoringError(
        { code: 'INVALID_PARAMETER', message: `Unsupported country code "${countryInput}".` },
        400,
      );
    }

    const businessSize = patch.businessSize ?? current.businessSize;
    if (!VALID_BUSINESS_SIZES.has(businessSize)) {
      throw new MonitoringError(
        { code: 'INVALID_PARAMETER', message: 'Invalid business size category.' },
        400,
      );
    }

    const exportImportInvolvement = patch.exportImportInvolvement ?? current.exportImportInvolvement;
    if (!VALID_TRADE_MODES.has(exportImportInvolvement)) {
      throw new MonitoringError(
        { code: 'INVALID_PARAMETER', message: 'Invalid export/import involvement setting.' },
        400,
      );
    }

    const primarySector = this.sectorCatalog.resolveFlexibleSector(
      patch.primarySector ?? current.primarySector,
    ).id;
    const secondarySectors = [
      ...new Set(
        (patch.secondarySectors ?? current.secondarySectors)
          .slice(0, 6)
          .map((s) => this.sectorCatalog.resolveFlexibleSector(s).id)
          .filter((s) => s !== primarySector),
      ),
    ];

    const timezone = assertValidIanaTimezone(patch.timezone ?? current.timezone);
    const jurisdictionOrState =
      sanitizePlainText(patch.jurisdictionOrState ?? current.jurisdictionOrState, 80) ||
      'National';
    const cityOrLocalityRaw =
      patch.cityOrLocality !== undefined ? patch.cityOrLocality : current.cityOrLocality;
    const cityOrLocality = cityOrLocalityRaw ? sanitizePlainText(cityOrLocalityRaw, 60) || null : null;

    const monitoredCategories = [
      ...new Set(
        (patch.monitoredCategories ?? current.monitoredCategories).filter((c) =>
          VALID_CATEGORIES.has(c),
        ),
      ),
    ];

    const next: BusinessIntelligenceProfile = {
      businessId: current.businessId,
      ownerUid,
      countryCode: countryInput,
      jurisdictionOrState,
      cityOrLocality,
      businessSize,
      primarySector,
      secondarySectors,
      businessActivities: sanitizeStringList(
        patch.businessActivities ?? current.businessActivities,
        12,
        60,
      ),
      productsAndServices: sanitizeStringList(
        patch.productsAndServices ?? current.productsAndServices,
        12,
        60,
      ),
      exportImportInvolvement,
      operatingCurrencies: sanitizeStringList(
        patch.operatingCurrencies ?? current.operatingCurrencies,
        8,
        6,
      ).map((c) => c.toUpperCase()),
      targetMarkets: sanitizeStringList(
        patch.targetMarkets ?? current.targetMarkets,
        15,
        6,
      ).map((c) => c.toUpperCase()),
      regulatoryAndPolicyInterests: sanitizeStringList(
        patch.regulatoryAndPolicyInterests ?? current.regulatoryAndPolicyInterests,
        15,
        50,
      ),
      monitoredCategories:
        monitoredCategories.length > 0 ? monitoredCategories : current.monitoredCategories,
      preferredLanguage: sanitizePlainText(
        patch.preferredLanguage ?? current.preferredLanguage,
        16,
      ) || 'en-IN',
      timezone,
      updatedAt: new Date().toISOString(),
    };

    return this.repository.saveProfile(next);
  }

  getOrInitializePreferences(businessIdRaw: string, ownerUid: string): NotificationPreferences {
    const businessId = assertValidIdentifier(businessIdRaw, 'businessId');
    const existing = this.repository.getPreferences(businessId, ownerUid);
    if (existing) return existing;
    return this.repository.savePreferences(this.getDefaultPreferences(businessId, ownerUid));
  }

  updatePreferences(
    businessIdRaw: string,
    ownerUid: string,
    patch: Partial<Omit<NotificationPreferences, 'businessId' | 'ownerUid' | 'updatedAt'>>,
  ): NotificationPreferences {
    const current = this.getOrInitializePreferences(businessIdRaw, ownerUid);
    const enabledChannels = [
      ...new Set(
        (patch.enabledChannels ?? current.enabledChannels).filter((c) => VALID_CHANNELS.has(c)),
      ),
    ];
    if (enabledChannels.length === 0) enabledChannels.push('in_app');

    const mutedCategories = [
      ...new Set(
        (patch.mutedCategories ?? current.mutedCategories).filter((c) => VALID_CATEGORIES.has(c)),
      ),
    ];

    const frequency: NotificationFrequency = patch.frequency ?? current.frequency;
    if (!['immediate', 'daily_digest', 'weekly_digest'].includes(frequency)) {
      throw new MonitoringError(
        { code: 'INVALID_PARAMETER', message: 'Invalid notification frequency.' },
        400,
      );
    }

    const minimumRelevanceScore = Number(
      patch.minimumRelevanceScore ?? current.minimumRelevanceScore,
    );
    if (
      !Number.isFinite(minimumRelevanceScore) ||
      minimumRelevanceScore < 15 ||
      minimumRelevanceScore > 95
    ) {
      throw new MonitoringError(
        { code: 'INVALID_PARAMETER', message: 'Minimum relevance score threshold must be 15–95.' },
        400,
      );
    }

    const timezone = assertValidIanaTimezone(patch.timezone ?? current.timezone);
    const q = { ...current.quietHours, ...(patch.quietHours ?? {}) };
    if (
      !Number.isInteger(q.startHourLocal) ||
      q.startHourLocal < 0 ||
      q.startHourLocal > 23 ||
      !Number.isInteger(q.endHourLocal) ||
      q.endHourLocal < 0 ||
      q.endHourLocal > 23 ||
      !Number.isInteger(q.startMinuteLocal) ||
      q.startMinuteLocal < 0 ||
      q.startMinuteLocal > 59 ||
      !Number.isInteger(q.endMinuteLocal) ||
      q.endMinuteLocal < 0 ||
      q.endMinuteLocal > 59
    ) {
      throw new MonitoringError(
        { code: 'INVALID_PARAMETER', message: 'Invalid quiet-hours clock values.' },
        400,
      );
    }

    const digestDayOfWeek = Math.min(6, Math.max(0, Math.round(patch.digestDayOfWeek ?? current.digestDayOfWeek)));
    const digestHourLocal = Math.min(23, Math.max(0, Math.round(patch.digestHourLocal ?? current.digestHourLocal)));

    const next: NotificationPreferences = {
      businessId: current.businessId,
      ownerUid,
      enabledChannels,
      mutedCategories,
      frequency,
      digestDayOfWeek,
      digestHourLocal,
      minimumRelevanceScore,
      timezone,
      quietHours: {
        enabled: Boolean(q.enabled),
        startHourLocal: q.startHourLocal,
        startMinuteLocal: q.startMinuteLocal,
        endHourLocal: q.endHourLocal,
        endMinuteLocal: q.endMinuteLocal,
        bypassForHighUrgency: Boolean(q.bypassForHighUrgency),
      },
      updatedAt: new Date().toISOString(),
    };

    return this.repository.savePreferences(next);
  }

  listRules(businessIdRaw: string, ownerUid: string): readonly MonitoringRule[] {
    const businessId = assertValidIdentifier(businessIdRaw, 'businessId');
    return this.repository.listRules(businessId, ownerUid);
  }

  createRule(
    businessIdRaw: string,
    ownerUid: string,
    input: CreateOrUpdateRuleInput,
  ): MonitoringRule {
    const businessId = assertValidIdentifier(businessIdRaw, 'businessId');
    this.getOrInitializeProfile(businessId, ownerUid);
    const existing = this.repository.listRules(businessId, ownerUid);
    const built = validateAndBuildMonitoringRule({
      input,
      businessId,
      ownerUid,
      existingRuleCount: existing.length,
    });
    return this.repository.saveRule(built);
  }

  updateRule(
    businessIdRaw: string,
    ownerUid: string,
    ruleIdRaw: string,
    input: Partial<CreateOrUpdateRuleInput>,
  ): MonitoringRule {
    const businessId = assertValidIdentifier(businessIdRaw, 'businessId');
    const ruleId = assertValidIdentifier(ruleIdRaw, 'ruleId');
    const existingRule = this.repository.getRule(businessId, ownerUid, ruleId);
    if (!existingRule) {
      throw new MonitoringError(
        { code: 'NOT_FOUND', message: 'Monitoring rule not found.' },
        404,
      );
    }
    const built = validateAndBuildMonitoringRule({
      input: {
        ...existingRule,
        ...input,
        name: input.name ?? existingRule.name,
      },
      businessId,
      ownerUid,
      existingRuleCount: this.repository.listRules(businessId, ownerUid).length,
      existingRule,
    });
    return this.repository.saveRule(built);
  }

  deleteRule(businessIdRaw: string, ownerUid: string, ruleIdRaw: string): boolean {
    const businessId = assertValidIdentifier(businessIdRaw, 'businessId');
    const ruleId = assertValidIdentifier(ruleIdRaw, 'ruleId');
    const deleted = this.repository.deleteRule(businessId, ownerUid, ruleId);
    if (!deleted) {
      throw new MonitoringError(
        { code: 'NOT_FOUND', message: 'Monitoring rule not found.' },
        404,
      );
    }
    return true;
  }

  enablePresets(
    businessIdRaw: string,
    ownerUid: string,
    presetIds: readonly MonitoringPresetId[],
  ): readonly MonitoringRule[] {
    const businessId = assertValidIdentifier(businessIdRaw, 'businessId');
    const profile = this.getOrInitializeProfile(businessId, ownerUid);
    const existingRules = this.repository.listRules(businessId, ownerUid);
    const createdOrExisting: MonitoringRule[] = [];

    for (const presetId of presetIds) {
      const already = existingRules.find((r) => r.presetId === presetId);
      if (already) {
        if (already.isPaused) {
          createdOrExisting.push(
            this.repository.saveRule({
              ...already,
              isPaused: false,
              updatedAt: new Date().toISOString(),
            }),
          );
        } else {
          createdOrExisting.push(already);
        }
        continue;
      }

      const presetInput = buildPresetRuleInput(presetId, profile);
      const allRulesNow = this.repository.listRules(businessId, ownerUid);
      const built = validateAndBuildMonitoringRule({
        input: presetInput,
        businessId,
        ownerUid,
        existingRuleCount: allRulesNow.length,
      });
      createdOrExisting.push(this.repository.saveRule(built));
    }

    return createdOrExisting;
  }

  registerPushSubscription(options: {
    readonly businessId: string;
    readonly ownerUid: string;
    readonly endpoint: string;
    readonly p256dh: string;
    readonly auth: string;
    readonly userAgent?: string | null;
    readonly userConsentConfirmed: boolean;
  }): WebPushSubscriptionRecord {
    const businessId = assertValidIdentifier(options.businessId, 'businessId');
    if (!options.userConsentConfirmed) {
      throw new MonitoringError(
        {
          code: 'INVALID_PARAMETER',
          message: 'Explicit browser user consent is required before saving Web Push subscriptions.',
        },
        400,
      );
    }

    const parsedEndpoint = validateSafePushEndpointUrl(options.endpoint);
    const p256dh = sanitizePlainText(options.p256dh, 256);
    const auth = sanitizePlainText(options.auth, 128);
    if (p256dh.length < 16 || auth.length < 8) {
      throw new MonitoringError(
        { code: 'INVALID_PARAMETER', message: 'Invalid Web Push encryption keys (p256dh/auth).' },
        400,
      );
    }

    const nowIso = new Date().toISOString();
    const record: WebPushSubscriptionRecord = {
      id: `push-${crypto.randomUUID().slice(0, 12)}`,
      businessId,
      ownerUid: options.ownerUid,
      endpoint: parsedEndpoint.toString(),
      endpointHost: parsedEndpoint.hostname,
      p256dh,
      auth,
      userAgent: options.userAgent ? sanitizePlainText(options.userAgent, 180) : null,
      consentConfirmedAt: nowIso,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    return this.repository.upsertPushSubscription(record);
  }

  removePushSubscription(businessIdRaw: string, ownerUid: string, subscriptionIdRaw: string): boolean {
    const businessId = assertValidIdentifier(businessIdRaw, 'businessId');
    const subscriptionId = assertValidIdentifier(subscriptionIdRaw, 'subscriptionId');
    const ok = this.repository.deactivatePushSubscription(
      businessId,
      ownerUid,
      subscriptionId,
      new Date().toISOString(),
    );
    if (!ok) {
      throw new MonitoringError(
        { code: 'NOT_FOUND', message: 'Web Push subscription not found.' },
        404,
      );
    }
    return true;
  }

  async evaluateSectorIntelligenceFeed(options: {
    readonly businessId: string;
    readonly ownerUid: string;
    readonly sectorId?: string;
    readonly recordsOverride?: readonly IntelligenceRecord[];
    readonly now?: Date;
  }): Promise<{
    readonly sector: SectorGroupDefinition;
    readonly items: readonly EvaluatedIntelligenceItem[];
    readonly stale: boolean;
  }> {
    const businessId = assertValidIdentifier(options.businessId, 'businessId');
    const profile = this.getOrInitializeProfile(businessId, options.ownerUid);
    const rules = this.repository.listRules(businessId, options.ownerUid);
    const sector = this.sectorCatalog.resolveFlexibleSector(
      options.sectorId ?? profile.primarySector,
    );
    const nowMs = (options.now ?? new Date()).getTime();

    let sourceRecords: readonly IntelligenceRecord[];
    let stale = false;
    if (options.recordsOverride) {
      sourceRecords = options.recordsOverride;
    } else {
      const feed = await this.intelligenceService.queryFeed({ page: 1, pageSize: 25 });
      sourceRecords = feed.items;
      stale = feed.stale;
    }

    const effectiveProfile: BusinessIntelligenceProfile =
      options.sectorId && options.sectorId !== profile.primarySector
        ? { ...profile, primarySector: sector.id }
        : profile;

    const evaluated: EvaluatedIntelligenceItem[] = sourceRecords
      .map((rec) => {
        const assessment = evaluateRecordRelevance({
          record: rec,
          profile: effectiveProfile,
          activeRules: rules,
          sectorCatalog: this.sectorCatalog,
          nowMs,
        });
        return {
          recordId: rec.id,
          headline: rec.headline,
          summary: rec.summary,
          sourceName: rec.sourceName,
          sourceUrl: requireSafeSourceUrl(rec.sourceUrl),
          officialSourceUrl: rec.officialSourceUrl
            ? requireSafeSourceUrl(rec.officialSourceUrl)
            : null,
          publishedAt: rec.publishedAt,
          retrievedAt: rec.retrievedAt,
          countryCodes: rec.countryCodes,
          category: rec.category,
          contentType: rec.contentType,
          reliabilityTier: rec.reliabilityTier,
          verificationStatus: rec.verificationStatus,
          importance: rec.importance,
          sectors: rec.sectors,
          relevance: assessment,
        };
      })
      .sort((a, b) => b.relevance.overallScore - a.relevance.overallScore);

    return { sector, items: evaluated, stale };
  }

  /**
   * Evaluates candidate IntelligenceRecords against the user's profile and active
   * monitoring rules, creates idempotent NotificationRecords, enforces quiet hours
   * and cooldowns, and dispatches enabled channels with failure isolation.
   */
  async runMonitoringEvaluation(options: {
    readonly businessId: string;
    readonly ownerUid: string;
    readonly recipientEmail?: string | null;
    readonly recordsOverride?: readonly IntelligenceRecord[];
    readonly now?: Date;
  }): Promise<{
    readonly summary: MonitoringExecutionSummary;
    readonly createdNotifications: readonly NotificationRecord[];
  }> {
    const businessId = assertValidIdentifier(options.businessId, 'businessId');
    const now = options.now ?? new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();

    const profile = this.getOrInitializeProfile(businessId, options.ownerUid);
    const preferences = this.getOrInitializePreferences(businessId, options.ownerUid);
    let rules = this.repository.listRules(businessId, options.ownerUid);
    if (rules.length === 0) {
      rules = this.enablePresets(businessId, options.ownerUid, [
        'my_business_sector',
        'government_and_msme',
      ]);
    }

    let records: readonly IntelligenceRecord[];
    if (options.recordsOverride) {
      records = options.recordsOverride;
    } else {
      const feed = await this.intelligenceService.queryFeed({ page: 1, pageSize: 25 });
      records = feed.items;
    }

    let recordsMatched = 0;
    let notificationsCreated = 0;
    let duplicatesSuppressed = 0;
    let cooldownSuppressed = 0;
    let quietHoursDeferred = 0;
    let staleRecordsSkipped = 0;
    let totalDeliveryAttempts = 0;
    const channelErrors: string[] = [];
    const createdNotifications: NotificationRecord[] = [];
    const subscriptions = this.repository.listPushSubscriptions(businessId, options.ownerUid);

    for (const record of records) {
      // Never re-notify on old/stale cached items whose publication window exceeded 30 days
      if (record.freshness === 'stale' && record.publishedAt) {
        const ageDays = (nowMs - Date.parse(record.publishedAt)) / (1000 * 60 * 60 * 24);
        if (Number.isFinite(ageDays) && ageDays > 30) {
          staleRecordsSkipped += 1;
          continue;
        }
      }

      if (preferences.mutedCategories.includes(record.category)) {
        continue;
      }

      const assessment = evaluateRecordRelevance({
        record,
        profile,
        activeRules: rules,
        sectorCatalog: this.sectorCatalog,
        nowMs,
      });

      const activeMatchingRule = rules.find((rule) => {
        if (rule.isPaused) return false;
        if (IMPORTANCE_RANK[record.importance] < IMPORTANCE_RANK[rule.minimumImportance]) {
          return false;
        }
        if (assessment.overallScore < Math.max(rule.minimumRelevanceScore, preferences.minimumRelevanceScore)) {
          return false;
        }
        if (rule.categories.length > 0 && !rule.categories.includes(record.category)) {
          return false;
        }
        if (
          rule.countries.length > 0 &&
          !rule.countries.some((c) => record.countryCodes.includes(c))
        ) {
          return false;
        }
        if (
          rule.officialSourcesOnly &&
          record.verificationStatus !== 'officially_confirmed' &&
          record.reliabilityTier !== 'official_government_or_central_bank' &&
          record.reliabilityTier !== 'multilateral_institution'
        ) {
          return false;
        }
        const text = `${record.headline} ${record.summary ?? ''}`.toLowerCase();
        if (rule.excludedKeywords.some((ex) => text.includes(ex.toLowerCase()))) {
          return false;
        }
        return true;
      });

      const qualifiesByProfileOnly =
        rules.every((r) => r.isPaused) &&
        assessment.overallScore >= Math.max(60, preferences.minimumRelevanceScore);

      if (!activeMatchingRule && !qualifiesByProfileOnly) {
        continue;
      }

      recordsMatched += 1;
      const dedupKey = computeNotificationDedupKey({
        businessId,
        ownerUid: options.ownerUid,
        intelligenceRecordId: record.id,
      });

      const alreadyCreated = this.repository.findNotificationByDedupKey(
        businessId,
        options.ownerUid,
        dedupKey,
      );
      if (alreadyCreated) {
        duplicatesSuppressed += 1;
        continue;
      }

      if (activeMatchingRule && isRuleInCooldown(activeMatchingRule, nowMs)) {
        cooldownSuppressed += 1;
        continue;
      }

      const urgency: NotificationUrgency =
        record.importance === 'high' && assessment.overallScore >= 65
          ? 'high'
          : assessment.overallScore >= 50
            ? 'medium'
            : 'low';

      const inQuietHours = isWithinQuietHours({
        preferences,
        urgency,
        now,
      });

      const safeSourceUrl = requireSafeSourceUrl(record.officialSourceUrl ?? record.sourceUrl);
      const summary =
        sanitizePlainText(
          record.summary ??
            `${record.sourceName} published "${record.headline}". Verify details on official source.`,
          360,
        ) || record.headline;

      const notificationId = `notif-${crypto.randomUUID().slice(0, 12)}`;
      const baseRecord: NotificationRecord = {
        id: notificationId,
        businessId,
        ownerUid: options.ownerUid,
        ruleId: activeMatchingRule?.id ?? null,
        intelligenceRecordId: record.id,
        dedupKey,
        title: sanitizePlainText(record.headline, 180),
        summary,
        whyMatched: assessment.explanationReasons,
        sourceName: sanitizePlainText(record.sourceName, 80),
        sourceUrl: safeSourceUrl,
        category: record.category,
        sectors: assessment.matchedSectors.length > 0 ? assessment.matchedSectors : [...record.sectors],
        countries: [...record.countryCodes],
        urgency,
        relevanceScore: assessment.overallScore,
        relevanceBand: assessment.band,
        verificationStatus: record.verificationStatus,
        publishedAt: record.publishedAt,
        retrievedAt: record.retrievedAt,
        isRead: false,
        readAt: null,
        deliveryStatus: inQuietHours ? 'suppressed' : 'pending',
        suppressedReason: inQuietHours
          ? `Deferred during quiet hours (${preferences.timezone}).`
          : null,
        createdAt: nowIso,
      };

      const saved = this.repository.saveNotification(baseRecord);
      notificationsCreated += 1;
      createdNotifications.push(saved);

      if (activeMatchingRule) {
        this.repository.saveRule({
          ...activeMatchingRule,
          lastTriggeredAt: nowIso,
          triggerCount: activeMatchingRule.triggerCount + 1,
          updatedAt: nowIso,
        });
        rules = this.repository.listRules(businessId, options.ownerUid);
      }

      if (inQuietHours) {
        quietHoursDeferred += 1;
        this.repository.appendDeliveryAttempt({
          id: `att-${crypto.randomUUID().slice(0, 10)}`,
          notificationId: saved.id,
          businessId,
          ownerUid: options.ownerUid,
          channel: 'in_app',
          status: 'suppressed',
          attemptCount: 0,
          maxAttempts: 1,
          reason: saved.suppressedReason,
          providerMessageId: null,
          attemptedAt: nowIso,
        });
        continue;
      }

      // Isolate dispatch across enabled channels: push/email failures never break in-app delivery
      const requestedChannels = activeMatchingRule
        ? [...new Set([...activeMatchingRule.deliveryChannels, ...preferences.enabledChannels])]
        : [...preferences.enabledChannels];

      const adapters: NotificationChannelAdapter[] = [
        this.inAppChannel,
        this.webPushChannel,
        this.emailChannel,
        this.mobilePushChannel,
      ].filter((a) => requestedChannels.includes(a.channel));

      const settled = await Promise.allSettled(
        adapters.map((adapter) =>
          adapter.dispatch({
            notification: saved,
            subscriptions,
            recipientEmail: options.recipientEmail ?? null,
          }),
        ),
      );

      let inAppDelivered = false;
      for (const item of settled) {
        if (item.status === 'fulfilled') {
          const outcome: ChannelDispatchOutcome = item.value;
          totalDeliveryAttempts += Math.max(1, outcome.attempts);
          this.repository.appendDeliveryAttempt({
            id: `att-${crypto.randomUUID().slice(0, 10)}`,
            notificationId: saved.id,
            businessId,
            ownerUid: options.ownerUid,
            channel: outcome.channel,
            status: outcome.status,
            attemptCount: outcome.attempts,
            maxAttempts: 3,
            reason: outcome.reason,
            providerMessageId: outcome.providerMessageId,
            attemptedAt: nowIso,
          });
          if (outcome.channel === 'in_app' && outcome.status === 'delivered') {
            inAppDelivered = true;
          }
          if (outcome.status === 'failed' && outcome.reason) {
            channelErrors.push(`${outcome.channel}: ${outcome.reason}`);
          }
        } else {
          channelErrors.push(
            item.reason instanceof Error ? item.reason.message : 'Channel dispatch rejected.',
          );
        }
      }

      this.repository.saveNotification({
        ...saved,
        deliveryStatus: inAppDelivered ? 'delivered' : 'sent',
      });
    }

    const summary: MonitoringExecutionSummary = {
      executionId: `exec-${crypto.randomUUID().slice(0, 12)}`,
      businessId,
      ownerUid: options.ownerUid,
      startedAt: nowIso,
      completedAt: new Date().toISOString(),
      recordsInspected: records.length,
      recordsMatched,
      notificationsCreated,
      duplicatesSuppressed,
      cooldownSuppressed,
      quietHoursDeferred,
      staleRecordsSkipped,
      deliveryAttempts: totalDeliveryAttempts,
      channelErrors: channelErrors.slice(0, 10),
    };
    this.repository.appendExecution(summary);

    return { summary, createdNotifications };
  }

  listNotifications(options: {
    readonly businessId: string;
    readonly ownerUid: string;
    readonly filter?: 'all' | 'unread' | 'important';
    readonly category?: IntelligenceCategory | 'all';
    readonly page?: number;
    readonly pageSize?: number;
  }): {
    readonly items: readonly NotificationRecord[];
    readonly total: number;
    readonly unreadCount: number;
    readonly page: number;
    readonly pageSize: number;
    readonly totalPages: number;
  } {
    const businessId = assertValidIdentifier(options.businessId, 'businessId');
    const all = this.repository.listNotifications(businessId, options.ownerUid);
    const unreadCount = all.filter((n) => !n.isRead).length;

    const filtered = all.filter((n) => {
      if (options.filter === 'unread' && n.isRead) return false;
      if (options.filter === 'important' && n.urgency !== 'high' && n.relevanceScore < 70) {
        return false;
      }
      if (options.category && options.category !== 'all' && n.category !== options.category) {
        return false;
      }
      return true;
    });

    const pageSize = Math.min(50, Math.max(1, options.pageSize ?? 20));
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(totalPages, Math.max(1, options.page ?? 1));
    const start = (page - 1) * pageSize;

    return {
      items: filtered.slice(start, start + pageSize),
      total,
      unreadCount,
      page,
      pageSize,
      totalPages,
    };
  }

  markNotificationRead(
    businessIdRaw: string,
    ownerUid: string,
    notificationIdRaw?: string,
  ): { readonly updatedCount: number; readonly notification: NotificationRecord | null } {
    const businessId = assertValidIdentifier(businessIdRaw, 'businessId');
    const nowIso = new Date().toISOString();
    if (!notificationIdRaw) {
      const updatedCount = this.repository.markAllNotificationsRead(businessId, ownerUid, nowIso);
      return { updatedCount, notification: null };
    }
    const notificationId = assertValidIdentifier(notificationIdRaw, 'notificationId');
    const updated = this.repository.markNotificationRead(
      businessId,
      ownerUid,
      notificationId,
      nowIso,
    );
    if (!updated) {
      throw new MonitoringError(
        { code: 'NOT_FOUND', message: 'Notification record not found.' },
        404,
      );
    }
    return { updatedCount: 1, notification: updated };
  }

  generateDigest(options: {
    readonly businessId: string;
    readonly ownerUid: string;
    readonly cadence: 'daily_digest' | 'weekly_digest';
    readonly now?: Date;
  }): { readonly suppressed: boolean; readonly digest: DigestBatch | null } {
    const businessId = assertValidIdentifier(options.businessId, 'businessId');
    const prefs = this.getOrInitializePreferences(businessId, options.ownerUid);
    const all = this.repository.listNotifications(businessId, options.ownerUid);
    const digest = buildDigestBatch({
      businessId,
      ownerUid: options.ownerUid,
      cadence: options.cadence,
      notifications: all,
      timezone: prefs.timezone,
      now: options.now,
    });
    if (!digest) {
      return { suppressed: true, digest: null };
    }
    this.repository.appendDigest(digest);
    return { suppressed: false, digest };
  }

  getOverview(businessIdRaw: string, ownerUid: string): MonitoringOverviewPayload {
    const businessId = assertValidIdentifier(businessIdRaw, 'businessId');
    const profile = this.getOrInitializeProfile(businessId, ownerUid);
    const preferences = this.getOrInitializePreferences(businessId, ownerUid);
    const rules = this.repository.listRules(businessId, ownerUid);
    const allNotifs = this.repository.listNotifications(businessId, ownerUid);
    const unreadCount = allNotifs.filter((n) => !n.isRead).length;
    const digests = this.repository.listDigests(businessId, ownerUid);

    return {
      profile,
      preferences,
      rules,
      presets: MONITORING_PRESETS,
      recentNotifications: allNotifs.slice(0, 15),
      unreadCount,
      channels: this.getChannelCapabilities(),
      pushSubscriptions: this.repository.listPushSubscriptions(businessId, ownerUid),
      recentExecutions: this.repository.listExecutions(businessId, ownerUid).slice(0, 10),
      latestDigest: digests[0] ?? null,
    };
  }
}

export function createIsolatedMonitoringService(
  options?: ConstructorParameters<typeof MonitoringService>[0],
): MonitoringService {
  return new MonitoringService({
    repository: options?.repository ?? new InMemoryMonitoringRepository(),
    ...options,
  });
}

export const sharedMonitoringService = new MonitoringService();
