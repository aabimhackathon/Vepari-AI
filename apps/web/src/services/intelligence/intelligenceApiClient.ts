/**
 * Browser-side client for VEPARI AI's server-side Intelligence Gateway (/api/intelligence/*).
 *
 * Never stores API keys and never fetches third-party news/economic providers directly from the browser.
 */

export type IntelligenceCategoryDto =
  | 'economy'
  | 'government_and_policy'
  | 'business_and_industry'
  | 'financial_and_regulatory'
  | 'global_developments';

export type IntelligenceContentTypeDto =
  | 'official_announcement'
  | 'policy_notification'
  | 'statistical_release'
  | 'consultation_or_draft'
  | 'institutional_report'
  | 'business_news'
  | 'speech_or_interview';

export type VerificationStatusDto =
  | 'officially_confirmed'
  | 'reported_reputable'
  | 'proposed_or_consultation'
  | 'preliminary_unverified'
  | 'forecast_or_projection'
  | 'historical';

export type ImportanceLevelDto = 'high' | 'medium' | 'low';

export type ProviderStatusDto =
  | 'ACTIVE'
  | 'ACTIVE_WITH_LIMITATIONS'
  | 'REQUIRES_CREDENTIALS'
  | 'BLOCKED_BY_EXTERNAL_DEPENDENCY'
  | 'UNAVAILABLE'
  | 'NOT_IMPLEMENTED';

export interface IntelligenceAttributionDto {
  readonly providerId: string;
  readonly providerName: string;
  readonly attributionText: string;
  readonly sourceUrl: string;
  readonly licenceStatus: string;
  readonly fullTextStored: false;
  readonly modificationNotice: string | null;
}

export interface BusinessImpactDto {
  readonly confirmedFacts: readonly string[];
  readonly reasonableImplications: readonly string[];
  readonly unknownsAndConditions: readonly string[];
  readonly recommendedOfficialSource: string;
  readonly disclaimer: string;
}

export interface IntelligenceRecordDto {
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
  readonly category: IntelligenceCategoryDto;
  readonly subcategory: string;
  readonly institution: string | null;
  readonly language: string;
  readonly contentType: IntelligenceContentTypeDto;
  readonly reliabilityTier: string;
  readonly verificationStatus: VerificationStatusDto;
  readonly importance: ImportanceLevelDto;
  readonly relatedIndicators: readonly string[];
  readonly relatedEntities: readonly string[];
  readonly sectors: readonly string[];
  readonly effectiveDate: string | null;
  readonly deadlineDate: string | null;
  readonly recordNature: string;
  readonly attribution: IntelligenceAttributionDto;
  readonly canonicalUrl: string;
  readonly duplicateGroupId: string;
  readonly canonicalSourceId: string | null;
  readonly freshness: string;
  readonly freshnessNote: string;
  readonly businessRelevance: BusinessImpactDto;
}

export interface EconomicIndicatorPointDto {
  readonly period: string;
  readonly publicationDate: string | null;
  readonly valueDecimal: string;
  readonly isForecast: boolean;
  readonly revisionStatus: 'final' | 'provisional' | 'revised' | 'forecast' | 'unknown';
}

export interface EconomicIndicatorDto {
  readonly id: string;
  readonly indicatorCode: string;
  readonly indicatorName: string;
  readonly countryCode: string;
  readonly countryName: string;
  readonly region: string;
  readonly unit: string;
  readonly currency: string | null;
  readonly frequency: string;
  readonly observationPeriod: string;
  readonly publicationDate: string | null;
  readonly actualValueDecimal: string | null;
  readonly previousValueDecimal: string | null;
  readonly revisedPreviousValueDecimal: string | null;
  readonly forecastValueDecimal: string | null;
  readonly isForecastSeries: boolean;
  readonly revisionStatus: 'final' | 'provisional' | 'revised' | 'forecast' | 'unknown';
  readonly verificationStatus: VerificationStatusDto;
  readonly freshness: string;
  readonly sourceName: string;
  readonly sourceUrl: string;
  readonly methodologyNotes: string;
  readonly attribution: IntelligenceAttributionDto;
  readonly retrievedAt: string;
  readonly history: readonly EconomicIndicatorPointDto[];
}

