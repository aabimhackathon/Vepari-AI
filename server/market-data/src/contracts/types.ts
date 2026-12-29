/**
 * Common market-data envelope and strictly separated domain contracts
 * for VEPARI AI Phase 02.
 *
 * Server-only module: never import this file from browser components.
 */

export type InstrumentType = 'fx_pair' | 'crypto_asset' | 'security_index' | 'security_equity';

export type DataClassification =
  | 'reference_rate'
  | 'indicative_rate'
  | 'market_quote'
  | 'delayed_quote'
  | 'end_of_day'
  | 'derived_cross_rate';

export type FreshnessStatus = 'fresh' | 'stale' | 'unavailable';

export type MarketStatus = 'open' | 'closed' | 'pre_market' | 'after_hours' | 'daily_fixing' | 'unknown';

export type LicenceStatus =
  | 'commercial_permitted_with_attribution'
  | 'commercial_permitted_with_third_party_notice'
  | 'commercial_license_required'
  | 'non_commercial_only'
  | 'exchange_license_required';

export type ProviderOperationalStatus =
  | 'active'
  | 'degraded'
  | 'unavailable'
  | 'blocked_by_external_dependency';

export interface ProviderAttribution {
  readonly providerId: string;
  readonly providerName: string;
  readonly text: string;
  readonly url: string;
  readonly licenceStatus: LicenceStatus;
  readonly modificationNotice: string | null;
}

/**
 * Shared metadata envelope attached to every normalized market observation.
 * Numeric values are carried as exact integer-scaled decimal strings (valueScaled + scale)
 * to avoid floating-point drift in downstream financial systems.
 */
export interface MarketObservationEnvelope {
  readonly instrumentId: string;
  readonly instrumentType: InstrumentType;
  readonly providerId: string;
  readonly providerSymbol: string;
  readonly baseCurrency: string;
  readonly quoteCurrency: string;
  /** Signed integer string scaled by 10^scale (e.g. "92890000" with scale 6 => 92.89). */
  readonly valueScaled: string;
  readonly scale: number;
  /** Human-friendly exact decimal string matching valueScaled/10^scale. */
  readonly valueDecimal: string;
  readonly unit: string;
  /** Provider's observation date or ISO timestamp (never fabricated). */
  readonly observationTime: string;
  /** ISO timestamp when VEPARI AI fetched this payload. */
  readonly retrievedAt: string;
  /** Provider publication timestamp when explicitly available, otherwise null. */
  readonly publishedAt: string | null;
  readonly freshness: FreshnessStatus;
  readonly dataClassification: DataClassification;
  readonly marketStatus: MarketStatus;
  readonly attribution: ProviderAttribution;
  readonly licenceStatus: LicenceStatus;
  readonly sourceReference: string;
  readonly staleWarning: string | null;
}

/** Foreign-exchange rate observation (separate domain from crypto & securities). */
export interface FxRateObservation {
  readonly envelope: MarketObservationEnvelope;
  readonly base: string;
  readonly quote: string;
  readonly rateDecimal: string;
  readonly inverseRateDecimal: string;
  readonly rateDate: string;
  readonly derivedCrossRate: boolean;
  readonly derivedViaCurrency: string | null;
  readonly derivedInverted: boolean;
  readonly cacheHit: boolean;
}

export interface FxHistoricalPoint {
  readonly date: string;
  readonly rateDecimal: string;
  readonly valueScaled: string;
  readonly scale: number;
}

export interface FxHistoryResponse {
  readonly base: string;
  readonly quote: string;
  readonly from: string;
  readonly to: string;
  readonly providerId: string;
  readonly dataClassification: DataClassification;
  readonly freshness: FreshnessStatus;
  readonly attribution: ProviderAttribution;
  readonly derivedCrossRate: boolean;
  readonly derivedViaCurrency: string | null;
  readonly retrievedAt: string;
  readonly points: readonly FxHistoricalPoint[];
  readonly summary: {
    readonly firstDate: string;
    readonly lastDate: string;
    readonly startRate: string;
    readonly endRate: string;
    readonly highRate: string;
    readonly lowRate: string;
    readonly changePercent: string;
    readonly pointCount: number;
  } | null;
  readonly cacheHit: boolean;
}

export interface FxConversionResult {
  readonly fromCurrency: string;
  readonly toCurrency: string;
  readonly fromMinorUnit: number;
  readonly toMinorUnit: number;
  readonly inputAmountDecimal: string;
  readonly inputMinorUnits: string;
  readonly convertedAmountDecimal: string;
  readonly convertedMinorUnits: string;
  readonly roundingApplied: boolean;
  readonly rate: FxRateObservation;
}

