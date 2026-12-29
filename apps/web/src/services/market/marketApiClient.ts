/**
 * Browser-side client for VEPARI AI's server-side market-data gateway (/api/market/*).
 *
 * Never holds API keys and never calls third-party secret-bearing providers directly.
 */

export type MarketFreshness = 'fresh' | 'stale' | 'unavailable';
export type MarketClassification =
  | 'reference_rate'
  | 'indicative_rate'
  | 'market_quote'
  | 'delayed_quote'
  | 'end_of_day'
  | 'derived_cross_rate';

export interface ProviderAttributionDto {
  readonly providerId: string;
  readonly providerName: string;
  readonly text: string;
  readonly url: string;
  readonly licenceStatus: string;
  readonly modificationNotice: string | null;
}

export interface MarketEnvelopeDto {
  readonly instrumentId: string;
  readonly instrumentType: string;
  readonly providerId: string;
  readonly providerSymbol: string;
  readonly baseCurrency: string;
  readonly quoteCurrency: string;
  readonly valueScaled: string;
  readonly scale: number;
  readonly valueDecimal: string;
  readonly unit: string;
  readonly observationTime: string;
  readonly retrievedAt: string;
  readonly publishedAt: string | null;
  readonly freshness: MarketFreshness;
  readonly dataClassification: MarketClassification;
  readonly marketStatus: string;
  readonly attribution: ProviderAttributionDto;
  readonly licenceStatus: string;
  readonly sourceReference: string;
  readonly staleWarning: string | null;
}

export interface FxRateDto {
  readonly envelope: MarketEnvelopeDto;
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

export interface FxConversionDto {
  readonly fromCurrency: string;
  readonly toCurrency: string;
  readonly fromMinorUnit: number;
  readonly toMinorUnit: number;
  readonly inputAmountDecimal: string;
  readonly inputMinorUnits: string;
  readonly convertedAmountDecimal: string;
  readonly convertedMinorUnits: string;
  readonly roundingApplied: boolean;
  readonly rate: FxRateDto;
}

export interface FxHistoryDto {
  readonly base: string;
  readonly quote: string;
  readonly from: string;
  readonly to: string;
  readonly providerId: string;
  readonly dataClassification: MarketClassification;
  readonly freshness: MarketFreshness;
  readonly attribution: ProviderAttributionDto;
  readonly derivedCrossRate: boolean;
  readonly derivedViaCurrency: string | null;
  readonly retrievedAt: string;
  readonly points: readonly {
    readonly date: string;
    readonly rateDecimal: string;
    readonly valueScaled: string;
    readonly scale: number;
  }[];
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

export interface CryptoAssetDto {
  readonly envelope: MarketEnvelopeDto;
  readonly assetId: string;
  readonly name: string;
  readonly symbol: string;
  readonly imageUrl: string | null;
  readonly priceUsdDecimal: string | null;
  readonly priceInrDecimal: string | null;
  readonly marketCapUsdDecimal: string | null;
  readonly volume24hUsdDecimal: string | null;
  readonly change24hPercent: string | null;
  readonly change7dPercent: string | null;
  readonly change30dPercent: string | null;
  readonly circulatingSupplyDecimal: string | null;
  readonly maxSupplyDecimal: string | null;
  readonly marketCapRank: number | null;
  readonly riskDisclosure: string;
}

export interface ProviderRegisterDto {
  readonly id: string;
  readonly name: string;
  readonly category: 'fx' | 'crypto' | 'securities';
  readonly apiEndpoint: string;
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
  readonly status: 'active' | 'degraded' | 'unavailable' | 'blocked_by_external_dependency';
  readonly licenceStatus: string;
  readonly termsUrl: string;
}

export interface ProviderHealthDto {
  readonly providerId: string;
  readonly status: string;
  readonly circuitState: string;
  readonly totalRequests: number;
  readonly cacheHits: number;
  readonly staleFallbacks: number;
  readonly lastSuccessAt: string | null;
  readonly lastErrorCode: string | null;
}

export interface MarketOverviewDto {
  readonly defaultBusinessCurrency: string;
  readonly defaultReferenceCurrency: string;
  readonly supportedFiatCount: number;
  readonly fx: {
    readonly status: 'active' | 'degraded' | 'unavailable';
    readonly base: string;
    readonly rates: readonly FxRateDto[];
    readonly error: string | null;
  };
  readonly crypto: {
    readonly status: 'active' | 'blocked_by_external_dependency';
    readonly assets: readonly CryptoAssetDto[];
    readonly message: string | null;
    readonly requiredAction: string | null;
  };
  readonly securities: {
    readonly status: 'active' | 'blocked_by_external_dependency';
    readonly marketSessions: readonly {
      readonly exchangeCode: string;
      readonly countryCode: string;
      readonly timezone: string;
      readonly sessionStatus: string;
    }[];
    readonly trackedIndicesCatalog: readonly {
      readonly id: string;
      readonly name: string;
      readonly exchangeCode: string;
      readonly countryCode: string;
      readonly tradingCurrency: string;
      readonly status: 'blocked_by_external_dependency';
    }[];
    readonly message: string | null;
    readonly requiredAction: string | null;
  };
  readonly providers: readonly ProviderRegisterDto[];
  readonly health: readonly ProviderHealthDto[];
}

export interface GatewayEnvelope<T> {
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
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function fetchGateway<T>(path: string, params?: Record<string, string>): Promise<GatewayEnvelope<T>> {
  const query = params ? `?${new URLSearchParams(params).toString()}` : '';
  const response = await fetch(`/api/market/${path}${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const text = await response.text();
  try {
    return JSON.parse(text) as GatewayEnvelope<T>;
  } catch {
    return {
      ok: false,
      data: null,
      error: {
        code: 'PROVIDER_OUTAGE',
        message: 'Market data gateway endpoint is unavailable in this environment.',
      },
      meta: {
        retrievedAt: new Date().toISOString(),
        cached: false,
        stale: false,
        requestId: 'unavailable',
      },
    };
  }
}

export async function fetchMarketOverview(): Promise<GatewayEnvelope<MarketOverviewDto>> {
  return fetchGateway<MarketOverviewDto>('overview');
}

export async function fetchFxLatest(
  base: string,
  quotes?: readonly string[],
): Promise<GatewayEnvelope<{ readonly base: string; readonly rates: readonly FxRateDto[] }>> {
  const params: Record<string, string> = { base };
  if (quotes && quotes.length > 0) params.quotes = quotes.join(',');
  return fetchGateway('fx/latest', params);
}

export async function fetchFxConversion(
  from: string,
  to: string,
  amount: string,
  date?: string,
): Promise<GatewayEnvelope<FxConversionDto>> {
  const params: Record<string, string> = { from, to, amount };
  if (date) params.date = date;
  return fetchGateway<FxConversionDto>('fx/convert', params);
}

export async function fetchFxHistory(
  base: string,
  quote: string,
  from: string,
  to: string,
): Promise<GatewayEnvelope<FxHistoryDto>> {
  return fetchGateway<FxHistoryDto>('fx/history', { base, quote, from, to });
}

export async function fetchSupportedCurrencies(): Promise<
  GatewayEnvelope<{
    readonly currencies: readonly {
      readonly code: string;
      readonly name: string;
      readonly symbol: string | null;
      readonly minorUnit: number | null;
    }[];
  }>
> {
  return fetchGateway('currencies');
}