export interface GovernmentPolicyDto {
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
  readonly status: string;
  readonly verificationStatus: VerificationStatusDto;
  readonly officialGuidelinesUrl: string | null;
  readonly officialApplicationPortalUrl: string | null;
  readonly officialNotificationUrl: string;
  readonly lastVerifiedDate: string;
  readonly isIncomplete: boolean;
  readonly incompleteFields: readonly string[];
  readonly summary: string | null;
  readonly attribution: IntelligenceAttributionDto;
}

export interface OfficialPolicyPortalDto {
  readonly id: string;
  readonly name: string;
  readonly issuingAuthority: string;
  readonly countryCode: string;
  readonly jurisdiction: string;
  readonly scopeSummary: string;
  readonly officialPortalUrl: string;
  readonly feedIntegrationStatus: 'ACTIVE_WITH_LIMITATIONS' | 'REQUIRES_CREDENTIALS' | 'BLOCKED_BY_EXTERNAL_DEPENDENCY';
}

export interface IntelligenceProviderDto {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly countryOrRegion: string;
  readonly dataSupplied: string;
  readonly officialSourceUrl: string;
  readonly apiOrFeedUrl: string | null;
  readonly authenticationRequirements: string;
  readonly commercialLicenceStatus: string;
  readonly commercialUseAllowed: boolean;
  readonly attributionRequirements: string;
  readonly rateLimits: string;
  readonly updateFrequency: string;
  readonly historicalCoverage: string;
  readonly integrationStatus: ProviderStatusDto;
  readonly knownLimitations: string;
  readonly requiredUserAction: string;
  readonly envVarsRequired: readonly string[];
  readonly lastVerificationDate: string;
}

