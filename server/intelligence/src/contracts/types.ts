/**
 * Phase 03 — Indian and Global Economy, Government & Business Intelligence Contracts
 *
 * Server-only domain contracts. Never import directly from browser code.
 */

export type IntelligenceCategory =
  | 'economy'
  | 'government_and_policy'
  | 'business_and_industry'
  | 'financial_and_regulatory'
  | 'global_developments';

export type IntelligenceSubcategory =
  | 'gdp_growth'
  | 'inflation_prices'
  | 'interest_rates'
  | 'monetary_policy'
  | 'fiscal_policy'
  | 'government_expenditure'
  | 'public_debt'
  | 'employment'
  | 'industrial_production'
  | 'manufacturing_services'
  | 'trade_exports_imports'
  | 'foreign_investment'
  | 'fx_and_reserves'
  | 'business_confidence'
  | 'economic_outlook'
  | 'economic_forecast'
  | 'government_notification'
  | 'policy_amendment'
  | 'scheme_programme'
  | 'eligibility_and_subsidy'
  | 'msme_policy'
  | 'startup_policy'
  | 'taxation_statutory'
  | 'registration_establishment'
  | 'trade_policy'
  | 'public_procurement'
  | 'consultation_draft'
  | 'startup_ecosystem'
  | 'funding_investment'
  | 'mergers_acquisitions'
  | 'corporate_announcement'
  | 'technology_ai'
  | 'supply_chain'
  | 'msme_business'
  | 'sector_development'
  | 'central_bank'
  | 'banking_credit'
  | 'financial_regulation'
  | 'securities_regulation'
  | 'payment_systems'
  | 'geopolitical_economic'
  | 'commodities_energy'
  | 'cross_border_regulation';

export type IntelligenceContentType =
  | 'official_announcement'
  | 'policy_notification'
  | 'statistical_release'
  | 'consultation_or_draft'
  | 'institutional_report'
  | 'business_news'
  | 'speech_or_interview';

export type SourceReliabilityTier =
  | 'official_government_or_central_bank'
  | 'multilateral_institution'
  | 'authorised_statistical_agency'
  | 'reputable_news_publisher'
  | 'metadata_index';

export type VerificationStatus =
  | 'officially_confirmed'
  | 'reported_reputable'
  | 'proposed_or_consultation'
  | 'preliminary_unverified'
  | 'forecast_or_projection'
  | 'historical';

export type ImportanceLevel = 'high' | 'medium' | 'low';

export type RecordNature =
  | 'announcement'
  | 'proposal'
  | 'draft'
  | 'enacted_policy'
  | 'forecast'
  | 'reported_event'
  | 'indicator_release';

export type FreshnessClassification =
  | 'live_recent'
  | 'latest_official'
  | 'delayed'
  | 'historical'
  | 'cached'
  | 'stale'
  | 'unavailable'
  | 'credentials_required'
  | 'blocked_by_license';

export type ProviderClassificationStatus =
  | 'ACTIVE'
  | 'ACTIVE_WITH_LIMITATIONS'
  | 'REQUIRES_CREDENTIALS'
  | 'BLOCKED_BY_EXTERNAL_DEPENDENCY'
  | 'UNAVAILABLE'
  | 'NOT_IMPLEMENTED';

export type LicenceStatus =
  | 'public_domain'
  | 'cc_by_4_0'
  | 'godl_india'
  | 'free_reuse_with_attribution'
  | 'commercial_license_required'
  | 'permission_required'
  | 'non_commercial_only';

export type ProviderCategory =
  | 'indian_official'
  | 'indian_statistics'
  | 'multilateral_economy'
  | 'central_bank_global'
  | 'business_news';

export interface IntelligenceProviderEntry {
  readonly id: string;
  readonly name: string;
  readonly category: ProviderCategory;
  readonly countryOrRegion: string;
  readonly dataSupplied: string;
  readonly officialSourceUrl: string;
  readonly apiOrFeedUrl: string | null;
  readonly authenticationRequirements: string;
  readonly commercialLicenceStatus: LicenceStatus;
  readonly commercialUseAllowed: boolean;
  readonly attributionRequirements: string;
  readonly rateLimits: string;
  readonly updateFrequency: string;
  readonly historicalCoverage: string;
  readonly integrationStatus: ProviderClassificationStatus;
  readonly knownLimitations: string;
  readonly requiredUserAction: string;
  readonly envVarsRequired: readonly string[];
  readonly lastVerificationDate: string;
}

export interface AttributionMetadata {
  readonly providerId: string;
  readonly providerName: string;
  readonly attributionText: string;
  readonly sourceUrl: string;
  readonly licenceStatus: LicenceStatus;
  readonly fullTextStored: false;
  readonly modificationNotice: string | null;
}

export interface BusinessImpactExplanation {
  readonly confirmedFacts: readonly string[];
  readonly reasonableImplications: readonly string[];
  readonly unknownsAndConditions: readonly string[];
  readonly recommendedOfficialSource: string;
  readonly disclaimer: string;
}

