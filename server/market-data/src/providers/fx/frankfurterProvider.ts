import { buildAttribution } from '../../attribution/providerRegister.js';
import { MarketDataCache, sharedMarketCache } from '../../caching/marketCache.js';
import type {
  FreshnessStatus,
  FxHistoricalPoint,
  FxHistoryResponse,
  FxRateObservation,
  MarketObservationEnvelope,
} from '../../contracts/types.js';
import { MarketDataError, assertAllowedOutboundUrl } from '../../security/authAndLimits.js';
import {
  compareScaledDecimals,
  computePercentChange,
  dividePositiveDecimals,
  parseDecimalToScaled,
} from '../../validation/decimalMath.js';
import {
  validateDateRange,
  validateFrankfurterRateArray,
  validateFrankfurterRateObject,
  validateIsoDate,
  validateIsoFiatCode,
} from '../../validation/marketValidation.js';

const DEFAULT_BASE_URL = 'https://api.frankfurter.dev/v2';
const DEFAULT_TIMEOUT_MS = 8_000;
const LATEST_TTL_MS = 4 * 60 * 60 * 1_000; // 4 hours (ECB publishes once per TARGET business day)
const LATEST_MAX_STALE_MS = 72 * 60 * 60 * 1_000; // 72 hours (handles weekends/holidays explicitly)
const HISTORY_TTL_MS = 24 * 60 * 60 * 1_000; // Historical daily fixings are immutable once published
const HISTORY_MAX_STALE_MS = 7 * 24 * 60 * 60 * 1_000;
const RATE_SCALE = 8;

export interface FrankfurterProviderOptions {
  readonly baseUrl?: string;
  readonly cache?: MarketDataCache;
  readonly fetcher?: typeof fetch;
  readonly enableCbuaeFallback?: boolean;
  readonly timeoutMs?: number;
}

/**
 * Determine freshness of a daily central-bank reference rate relative to now.
 * Accounts for weekends (Sat/Sun) and bank holidays: >4 calendar days old is marked stale.
 */
export function assessDailyFxFreshness(
  observationDate: string,
  nowMs: number = Date.now(),
  forcedStale: boolean = false,
): { readonly freshness: FreshnessStatus; readonly staleWarning: string | null } {
  if (forcedStale) {
    return {
      freshness: 'stale',
      staleWarning: 'Serving last-known-good cached reference rate because upstream provider is temporarily unavailable.',
    };
  }
  const obsMs = Date.parse(`${observationDate}T16:00:00Z`);
  if (!Number.isFinite(obsMs)) {
    return {
      freshness: 'stale',
      staleWarning: 'Observation date could not be verified against publication schedule.',
    };
  }
  const ageDays = (nowMs - obsMs) / 86_400_000;
  if (ageDays > 4) {
    return {
      freshness: 'stale',
      staleWarning: `Reference rate is dated ${observationDate} (${Math.floor(ageDays)} days old); check for market holidays or delayed publication.`,
    };
  }
  return { freshness: 'fresh', staleWarning: null };
}

async function fetchJsonWithRetry(
  url: string,
  fetcher: typeof fetch,
  timeoutMs: number,
  maxAttempts: number = 2,
): Promise<{ readonly status: number; readonly body: unknown }> {
  const safeUrl = assertAllowedOutboundUrl(url);
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetcher(safeUrl.toString(), {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'VEPARI-AI-MarketGateway/0.2',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (response.status === 404) {
        return { status: 404, body: null };
      }
      if (response.status === 429) {
        throw new MarketDataError(
          {
            code: 'RATE_LIMITED',
            message: 'FX provider rate limit reached. Serving cached value if available.',
            providerId: 'frankfurter-ecb',
            retryAfterSeconds: 60,
          },
          429,
        );
      }
      if (response.status >= 500 && attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
        continue;
      }
      if (!response.ok) {
        throw new MarketDataError(
          {
            code: 'PROVIDER_OUTAGE',
            message: `FX provider returned HTTP ${response.status}.`,
            providerId: 'frankfurter-ecb',
          },
          502,
        );
      }
      const body = (await response.json()) as unknown;
      return { status: 200, body };
    } catch (error) {
      if (error instanceof MarketDataError) throw error;
      lastError = error;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
      }
    }
  }

  throw new MarketDataError(
    {
      code: 'PROVIDER_OUTAGE',
      message: lastError instanceof Error ? lastError.message : 'Unable to reach FX provider.',
      providerId: 'frankfurter-ecb',
    },
    502,
  );
}

