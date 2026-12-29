import type {
  ImportanceLevel,
  IntelligenceCategory,
  IntelligenceContentType,
  SourceReliabilityTier,
  VerificationStatus,
} from '../../../../server/intelligence/dist/contracts/types.js';

export type BroadSectorId =
  | 'agriculture_allied'
  | 'manufacturing'
  | 'retail_wholesale'
  | 'food_beverages'
  | 'textiles_apparel'
  | 'construction_real_estate'
  | 'transportation_logistics'
  | 'education_training'
  | 'healthcare_wellness'
  | 'financial_services'
  | 'information_technology'
  | 'professional_services'
  | 'hospitality_tourism'
  | 'energy_sustainability'
  | 'ecommerce_digital'
  | 'export_import_trade'
  | 'creative_media'
  | 'other_general';

export type BusinessSizeCategory =
  | 'aspiring_or_idea'
  | 'micro'
  | 'small'
  | 'medium'
  | 'large';

export type ChannelOperationalStatus =
  | 'ACTIVE'
  | 'ACTIVE_WITH_LIMITATIONS'
  | 'REQUIRES_CREDENTIALS'
  | 'BLOCKED_BY_EXTERNAL_DEPENDENCY'
  | 'UNAVAILABLE'
  | 'NOT_IMPLEMENTED';

export type NotificationChannel = 'in_app' | 'web_push' | 'email' | 'mobile_push';

export type NotificationFrequency = 'immediate' | 'daily_digest' | 'weekly_digest';

export type RelevanceBand =
  | 'highly_relevant'
  | 'relevant'
  | 'potentially_relevant'
  | 'not_relevant';

export type NotificationDeliveryStatus =
  | 'pending'
  | 'processing'
  | 'sent'
  | 'delivered'
  | 'failed'
  | 'suppressed'
  | 'cancelled';

export type NotificationUrgency = 'high' | 'medium' | 'low';

export type MonitoringPresetId =
  | 'my_business_sector'
  | 'government_and_msme'
  | 'funding_and_financial'
  | 'tax_and_regulatory'
  | 'export_and_import'
  | 'banking_and_credit'
  | 'relevant_global'
  | 'selected_countries_markets';

export interface SectorGroupDefinition {
  readonly id: BroadSectorId | (string & {});
  readonly label: string;
  readonly description: string;
  readonly isExtensibleSlot: boolean;
  readonly parentSectorId: string | null;
  readonly keywords: readonly string[];
  readonly typicalActivities: readonly string[];
  readonly regulatoryThemes: readonly string[];
  readonly relevantIntelligenceCategories: readonly IntelligenceCategory[];
  readonly countryApplicability: 'global' | 'india_and_global';
}

export interface BusinessIntelligenceProfile {
  readonly businessId: string;
  readonly ownerUid: string;
  readonly countryCode: string;
  readonly jurisdictionOrState: string;
  readonly cityOrLocality: string | null;
  readonly businessSize: BusinessSizeCategory;
  readonly primarySector: BroadSectorId | string;
  readonly secondarySectors: readonly (BroadSectorId | string)[];
  readonly businessActivities: readonly string[];
  readonly productsAndServices: readonly string[];
  readonly exportImportInvolvement: 'none' | 'exporter' | 'importer' | 'both';
  readonly operatingCurrencies: readonly string[];
  readonly targetMarkets: readonly string[];
  readonly regulatoryAndPolicyInterests: readonly string[];
  readonly monitoredCategories: readonly IntelligenceCategory[];
  readonly preferredLanguage: string;
  readonly timezone: string;
  readonly updatedAt: string;
}

