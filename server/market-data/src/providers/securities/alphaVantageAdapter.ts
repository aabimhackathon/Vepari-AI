import { buildAttribution } from '../../attribution/providerRegister.js';
import { MarketDataCache, sharedMarketCache } from '../../caching/marketCache.js';
import type {
  MarketObservationEnvelope,
  MarketStatus,
  SecurityQuoteObservation,
} from '../../contracts/types.js';
import { MarketDataError, assertAllowedOutboundUrl } from '../../security/authAndLimits.js';
import { parseDecimalToScaled } from '../../validation/decimalMath.js';
import { validateSecuritySymbol } from '../../validation/marketValidation.js';

const ALPHA_VANTAGE_ENDPOINT = 'https://www.alphavantage.co/query';
const EOD_TTL_MS = 60 * 60 * 1_000;
const EOD_MAX_STALE_MS = 24 * 60 * 60 * 1_000;
const RISK_DISCLOSURE =
  'Securities quotes are informational market data only (delayed/end-of-day unless explicitly licensed real-time). Not investment advice or brokerage execution.';

export interface AlphaVantageAdapterConfig {
  readonly apiKey?: string;
  readonly commercialLicenseConfirmed?: boolean;
  readonly cache?: MarketDataCache;
  readonly fetcher?: typeof fetch;
}

/**
 * Determine regular trading session status using exchange timezone.
 * Does not account for exchange-specific holidays (documented clearly).
 */
export function computeExchangeMarketStatus(
  exchangeCode: string,
  now: Date = new Date(),
): { readonly status: MarketStatus; readonly timezone: string } {
  const code = exchangeCode.toUpperCase();
  let timezone = 'America/New_York';
  let openMinutes = 9 * 60 + 30;
  let closeMinutes = 16 * 60;

  if (code === 'NSE' || code === 'BSE') {
    timezone = 'Asia/Kolkata';
    openMinutes = 9 * 60 + 15;
    closeMinutes = 15 * 60 + 30;
  } else if (code === 'LSE') {
    timezone = 'Europe/London';
    openMinutes = 8 * 60;
    closeMinutes = 16 * 60 + 30;
  } else if (code === 'TSE') {
    timezone = 'Asia/Tokyo';
    openMinutes = 9 * 60;
    closeMinutes = 15 * 60;
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });
    const parts = formatter.formatToParts(now);
    const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? -1);
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? -1);

    if (weekday === 'Sat' || weekday === 'Sun') {
      return { status: 'closed', timezone };
    }
    const total = hour * 60 + minute;
    if (total >= openMinutes && total < closeMinutes) {
      return { status: 'open', timezone };
    }
    return { status: 'closed', timezone };
  } catch {
    return { status: 'unknown', timezone };
  }
}

export function normalizeAlphaVantageGlobalQuote(
  payload: unknown,
  meta: {
    readonly symbol: string;
    readonly name: string;
    readonly exchangeCode: string;
    readonly countryCode: string;
    readonly tradingCurrency: string;
  },
  retrievedAt: string,
  sourceReference: string,
  stale: boolean = false,
): SecurityQuoteObservation | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const quote = (payload as Record<string, unknown>)['Global Quote'];
  if (!quote || typeof quote !== 'object' || Array.isArray(quote)) return null;
  const q = quote as Record<string, unknown>;

  const priceScaled =
    typeof q['05. price'] === 'string' ? parseDecimalToScaled(q['05. price'], 4) : null;
  const tradingDay =
    typeof q['07. latest trading day'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(q['07. latest trading day'])
      ? q['07. latest trading day']
      : null;

  if (!priceScaled || BigInt(priceScaled.valueScaled) <= 0n || !tradingDay) return null;

  const { status: marketStatus, timezone } = computeExchangeMarketStatus(meta.exchangeCode);
  const attribution = buildAttribution('alpha-vantage-commercial');

  const envelope: MarketObservationEnvelope = Object.freeze({
    instrumentId: `security:${meta.exchangeCode}:${meta.symbol}`,
    instrumentType: 'security_equity',
    providerId: 'alpha-vantage-commercial',
    providerSymbol: meta.symbol,
    baseCurrency: meta.symbol,
    quoteCurrency: meta.tradingCurrency,
    valueScaled: priceScaled.valueScaled,
    scale: priceScaled.scale,
    valueDecimal: priceScaled.decimal,
    unit: meta.tradingCurrency,
    observationTime: tradingDay,
    retrievedAt,
    publishedAt: null,
    freshness: stale ? 'stale' : 'fresh',
    dataClassification: 'end_of_day',
    marketStatus,
    attribution,
    licenceStatus: 'non_commercial_only',
    sourceReference,
    staleWarning: stale
      ? 'Serving last-known-good cached EOD security quote due to temporary provider unavailability.'
      : null,
  });

  const changePercentRaw =
    typeof q['10. change percent'] === 'string' ? q['10. change percent'].replace(/%/g, '').trim() : null;

  return Object.freeze({
    envelope,
    securityId: `${meta.exchangeCode}:${meta.symbol}`,
    symbol: meta.symbol,
    name: meta.name,
    exchangeCode: meta.exchangeCode,
    countryCode: meta.countryCode,
    timezone,
    tradingCurrency: meta.tradingCurrency,
    changeAbsoluteDecimal:
      typeof q['09. change'] === 'string' ? parseDecimalToScaled(q['09. change'], 4)?.decimal ?? null : null,
    changePercent: changePercentRaw ? parseDecimalToScaled(changePercentRaw, 2)?.decimal ?? null : null,
    volume: typeof q['06. volume'] === 'string' && /^\d+$/.test(q['06. volume']) ? q['06. volume'] : null,
    previousCloseDecimal:
      typeof q['08. previous close'] === 'string' ? parseDecimalToScaled(q['08. previous close'], 4)?.decimal ?? null : null,
    openDecimal:
      typeof q['02. open'] === 'string' ? parseDecimalToScaled(q['02. open'], 4)?.decimal ?? null : null,
    highDecimal:
      typeof q['03. high'] === 'string' ? parseDecimalToScaled(q['03. high'], 4)?.decimal ?? null : null,
    lowDecimal:
      typeof q['04. low'] === 'string' ? parseDecimalToScaled(q['04. low'], 4)?.decimal ?? null : null,
    riskDisclosure: RISK_DISCLOSURE,
  });
}