function buildFxObservation(params: {
  readonly base: string;
  readonly quote: string;
  readonly rateNumberOrString: number | string;
  readonly date: string;
  readonly providerId: 'frankfurter-ecb' | 'frankfurter-cbuae';
  readonly retrievedAt: string;
  readonly derivedCrossRate: boolean;
  readonly derivedViaCurrency: string | null;
  readonly derivedInverted: boolean;
  readonly forcedStale: boolean;
  readonly cacheHit: boolean;
  readonly sourceReference: string;
}): FxRateObservation {
  const scaled = parseDecimalToScaled(params.rateNumberOrString, RATE_SCALE);
  if (!scaled || BigInt(scaled.valueScaled) <= 0n) {
    throw new MarketDataError(
      {
        code: 'INVALID_PROVIDER_RESPONSE',
        message: 'FX provider returned an invalid non-positive rate.',
        providerId: params.providerId,
      },
      502,
    );
  }
  const inverse = dividePositiveDecimals('1', scaled.decimal, RATE_SCALE);
  if (!inverse) {
    throw new MarketDataError(
      {
        code: 'INVALID_PROVIDER_RESPONSE',
        message: 'Could not compute inverse rate from provider payload.',
        providerId: params.providerId,
      },
      502,
    );
  }

  const modificationNotice = params.derivedCrossRate
    ? `Calculated cross-rate derived via ${params.derivedViaCurrency ?? 'EUR'} from ${
        params.providerId === 'frankfurter-ecb' ? 'ECB EUR reference rates' : 'CBUAE AED reference rates'
      }. Not an independently traded market quote.`
    : params.derivedInverted
      ? 'Calculated inverse of the published central-bank reference rate.'
      : null;

  const { freshness, staleWarning } = assessDailyFxFreshness(
    params.date,
    Date.parse(params.retrievedAt),
    params.forcedStale,
  );

  const attribution = buildAttribution(params.providerId, modificationNotice);
  const envelope: MarketObservationEnvelope = Object.freeze({
    instrumentId: `fx:${params.base}/${params.quote}`,
    instrumentType: 'fx_pair',
    providerId: params.providerId,
    providerSymbol: `${params.base}/${params.quote}`,
    baseCurrency: params.base,
    quoteCurrency: params.quote,
    valueScaled: scaled.valueScaled,
    scale: scaled.scale,
    valueDecimal: scaled.decimal,
    unit: `${params.quote} per 1 ${params.base}`,
    observationTime: params.date,
    retrievedAt: params.retrievedAt,
    publishedAt: null,
    freshness,
    dataClassification: params.derivedCrossRate ? 'derived_cross_rate' : 'reference_rate',
    marketStatus: 'daily_fixing',
    attribution,
    licenceStatus: attribution.licenceStatus,
    sourceReference: params.sourceReference,
    staleWarning,
  });

  return Object.freeze({
    envelope,
    base: params.base,
    quote: params.quote,
    rateDecimal: scaled.decimal,
    inverseRateDecimal: inverse.decimal,
    rateDate: params.date,
    derivedCrossRate: params.derivedCrossRate,
    derivedViaCurrency: params.derivedViaCurrency,
    derivedInverted: params.derivedInverted,
    cacheHit: params.cacheHit,
  });
}

export class FrankfurterFxProvider {
  private readonly baseUrl: string;
  private readonly cache: MarketDataCache;
  private readonly fetcher: typeof fetch;
  private readonly enableCbuaeFallback: boolean;
  private readonly timeoutMs: number;

