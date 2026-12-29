import { buildIntelligenceAttribution } from '../../attribution/providerRegister.js';
import { IntelligenceCache } from '../../caching/intelligenceCache.js';
import type {
  EconomicIndicatorHistoricalPoint,
  EconomicIndicatorRecord,
} from '../../contracts/types.js';
import {
  IntelligenceError,
  assertAllowedOutboundUrl,
  sanitizeErrorMessage,
} from '../../security/authAndLimits.js';
import {
  formatFixedDecimal,
  normalizeCountryFilter,
} from '../../validation/xmlAndDataValidation.js';

export interface WorldBankIndicatorSpec {
  readonly code: string;
  readonly name: string;
  readonly unit: string;
  readonly currency: string | null;
  readonly methodologyNotes: string;
}

export const WORLD_BANK_INDICATOR_SPECS: readonly WorldBankIndicatorSpec[] = Object.freeze([
  {
    code: 'NY.GDP.MKTP.KD.ZG',
    name: 'Real GDP Growth (Annual %)',
    unit: '%',
    currency: null,
    methodologyNotes: 'Annual percentage growth rate of GDP at market prices based on constant local currency.',
  },
  {
    code: 'FP.CPI.TOTL.ZG',
    name: 'Consumer Price Inflation (Annual %)',
    unit: '%',
    currency: null,
    methodologyNotes: 'Annual percentage change in the cost to the average consumer of acquiring a basket of goods and services.',
  },
  {
    code: 'SL.UEM.TOTL.ZS',
    name: 'Unemployment (% of Total Labor Force)',
    unit: '%',
    currency: null,
    methodologyNotes: 'Share of the labor force that is without work but available for and seeking employment (modeled ILO estimate).',
  },
  {
    code: 'NE.EXP.GNFS.ZS',
    name: 'Exports of Goods & Services (% of GDP)',
    unit: '% of GDP',
    currency: null,
    methodologyNotes: 'Value of all goods and other market services provided to the rest of the world as a share of GDP.',
  },
  {
    code: 'NE.IMP.GNFS.ZS',
    name: 'Imports of Goods & Services (% of GDP)',
    unit: '% of GDP',
    currency: null,
    methodologyNotes: 'Value of all goods and other market services received from the rest of the world as a share of GDP.',
  },
  {
    code: 'FI.RES.TOTL.CD',
    name: 'Total Foreign-Exchange & Gold Reserves (USD)',
    unit: 'USD',
    currency: 'USD',
    methodologyNotes: 'Holdings of monetary gold, special drawing rights, IMF reserves, and FX under monetary authority control.',
  },
  {
    code: 'GC.DOD.TOTL.GD.ZS',
    name: 'Central Government Debt (% of GDP)',
    unit: '% of GDP',
    currency: null,
    methodologyNotes: 'Entire stock of direct government fixed-term contractual obligations to others outstanding at a date.',
  },
  {
    code: 'FR.INR.LEND',
    name: 'Lending Interest Rate (%)',
    unit: '%',
    currency: null,
    methodologyNotes: 'Bank rate that usually meets the short- and medium-term financing needs of the private sector.',
  },
]);

const INDICATOR_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const INDICATOR_MAX_STALE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface WorldBankRawRow {
  readonly indicator?: { readonly id?: unknown; readonly value?: unknown };
  readonly country?: { readonly id?: unknown; readonly value?: unknown };
  readonly countryiso3code?: unknown;
  readonly date?: unknown;
  readonly value?: unknown;
  readonly obs_status?: unknown;
}