export interface ProviderHealthDto {
  readonly providerId: string;
  readonly integrationStatus: ProviderStatusDto;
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

export interface AiIntelligenceAnalysisDto {
  readonly recordId: string;
  readonly generativeAiAvailable: false;
  readonly analysisMode: 'non_generative_source_grounded';
  readonly unavailabilityNotice: string;
  readonly aiGeneratedLabel: string;
  readonly summary: string;
  readonly topicTags: readonly string[];
  readonly countryTags: readonly string[];
  readonly sectorTags: readonly string[];
  readonly importance: ImportanceLevelDto;
  readonly extractedInstitutions: readonly string[];
  readonly extractedDates: readonly string[];
  readonly supportingSourceUrl: string;
  readonly businessImpact: BusinessImpactDto;
  readonly disclaimer: string;
}

export interface IntelligenceOverviewDto {
  readonly defaultCountryCode: string;
  readonly defaultCountryName: string;
  readonly registeredCountryCount: number;
  readonly featuredIndicators: {
    readonly india: readonly EconomicIndicatorDto[];
    readonly global: readonly EconomicIndicatorDto[];
    readonly stale: boolean;
  };
  readonly recentDevelopments: readonly IntelligenceRecordDto[];
  readonly policies: readonly GovernmentPolicyDto[];
  readonly officialPortals: readonly OfficialPolicyPortalDto[];
  readonly businessNewsStatus: {
    readonly status: 'ACTIVE' | 'REQUIRES_CREDENTIALS' | 'BLOCKED_BY_EXTERNAL_DEPENDENCY';
    readonly message: string;
    readonly requiredAction: string;
  };
  readonly aiCapabilityStatus: {
    readonly generativeAiAvailable: false;
    readonly mode: 'non_generative_source_grounded';
    readonly notice: string;
  };
  readonly providers: readonly IntelligenceProviderDto[];
  readonly health: readonly ProviderHealthDto[];
}

export interface IntelligenceFeedResultDto {
  readonly items: readonly IntelligenceRecordDto[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
  readonly stale: boolean;
}

export interface CountryOptionDto {
  readonly alpha2: string;
  readonly alpha3: string;
  readonly name: string;
  readonly region: string;
  readonly currencyCode: string | null;
}

export interface IntelligenceGatewayEnvelope<T> {
  readonly ok: boolean;
  readonly data: T | null;
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly providerId?: string;
    readonly retryAfterSeconds?: number;
    readonly requiredAction?: string;
  } | null;
  readonly meta: {
    readonly retrievedAt: string;
    readonly cached: boolean;
    readonly stale: boolean;
    readonly requestId: string;
  };
}

export function isSafeExternalHttpsUrl(url: string | null | undefined): url is string {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function fetchGateway<T>(
  path: string,
  params?: Record<string, string | undefined>,
): Promise<IntelligenceGatewayEnvelope<T>> {
  const cleanParams = new URLSearchParams();
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v.trim() !== '') {
        cleanParams.set(k, v.trim());
      }
    }
  }
  const queryString = cleanParams.toString();
  const suffix = queryString ? `?${queryString}` : '';

  try {
    const response = await fetch(`/api/intelligence/${path}${suffix}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const text = await response.text();
    try {
      return JSON.parse(text) as IntelligenceGatewayEnvelope<T>;
    } catch {
      return {
        ok: false,
        data: null,
        error: {
          code: 'PROVIDER_OUTAGE',
          message: 'Intelligence gateway endpoint is unavailable in this environment.',
        },
        meta: {
          retrievedAt: new Date().toISOString(),
          cached: false,
          stale: false,
          requestId: 'unavailable',
        },
      };
    }
  } catch {
    return {
      ok: false,
      data: null,
      error: {
        code: 'PROVIDER_OUTAGE',
        message: 'Unable to reach the intelligence gateway endpoint.',
      },
      meta: {
        retrievedAt: new Date().toISOString(),
        cached: false,
        stale: false,
        requestId: 'network-error',
      },
    };
  }
}

export async function fetchIntelligenceOverview(): Promise<
  IntelligenceGatewayEnvelope<IntelligenceOverviewDto>
> {
  return fetchGateway<IntelligenceOverviewDto>('overview');
}

export async function fetchIntelligenceFeed(params: {
  readonly q?: string;
  readonly country?: string;
  readonly region?: string;
  readonly category?: string;
  readonly contentType?: string;
  readonly verificationStatus?: string;
  readonly importance?: string;
  readonly publisher?: string;
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly page?: number;
  readonly pageSize?: number;
}): Promise<IntelligenceGatewayEnvelope<IntelligenceFeedResultDto>> {
  return fetchGateway<IntelligenceFeedResultDto>('feed', {
    q: params.q,
    country: params.country,
    region: params.region,
    category: params.category,
    contentType: params.contentType,
    verificationStatus: params.verificationStatus,
    importance: params.importance,
    publisher: params.publisher,
    dateFrom: params.dateFrom,
    dateTo: params.dateTo,
    page: params.page !== undefined ? String(params.page) : undefined,
    pageSize: params.pageSize !== undefined ? String(params.pageSize) : undefined,
  });
}

export async function fetchCountryIndicators(countryCode: string): Promise<
  IntelligenceGatewayEnvelope<{
    readonly country: { readonly alpha2: string; readonly alpha3: string; readonly name: string };
    readonly indicators: readonly EconomicIndicatorDto[];
    readonly stale: boolean;
  }>
> {
  return fetchGateway('indicators', { country: countryCode });
}

export async function fetchGovernmentPolicies(countryCode?: string): Promise<
  IntelligenceGatewayEnvelope<{
    readonly policies: readonly GovernmentPolicyDto[];
    readonly portals: readonly OfficialPolicyPortalDto[];
    readonly stale: boolean;
  }>
> {
  return fetchGateway('policies', { country: countryCode });
}

export async function fetchSupportedIntelligenceCountries(): Promise<
  IntelligenceGatewayEnvelope<{ readonly countries: readonly CountryOptionDto[] }>
> {
  return fetchGateway('countries');
}

export async function analyzeIntelligenceRecord(
  id: string,
): Promise<IntelligenceGatewayEnvelope<AiIntelligenceAnalysisDto>> {
  return fetchGateway<AiIntelligenceAnalysisDto>('analyze', { id });
}