/**
 * Commercial Alpha Vantage adapter (EOD / delayed global & NSE/BSE equities).
 *
 * Strictly gated behind paid commercial license confirmation + server API key.
 * Real-time NSE/BSE exchange feeds are NOT scraped and remain blocked until
 * an exchange-authorised vendor contract is configured.
 */
export class AlphaVantageCommercialAdapter {
  private readonly apiKey: string;
  private readonly commercialLicenseConfirmed: boolean;
  private readonly cache: MarketDataCache;
  private readonly fetcher: typeof fetch;

  constructor(config: AlphaVantageAdapterConfig = {}) {
    this.apiKey = (config.apiKey ?? process.env.ALPHA_VANTAGE_API_KEY ?? '').trim();
    this.commercialLicenseConfirmed =
      config.commercialLicenseConfirmed ??
      process.env.ALPHA_VANTAGE_COMMERCIAL_LICENSE_CONFIRMED === 'true';
    this.cache = config.cache ?? sharedMarketCache;
    this.fetcher = config.fetcher ?? fetch;
  }

  private assertCommercialAccess(): void {
    if (!this.apiKey || !this.commercialLicenseConfirmed) {
      throw new MarketDataError(
        {
          code: 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
          providerId: 'alpha-vantage-commercial',
          message:
            'Securities market feed is disabled: Alpha Vantage free keys are strictly non-commercial, and NSE/BSE real-time feeds require an exchange-authorised vendor license.',
          requiredAction:
            'Obtain a commercial license and set ALPHA_VANTAGE_API_KEY + ALPHA_VANTAGE_COMMERCIAL_LICENSE_CONFIRMED=true in server environment variables.',
        },
        503,
      );
    }
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.commercialLicenseConfirmed);
  }

  async getGlobalQuote(symbolInput: string): Promise<SecurityQuoteObservation> {
    this.assertCommercialAccess();
    const symbol = validateSecuritySymbol(symbolInput);
    if (!symbol) {
      throw new MarketDataError({ code: 'INVALID_PARAMETER', message: 'Invalid security symbol.' }, 400);
    }

    const exchangeCode = symbol.endsWith('.BSE')
      ? 'BSE'
      : symbol.endsWith('.NSE')
        ? 'NSE'
        : 'US';
    const countryCode = exchangeCode === 'NSE' || exchangeCode === 'BSE' ? 'IN' : 'US';
    const tradingCurrency = countryCode === 'IN' ? 'INR' : 'USD';

    const cacheKey = `sec:quote:${symbol}`;
    const result = await this.cache.getOrFetch(
      {
        providerId: 'alpha-vantage-commercial',
        key: cacheKey,
        ttlMs: EOD_TTL_MS,
        maxStaleMs: EOD_MAX_STALE_MS,
      },
      async () => {
        const url = new URL(ALPHA_VANTAGE_ENDPOINT);
        url.searchParams.set('function', 'GLOBAL_QUOTE');
        url.searchParams.set('symbol', symbol);
        url.searchParams.set('apikey', this.apiKey);
        assertAllowedOutboundUrl(url.toString());

        const res = await this.fetcher(url.toString(), {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(8_000),
        });
        if (res.status === 429) {
          throw new MarketDataError(
            { code: 'RATE_LIMITED', providerId: 'alpha-vantage-commercial', message: 'Securities provider rate limit reached.', retryAfterSeconds: 60 },
            429,
          );
        }
        if (!res.ok) {
          throw new MarketDataError(
            { code: 'PROVIDER_OUTAGE', providerId: 'alpha-vantage-commercial', message: `Alpha Vantage returned HTTP ${res.status}.` },
            502,
          );
        }
        const payload = (await res.json()) as Record<string, unknown>;
        if (typeof payload.Note === 'string' || typeof payload.Information === 'string') {
          throw new MarketDataError(
            { code: 'RATE_LIMITED', providerId: 'alpha-vantage-commercial', message: 'Securities provider quota exceeded.', retryAfterSeconds: 60 },
            429,
          );
        }
        const normalized = normalizeAlphaVantageGlobalQuote(
          payload,
          { symbol, name: symbol, exchangeCode, countryCode, tradingCurrency },
          new Date().toISOString(),
          `${ALPHA_VANTAGE_ENDPOINT}?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}`,
          false,
        );
        if (!normalized) {
          throw new MarketDataError(
            { code: 'INVALID_PROVIDER_RESPONSE', providerId: 'alpha-vantage-commercial', message: 'Malformed or empty security quote payload.' },
            502,
          );
        }
        return normalized;
      },
    );

    return result.stale
      ? {
          ...result.value,
          envelope: { ...result.value.envelope, freshness: 'stale', staleWarning: 'Serving cached EOD quote.' },
        }
      : result.value;
  }
}