/** Cryptocurrency market record (strictly separate from ISO 4217 fiat currencies). */
export interface CryptoAssetMarketRecord {
  readonly envelope: MarketObservationEnvelope;
  readonly assetId: string;
  readonly name: string;
  readonly symbol: string;
  readonly imageUrl: string | null;
  readonly network: string | null;
  readonly contractAddress: string | null;
  readonly assetClassification: 'layer_1' | 'layer_2' | 'token' | 'stablecoin' | 'unknown';
  readonly tradingPairs: readonly string[];
  readonly exchangeAvailability: readonly string[];
  readonly priceUsdDecimal: string | null;
  readonly priceInrDecimal: string | null;
  readonly marketCapUsdDecimal: string | null;
  readonly volume24hUsdDecimal: string | null;
  readonly change24hPercent: string | null;
  readonly change7dPercent: string | null;
  readonly change30dPercent: string | null;
  readonly circulatingSupplyDecimal: string | null;
  readonly totalSupplyDecimal: string | null;
  readonly maxSupplyDecimal: string | null;
  readonly marketCapRank: number | null;
  readonly riskDisclosure: string;
}

export interface CryptoHistoryPoint {
  readonly timestamp: string;
  readonly priceDecimal: string;
  readonly valueScaled: string;
  readonly scale: number;
}

/** Securities index & equity quote contracts (separate from FX & crypto). */
export interface MarketIndexObservation {
  readonly envelope: MarketObservationEnvelope;
  readonly indexId: string;
  readonly name: string;
  readonly symbol: string;
  readonly exchangeCode: string;
  readonly countryCode: string;
  readonly timezone: string;
  readonly tradingCurrency: string;
  readonly changeAbsoluteDecimal: string | null;
  readonly changePercent: string | null;
  readonly volume: string | null;
  readonly previousCloseDecimal: string | null;
  readonly openDecimal: string | null;
  readonly highDecimal: string | null;
  readonly lowDecimal: string | null;
  readonly riskDisclosure: string;
}

export interface SecurityQuoteObservation {
  readonly envelope: MarketObservationEnvelope;
  readonly securityId: string;
  readonly symbol: string;
  readonly name: string;
  readonly exchangeCode: string;
  readonly countryCode: string;
  readonly timezone: string;
  readonly tradingCurrency: string;
  readonly changeAbsoluteDecimal: string | null;
  readonly changePercent: string | null;
  readonly volume: string | null;
  readonly previousCloseDecimal: string | null;
  readonly openDecimal: string | null;
  readonly highDecimal: string | null;
  readonly lowDecimal: string | null;
  readonly riskDisclosure: string;
}

export interface SecurityHistoricalPoint {
  readonly date: string;
  readonly openDecimal: string;
  readonly highDecimal: string;
  readonly lowDecimal: string;
  readonly closeDecimal: string;
  readonly volume: string | null;
}

export type MarketDataCategory = 'fx' | 'crypto' | 'securities';

export interface ProviderRegisterEntry {
  readonly id: string;
  readonly name: string;
  readonly category: MarketDataCategory;
  readonly apiEndpoint: string;
  readonly authenticationMethod: 'none' | 'api_key_header' | 'api_key_query' | 'licensed_vendor_credentials';
  readonly pricingTier: string;
  readonly rateLimits: string;
  readonly updateFrequency: string;
  readonly historicalCoverage: string;
  readonly commercialUseAllowed: boolean;
  readonly redistributionRestrictions: string;
  readonly attributionRequirement: string;
  readonly apiKeyRequired: boolean;
  readonly envVarsRequired: readonly string[];
  readonly requiredUserAction: string;
  readonly status: ProviderOperationalStatus;
  readonly licenceStatus: LicenceStatus;
  readonly termsUrl: string;
}

export interface ProviderHealthSnapshot {
  readonly providerId: string;
  readonly status: ProviderOperationalStatus;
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

export interface MarketErrorPayload {
  readonly code:
    | 'INVALID_PARAMETER'
    | 'UNSUPPORTED_CURRENCY'
    | 'PAIR_UNAVAILABLE'
    | 'DATE_UNAVAILABLE'
    | 'RATE_LIMITED'
    | 'PROVIDER_OUTAGE'
    | 'INVALID_PROVIDER_RESPONSE'
    | 'BLOCKED_BY_EXTERNAL_DEPENDENCY'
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
  readonly error: MarketErrorPayload | null;
  readonly meta: {
    readonly retrievedAt: string;
    readonly cached: boolean;
    readonly stale: boolean;
    readonly requestId: string;
  };
}