export interface IntelligenceRecord {
  readonly id: string;
  readonly headline: string;
  readonly summary: string | null;
  readonly sourceName: string;
  readonly sourceUrl: string;
  readonly officialSourceUrl: string | null;
  readonly publishedAt: string | null;
  readonly retrievedAt: string;
  readonly updatedAt: string | null;
  readonly countryCodes: readonly string[];
  readonly countryNames: readonly string[];
  readonly region: string;
  readonly category: IntelligenceCategory;
  readonly subcategory: IntelligenceSubcategory;
  readonly institution: string | null;
  readonly language: string;
  readonly contentType: IntelligenceContentType;
  readonly reliabilityTier: SourceReliabilityTier;
  readonly verificationStatus: VerificationStatus;
  readonly importance: ImportanceLevel;
  readonly relatedIndicators: readonly string[];
  readonly relatedEntities: readonly string[];
  readonly sectors: readonly string[];
  readonly effectiveDate: string | null;
  readonly deadlineDate: string | null;
  readonly recordNature: RecordNature;
  readonly attribution: AttributionMetadata;
  readonly canonicalUrl: string;
  readonly duplicateGroupId: string;
  readonly canonicalSourceId: string | null;
  readonly freshness: FreshnessClassification;
  readonly freshnessNote: string;
  readonly businessRelevance: BusinessImpactExplanation;
}

export type IndicatorFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'annual';
export type RevisionStatus = 'final' | 'provisional' | 'revised' | 'forecast' | 'unknown';

export interface EconomicIndicatorHistoricalPoint {
  readonly period: string;
  readonly publicationDate: string | null;
  readonly valueDecimal: string;
  readonly isForecast: boolean;
  readonly revisionStatus: RevisionStatus;
}

export interface EconomicIndicatorRecord {
  readonly id: string;
  readonly indicatorCode: string;
  readonly indicatorName: string;
  readonly countryCode: string;
  readonly countryName: string;
  readonly region: string;
  readonly unit: string;
  readonly currency: string | null;
  readonly frequency: IndicatorFrequency;
  readonly observationPeriod: string;
  readonly publicationDate: string | null;
  readonly actualValueDecimal: string | null;
  readonly previousValueDecimal: string | null;
  readonly revisedPreviousValueDecimal: string | null;
  readonly forecastValueDecimal: string | null;
  readonly isForecastSeries: boolean;
  readonly revisionStatus: RevisionStatus;
  readonly verificationStatus: VerificationStatus;
  readonly freshness: FreshnessClassification;
  readonly sourceName: string;
  readonly sourceUrl: string;
  readonly methodologyNotes: string;
  readonly attribution: AttributionMetadata;
  readonly retrievedAt: string;
  readonly history: readonly EconomicIndicatorHistoricalPoint[];
}

export type PolicyLifecycleStatus =
  | 'draft'
  | 'proposed'
  | 'announced'
  | 'notified'
  | 'open_for_applications'
  | 'active'
  | 'temporarily_suspended'
  | 'closed'
  | 'expired'
  | 'withdrawn'
  | 'superseded'
  | 'unknown';

export interface GovernmentPolicyRecord {
  readonly id: string;
  readonly officialTitle: string;
  readonly issuingAuthority: string;
  readonly jurisdiction: string;
  readonly countryCode: string;
  readonly targetAudience: string | null;
  readonly businessCategory: string | null;
  readonly eligibilityCriteria: string | null;
  readonly benefitsAndIncentives: string | null;
  readonly applicationProcedure: string | null;
  readonly requiredDocumentation: readonly string[];
  readonly applicationStartDate: string | null;
  readonly applicationEndDate: string | null;
  readonly effectiveDate: string | null;
  readonly status: PolicyLifecycleStatus;
  readonly verificationStatus: VerificationStatus;
  readonly officialGuidelinesUrl: string | null;
  readonly officialApplicationPortalUrl: string | null;
  readonly officialNotificationUrl: string;
  readonly lastVerifiedDate: string;
  readonly isIncomplete: boolean;
  readonly incompleteFields: readonly string[];
  readonly summary: string | null;
  readonly attribution: AttributionMetadata;
}

export interface AiIntelligenceAnalysis {
  readonly recordId: string;
  readonly generativeAiAvailable: false;
  readonly analysisMode: 'non_generative_source_grounded';
  readonly unavailabilityNotice: string;
  readonly aiGeneratedLabel: 'Deterministic Source-Grounded Extraction (Non-Generative Fallback)';
  readonly summary: string;
  readonly topicTags: readonly string[];
  readonly countryTags: readonly string[];
  readonly sectorTags: readonly string[];
  readonly importance: ImportanceLevel;
  readonly extractedInstitutions: readonly string[];
  readonly extractedDates: readonly string[];
  readonly supportingSourceUrl: string;
  readonly businessImpact: BusinessImpactExplanation;
  readonly disclaimer: string;
}

export interface ProviderHealthSnapshot {
  readonly providerId: string;
  readonly integrationStatus: ProviderClassificationStatus;
  readonly circuitState: 'closed' | 'open' | 'half_open';
  readonly consecutiveFailures: number;
  readonly totalRequests: number;
  readonly cacheHits: number;
  readonly cacheMisses: number;
  readonly staleFallbacks: number;
  readonly lastSuccessAt: string | null;
  readonly lastFailureAt: string | null;
  readonly lastErrorCode: string | null;
}

export interface IntelligenceErrorPayload {
  readonly code:
    | 'INVALID_PARAMETER'
    | 'UNSUPPORTED_COUNTRY'
    | 'RATE_LIMITED'
    | 'PROVIDER_OUTAGE'
    | 'INVALID_PROVIDER_RESPONSE'
    | 'BLOCKED_BY_EXTERNAL_DEPENDENCY'
    | 'REQUIRES_CREDENTIALS'
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'INTERNAL_ERROR';
  readonly message: string;
  readonly providerId?: string;
  readonly retryAfterSeconds?: number;
  readonly requiredAction?: string;
}

export interface ApiResponse<T> {
  readonly ok: boolean;
  readonly data: T | null;
  readonly error: IntelligenceErrorPayload | null;
  readonly meta: {
    readonly retrievedAt: string;
    readonly cached: boolean;
    readonly stale: boolean;
    readonly requestId: string;
  };
}