export function normalizeWorldBankIndicatorResponse(
  rawJson: unknown,
  spec: WorldBankIndicatorSpec,
  country: { readonly alpha2: string; readonly alpha3: string; readonly name: string },
  retrievedAt: string,
  sourceUrl: string,
  isStale: boolean = false,
): EconomicIndicatorRecord | null {
  if (!Array.isArray(rawJson) || rawJson.length < 2) return null;
  const meta = rawJson[0] as { readonly lastupdated?: unknown } | null;
  const rows = rawJson[1];
  if (!Array.isArray(rows)) return null;

  const publicationDate =
    meta && typeof meta.lastupdated === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(meta.lastupdated)
      ? meta.lastupdated
      : null;

  const validPoints: EconomicIndicatorHistoricalPoint[] = [];
  for (const raw of rows as readonly WorldBankRawRow[]) {
    if (!raw || typeof raw !== 'object') continue;
    const period = typeof raw.date === 'string' ? raw.date.trim() : '';
    if (!/^\d{4}$/.test(period)) continue;
    const val = formatFixedDecimal(raw.value, 2);
    if (val === null) continue;
    validPoints.push({
      period,
      publicationDate,
      valueDecimal: val,
      isForecast: false,
      revisionStatus: raw.obs_status === 'R' ? 'revised' : 'final',
    });
  }

  if (validPoints.length === 0) return null;
  validPoints.sort((a, b) => b.period.localeCompare(a.period));
  const latest = validPoints[0];
  const previous = validPoints[1] ?? null;
  const region = country.alpha2 === 'IN' ? 'South Asia' : country.alpha2 === 'WLD' ? 'Global' : 'International';

  return Object.freeze({
    id: `wb-${country.alpha3.toLowerCase()}-${spec.code.toLowerCase()}`,
    indicatorCode: spec.code,
    indicatorName: spec.name,
    countryCode: country.alpha2,
    countryName: country.name,
    region,
    unit: spec.unit,
    currency: spec.currency,
    frequency: 'annual',
    observationPeriod: latest.period,
    publicationDate,
    actualValueDecimal: latest.valueDecimal,
    previousValueDecimal: previous ? previous.valueDecimal : null,
    revisedPreviousValueDecimal: null,
    forecastValueDecimal: null,
    isForecastSeries: false,
    revisionStatus: latest.revisionStatus,
    verificationStatus: 'officially_confirmed',
    freshness: isStale ? 'stale' : 'latest_official',
    sourceName: 'The World Bank Open Data (WDI)',
    sourceUrl,
    methodologyNotes: spec.methodologyNotes,
    attribution: buildIntelligenceAttribution(
      'worldbank-indicators-v2',
      `https://data.worldbank.org/indicator/${encodeURIComponent(spec.code)}?locations=${encodeURIComponent(country.alpha2)}`,
    ),
    retrievedAt,
    history: [...validPoints].reverse(),
  });
}

export class WorldBankIndicatorsProvider {
  private readonly cache: IntelligenceCache;
  private readonly fetcher: typeof fetch;

  constructor(options?: { readonly cache?: IntelligenceCache; readonly fetcher?: typeof fetch }) {
    this.cache = options?.cache ?? new IntelligenceCache();
    this.fetcher = options?.fetcher ?? fetch;
  }

  async getCountryIndicators(countryCodeInput: string = 'IN'): Promise<{
    readonly country: { readonly alpha2: string; readonly alpha3: string; readonly name: string };
    readonly indicators: readonly EconomicIndicatorRecord[];
    readonly cacheHit: boolean;
    readonly stale: boolean;
  }> {
    const country = normalizeCountryFilter(countryCodeInput);
    if (!country) {
      throw new IntelligenceError(
        { code: 'UNSUPPORTED_COUNTRY', message: `Unsupported country code: ${countryCodeInput}` },
        400,
      );
    }

    const cacheKey = `wb-ind:${country.alpha3}`;
    const result = await this.cache.getOrFetch(
      {
        providerId: 'worldbank-indicators-v2',
        key: cacheKey,
        ttlMs: INDICATOR_TTL_MS,
        maxStaleMs: INDICATOR_MAX_STALE_MS,
      },
      async () => {
        const retrievedAt = new Date().toISOString();
        const settled = await Promise.allSettled(
          WORLD_BANK_INDICATOR_SPECS.map(async (spec) => {
            const url = `https://api.worldbank.org/v2/country/${encodeURIComponent(country.alpha3)}/indicator/${encodeURIComponent(spec.code)}?format=json&mrv=8&per_page=10`;
            assertAllowedOutboundUrl(url);
            const res = await this.fetcher(url, {
              method: 'GET',
              headers: { Accept: 'application/json', 'User-Agent': 'VEPARI-AI-Intelligence/1.0' },
              signal: AbortSignal.timeout(9_000),
            });
            if (!res.ok) {
              throw new IntelligenceError(
                {
                  code: 'PROVIDER_OUTAGE',
                  message: sanitizeErrorMessage(`World Bank Indicators returned HTTP ${res.status}`),
                  providerId: 'worldbank-indicators-v2',
                },
                503,
              );
            }
            const json = (await res.json()) as unknown;
            const pageUrl = `https://data.worldbank.org/indicator/${encodeURIComponent(spec.code)}?locations=${encodeURIComponent(country.alpha2)}`;
            return normalizeWorldBankIndicatorResponse(json, spec, country, retrievedAt, pageUrl, false);
          }),
        );

        const records: EconomicIndicatorRecord[] = [];
        for (const item of settled) {
          if (item.status === 'fulfilled' && item.value) {
            records.push(item.value);
          }
        }
        if (records.length === 0) {
          throw new IntelligenceError(
            {
              code: 'PROVIDER_OUTAGE',
              message: `No World Bank indicator series were available for ${country.name}.`,
              providerId: 'worldbank-indicators-v2',
            },
            503,
          );
        }
        return records;
      },
    );

    const indicators = result.stale
      ? result.value.map((r) => ({ ...r, freshness: 'stale' as const }))
      : result.value;

    return {
      country,
      indicators,
      cacheHit: result.cacheHit,
      stale: result.stale,
    };
  }
}