export interface MonitoringRule {
  readonly id: string;
  readonly businessId: string;
  readonly ownerUid: string;
  readonly name: string;
  readonly presetId: MonitoringPresetId | null;
  readonly isPaused: boolean;
  readonly countries: readonly string[];
  readonly sectors: readonly string[];
  readonly categories: readonly IntelligenceCategory[];
  readonly keywords: readonly string[];
  readonly excludedKeywords: readonly string[];
  readonly minimumImportance: ImportanceLevel;
  readonly minimumRelevanceScore: number;
  readonly officialSourcesOnly: boolean;
  readonly deliveryChannels: readonly NotificationChannel[];
  readonly frequency: NotificationFrequency;
  readonly cooldownMinutes: number;
  readonly lastTriggeredAt: string | null;
  readonly triggerCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface RelevanceFactorBreakdown {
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
}

export interface RelevanceAssessment {
  readonly recordId: string;
  readonly overallScore: number;
  readonly band: RelevanceBand;
  readonly matchedRuleIds: readonly string[];
  readonly matchedSectors: readonly string[];
  readonly matchedCountries: readonly string[];
  readonly matchedKeywords: readonly string[];
  readonly factorBreakdown: RelevanceFactorBreakdown;
  readonly explanationReasons: readonly string[];
  readonly confidenceLimitations: readonly string[];
  readonly evaluatedAt: string;
}

export interface EvaluatedIntelligenceItem {
  readonly recordId: string;
  readonly headline: string;
  readonly summary: string | null;
  readonly sourceName: string;
  readonly sourceUrl: string;
  readonly officialSourceUrl: string | null;
  readonly publishedAt: string | null;
  readonly retrievedAt: string;
  readonly countryCodes: readonly string[];
  readonly category: IntelligenceCategory;
  readonly contentType: IntelligenceContentType;
  readonly reliabilityTier: SourceReliabilityTier;
  readonly verificationStatus: VerificationStatus;
  readonly importance: ImportanceLevel;
  readonly sectors: readonly string[];
  readonly relevance: RelevanceAssessment;
}

export interface QuietHoursConfig {
  readonly enabled: boolean;
  readonly startHourLocal: number;
  readonly startMinuteLocal: number;
  readonly endHourLocal: number;
  readonly endMinuteLocal: number;
  readonly bypassForHighUrgency: boolean;
}

export interface NotificationPreferences {
  readonly businessId: string;
  readonly ownerUid: string;
  readonly enabledChannels: readonly NotificationChannel[];
  readonly mutedCategories: readonly IntelligenceCategory[];
  readonly frequency: NotificationFrequency;
  readonly digestDayOfWeek: number;
  readonly digestHourLocal: number;
  readonly minimumRelevanceScore: number;
  readonly timezone: string;
  readonly quietHours: QuietHoursConfig;
  readonly updatedAt: string;
}

export interface NotificationRecord {
  readonly id: string;
  readonly businessId: string;
  readonly ownerUid: string;
  readonly ruleId: string | null;
  readonly intelligenceRecordId: string;
  readonly dedupKey: string;
  readonly title: string;
  readonly summary: string;
  readonly whyMatched: readonly string[];
  readonly sourceName: string;
  readonly sourceUrl: string;
  readonly category: IntelligenceCategory;
  readonly sectors: readonly string[];
  readonly countries: readonly string[];
  readonly urgency: NotificationUrgency;
  readonly relevanceScore: number;
  readonly relevanceBand: RelevanceBand;
  readonly verificationStatus: VerificationStatus;
  readonly publishedAt: string | null;
  readonly retrievedAt: string;
  readonly isRead: boolean;
  readonly readAt: string | null;
  readonly deliveryStatus: NotificationDeliveryStatus;
  readonly suppressedReason: string | null;
  readonly createdAt: string;
}

export interface NotificationDeliveryAttempt {
  readonly id: string;
  readonly notificationId: string;
  readonly businessId: string;
  readonly ownerUid: string;
  readonly channel: NotificationChannel;
  readonly status: NotificationDeliveryStatus;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly reason: string | null;
  readonly providerMessageId: string | null;
  readonly attemptedAt: string;
}

export interface WebPushSubscriptionRecord {
  readonly id: string;
  readonly businessId: string;
  readonly ownerUid: string;
  readonly endpoint: string;
  readonly endpointHost: string;
  readonly p256dh: string;
  readonly auth: string;
  readonly userAgent: string | null;
  readonly consentConfirmedAt: string;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DigestEntryItem {
  readonly notificationId: string;
  readonly intelligenceRecordId: string;
  readonly headline: string;
  readonly sourceName: string;
  readonly sourceUrl: string;
  readonly category: IntelligenceCategory;
  readonly verificationStatus: VerificationStatus;
  readonly urgency: NotificationUrgency;
  readonly relevanceScore: number;
  readonly publishedAt: string | null;
  readonly whyMatched: readonly string[];
}

export interface DigestBatch {
  readonly id: string;
  readonly businessId: string;
  readonly ownerUid: string;
  readonly cadence: 'daily_digest' | 'weekly_digest';
  readonly windowStartIso: string;
  readonly windowEndIso: string;
  readonly timezone: string;
  readonly totalItems: number;
  readonly entries: readonly DigestEntryItem[];
  readonly generatedAt: string;
}

export interface MonitoringExecutionSummary {
  readonly executionId: string;
  readonly businessId: string;
  readonly ownerUid: string;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly recordsInspected: number;
  readonly recordsMatched: number;
  readonly notificationsCreated: number;
  readonly duplicatesSuppressed: number;
  readonly cooldownSuppressed: number;
  readonly quietHoursDeferred: number;
  readonly staleRecordsSkipped: number;
  readonly deliveryAttempts: number;
  readonly channelErrors: readonly string[];
}

export interface ChannelCapabilityEntry {
  readonly channel: NotificationChannel;
  readonly label: string;
  readonly status: ChannelOperationalStatus;
  readonly description: string;
  readonly limitations: string;
  readonly requiredCredentials: readonly string[];
}

export interface MonitoringErrorPayload {
  readonly code:
    | 'INVALID_PARAMETER'
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'RATE_LIMITED'
    | 'REQUIRES_CREDENTIALS'
    | 'UNSAFE_URL'
    | 'CONFLICT'
    | 'INTERNAL_ERROR';
  readonly message: string;
  readonly retryAfterSeconds?: number;
}