  constructor(options: FrankfurterProviderOptions = {}) {
    this.baseUrl = (
      options.baseUrl ??
      process.env.MARKET_FX_FRANKFURTER_BASE_URL ??
      DEFAULT_BASE_URL
    ).replace(/\/+$/, '');
    this.cache = options.cache ?? sharedMarketCache;
    this.fetcher = options.fetcher ?? fetch;
    this.enableCbuaeFallback =
      options.enableCbuaeFallback ?? process.env.MARKET_FX_ENABLE_CBUAE_FALLBACK !== 'false';
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  private async fetchSingleRate(
    base: string,
    quote: string,
    date: string | null,
    providerSlug: 'ecb' | 'cbuae',
  ): Promise<{ readonly date: string; readonly rate: number; readonly retrievedAt: string; readonly sourceUrl: string } | null> {
    const url = new URL(`${this.baseUrl}/rate/${base}/${quote}`);
    url.searchParams.set('providers', providerSlug);
    if (date) url.searchParams.set('date', date);

    const { status, body } = await fetchJsonWithRetry(url.toString(), this.fetcher, this.timeoutMs);
    if (status === 404) return null;

    const valid = validateFrankfurterRateObject(body);
    if (!valid || valid.base !== base || valid.quote !== quote) {
      throw new MarketDataError(
        {
          code: 'INVALID_PROVIDER_RESPONSE',
          message: 'FX provider returned malformed rate JSON.',
          providerId: providerSlug === 'ecb' ? 'frankfurter-ecb' : 'frankfurter-cbuae',
        },
        502,
      );
    }

    return {
      date: valid.date,
      rate: valid.rate,
      retrievedAt: new Date().toISOString(),
      sourceUrl: url.toString(),
    };
  }

  async getRate(
    baseInput: string,
    quoteInput: string,
    dateInput?: string | null,
  ): Promise<FxRateObservation> {
    const base = validateIsoFiatCode(baseInput);
    const quote = validateIsoFiatCode(quoteInput);
    if (!base || !quote) {
      throw new MarketDataError(
        {
          code: 'UNSUPPORTED_CURRENCY',
          message: 'Both base and quote must be active ISO 4217 fiat currency codes.',
        },
        400,
      );
    }

    let date: string | null = null;
    if (dateInput !== undefined && dateInput !== null && dateInput !== '') {
      date = validateIsoDate(dateInput);
      if (!date) {
        throw new MarketDataError(
          { code: 'INVALID_PARAMETER', message: 'Date must be a valid YYYY-MM-DD calendar date.' },
          400,
        );
      }
    }

    if (base === quote) {
      const today = date ?? new Date().toISOString().slice(0, 10);
      return buildFxObservation({
        base,
        quote,
        rateNumberOrString: '1',
        date: today,
        providerId: 'frankfurter-ecb',
        retrievedAt: new Date().toISOString(),
        derivedCrossRate: false,
        derivedViaCurrency: null,
        derivedInverted: false,
        forcedStale: false,
        cacheHit: true,
        sourceReference: 'identity:same-currency',
      });
    }

    const cacheKey = `fx:rate:${base}:${quote}:${date ?? 'latest'}`;
    const ttlMs = date ? HISTORY_TTL_MS : LATEST_TTL_MS;
    const maxStaleMs = date ? HISTORY_MAX_STALE_MS : LATEST_MAX_STALE_MS;

    const cached = await this.cache.getOrFetch(
      { providerId: 'frankfurter-ecb', key: cacheKey, ttlMs, maxStaleMs },
      async () => {
        // 1. Prefer official ECB feed (free commercial reuse with attribution)
        const ecbResult = await this.fetchSingleRate(base, quote, date, 'ecb');
        if (ecbResult) {
          return {
            providerId: 'frankfurter-ecb' as const,
            ...ecbResult,
            derivedCrossRate: base !== 'EUR' && quote !== 'EUR',
            derivedViaCurrency: base !== 'EUR' && quote !== 'EUR' ? 'EUR' : null,
            derivedInverted: quote === 'EUR' && base !== 'EUR',
          };
        }

        // 2. Fallback to CBUAE only when enabled and pair isn't in ECB (e.g. AED pairs)
        if (this.enableCbuaeFallback && (base === 'AED' || quote === 'AED')) {
          const cbuaeResult = await this.fetchSingleRate(base, quote, date, 'cbuae');
          if (cbuaeResult) {
            return {
              providerId: 'frankfurter-cbuae' as const,
              ...cbuaeResult,
              derivedCrossRate: base !== 'AED' && quote !== 'AED',
              derivedViaCurrency: base !== 'AED' && quote !== 'AED' ? 'AED' : null,
              derivedInverted: quote === 'AED' && base !== 'AED',
            };
          }
        }

        throw new MarketDataError(
          {
            code: date ? 'DATE_UNAVAILABLE' : 'PAIR_UNAVAILABLE',
            message: `No licensed reference rate available for ${base}/${quote}${date ? ` on ${date}` : ''}.`,
            providerId: 'frankfurter-ecb',
          },
          404,
        );
      },
    );

    return buildFxObservation({
      base,
      quote,
      rateNumberOrString: cached.value.rate,
      date: cached.value.date,
      providerId: cached.value.providerId,
      retrievedAt: cached.value.retrievedAt,
      derivedCrossRate: cached.value.derivedCrossRate,
      derivedViaCurrency: cached.value.derivedViaCurrency,
      derivedInverted: cached.value.derivedInverted,
      forcedStale: cached.stale,
      cacheHit: cached.cacheHit,
      sourceReference: cached.value.sourceUrl,
    });
  }

  async getLatestTable(
    baseInput: string,
    quotesInput: readonly string[],
  ): Promise<readonly FxRateObservation[]> {
    const base = validateIsoFiatCode(baseInput);
    if (!base) {
      throw new MarketDataError(
        { code: 'UNSUPPORTED_CURRENCY', message: 'Invalid base ISO 4217 fiat currency code.' },
        400,
      );
    }

    const cleanQuotes = [...new Set(quotesInput.map((q) => validateIsoFiatCode(q)).filter((q): q is string => q !== null && q !== base))].slice(0, 40);
    if (cleanQuotes.length === 0) {
      throw new MarketDataError(
        { code: 'INVALID_PARAMETER', message: 'At least one valid target currency code is required.' },
        400,
      );
    }

    // Batch fetch ECB quotes against base in a single upstream call
    const cacheKey = `fx:table:ecb:${base}:${[...cleanQuotes].sort().join(',')}`;
    const ecbBatch = await this.cache.getOrFetch(
      {
        providerId: 'frankfurter-ecb',
        key: cacheKey,
        ttlMs: LATEST_TTL_MS,
        maxStaleMs: LATEST_MAX_STALE_MS,
      },
      async () => {
        const url = new URL(`${this.baseUrl}/rates`);
        url.searchParams.set('base', base);
        url.searchParams.set('quotes', cleanQuotes.join(','));
        url.searchParams.set('providers', 'ecb');

        const { status, body } = await fetchJsonWithRetry(url.toString(), this.fetcher, this.timeoutMs);
        if (status === 404 || !body) {
          return { rows: [], retrievedAt: new Date().toISOString(), sourceUrl: url.toString() };
        }
        const rows = validateFrankfurterRateArray(body);
        if (!rows) {
          throw new MarketDataError(
            {
              code: 'INVALID_PROVIDER_RESPONSE',
              message: 'FX provider returned malformed rates list.',
              providerId: 'frankfurter-ecb',
            },
            502,
          );
        }
        return { rows, retrievedAt: new Date().toISOString(), sourceUrl: url.toString() };
      },
    );

    const observations: FxRateObservation[] = [];
    const foundQuotes = new Set<string>();

    for (const row of ecbBatch.value.rows) {
      foundQuotes.add(row.quote);
      observations.push(
        buildFxObservation({
          base: row.base,
          quote: row.quote,
          rateNumberOrString: row.rate,
          date: row.date,
          providerId: 'frankfurter-ecb',
          retrievedAt: ecbBatch.value.retrievedAt,
          derivedCrossRate: row.base !== 'EUR' && row.quote !== 'EUR',
          derivedViaCurrency: row.base !== 'EUR' && row.quote !== 'EUR' ? 'EUR' : null,
          derivedInverted: row.quote === 'EUR' && row.base !== 'EUR',
          forcedStale: ecbBatch.stale,
          cacheHit: ecbBatch.cacheHit,
          sourceReference: ecbBatch.value.sourceUrl,
        }),
      );
    }

    // If AED was requested and not in ECB, resolve via CBUAE fallback
    if (this.enableCbuaeFallback && cleanQuotes.includes('AED') && !foundQuotes.has('AED')) {
      try {
        observations.push(await this.getRate(base, 'AED'));
      } catch {
        // Honest omission rather than fabricated rate
      }
    }

    return observations;
  }

  async getHistory(
    baseInput: string,
    quoteInput: string,
    fromInput: string,
    toInput: string,
  ): Promise<FxHistoryResponse> {
    const base = validateIsoFiatCode(baseInput);
    const quote = validateIsoFiatCode(quoteInput);
    if (!base || !quote) {
      throw new MarketDataError(
        { code: 'UNSUPPORTED_CURRENCY', message: 'Invalid ISO 4217 fiat currency code.' },
        400,
      );
    }
    const range = validateDateRange(fromInput, toInput, 366);
    if (!range) {
      throw new MarketDataError(
        {
          code: 'INVALID_PARAMETER',
          message: 'Provide a valid YYYY-MM-DD date range (from <= to, max 366 days).',
        },
        400,
      );
    }

    const useCbuae = this.enableCbuaeFallback && (base === 'AED' || quote === 'AED');
    const providerSlug: 'ecb' | 'cbuae' = useCbuae ? 'cbuae' : 'ecb';
    const providerId = useCbuae ? 'frankfurter-cbuae' : 'frankfurter-ecb';
    const pivot = useCbuae ? 'AED' : 'EUR';

    const cacheKey = `fx:history:${providerSlug}:${base}:${quote}:${range.from}:${range.to}`;
    const result = await this.cache.getOrFetch(
      {
        providerId,
        key: cacheKey,
        ttlMs: HISTORY_TTL_MS,
        maxStaleMs: HISTORY_MAX_STALE_MS,
      },
      async () => {
        const url = new URL(`${this.baseUrl}/rates`);
        url.searchParams.set('from', range.from);
        url.searchParams.set('to', range.to);
        url.searchParams.set('base', base);
        url.searchParams.set('quotes', quote);
        url.searchParams.set('providers', providerSlug);

        const { status, body } = await fetchJsonWithRetry(url.toString(), this.fetcher, this.timeoutMs);
        if (status === 404 || !body) {
          throw new MarketDataError(
            {
              code: 'DATE_UNAVAILABLE',
              message: `No historical reference rates found for ${base}/${quote} between ${range.from} and ${range.to}.`,
              providerId,
            },
            404,
          );
        }
        const rows = validateFrankfurterRateArray(body);
        if (!rows) {
          throw new MarketDataError(
            {
              code: 'INVALID_PROVIDER_RESPONSE',
              message: 'FX provider returned malformed historical rate series.',
              providerId,
            },
            502,
          );
        }

        const points: FxHistoricalPoint[] = rows
          .filter((r) => r.base === base && r.quote === quote)
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((row) => {
            const scaled = parseDecimalToScaled(row.rate, RATE_SCALE);
            if (!scaled) {
              throw new MarketDataError(
                { code: 'INVALID_PROVIDER_RESPONSE', message: 'Invalid rate value in history.', providerId },
                502,
              );
            }
            return Object.freeze({
              date: row.date,
              rateDecimal: scaled.decimal,
              valueScaled: scaled.valueScaled,
              scale: scaled.scale,
            });
          });

        return { points, retrievedAt: new Date().toISOString() };
      },
    );

    const points = result.value.points;
    let summary: FxHistoryResponse['summary'] = null;
    if (points.length > 0) {
      let high = points[0].rateDecimal;
      let low = points[0].rateDecimal;
      for (const p of points) {
        if (compareScaledDecimals(p.rateDecimal, high) > 0) high = p.rateDecimal;
        if (compareScaledDecimals(p.rateDecimal, low) < 0) low = p.rateDecimal;
      }
      const changePercent =
        computePercentChange(points[0].rateDecimal, points[points.length - 1].rateDecimal) ?? '0';
      summary = Object.freeze({
        firstDate: points[0].date,
        lastDate: points[points.length - 1].date,
        startRate: points[0].rateDecimal,
        endRate: points[points.length - 1].rateDecimal,
        highRate: high,
        lowRate: low,
        changePercent,
        pointCount: points.length,
      });
    }

    const derivedCrossRate = base !== pivot && quote !== pivot;
    const modificationNotice = derivedCrossRate
      ? `Historical cross-rates derived via ${pivot} from ${providerSlug.toUpperCase()} daily reference rates.`
      : null;

    return Object.freeze({
      base,
      quote,
      from: range.from,
      to: range.to,
      providerId,
      dataClassification: derivedCrossRate ? 'derived_cross_rate' : 'reference_rate',
      freshness: result.stale ? 'stale' : 'fresh',
      attribution: buildAttribution(providerId, modificationNotice),
      derivedCrossRate,
      derivedViaCurrency: derivedCrossRate ? pivot : null,
      retrievedAt: result.value.retrievedAt,
      points: Object.freeze(points),
      summary,
      cacheHit: result.cacheHit,
    });
  }
}
