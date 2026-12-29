import { buildIntelligenceAttribution } from '../../attribution/providerRegister.js';
import type {
  EconomicIndicatorHistoricalPoint,
  EconomicIndicatorRecord,
} from '../../contracts/types.js';
import {
  IntelligenceError,
  assertAllowedOutboundUrl,
} from '../../security/authAndLimits.js';
import {
  formatFixedDecimal,
  normalizeCountryFilter,
} from '../../validation/xmlAndDataValidation.js';

/**
 * Normalizes IMF DataMapper JSON while strictly separating actual historical years
 * from forecast projection years (never silently turning forecasts into actuals).
 */
export function normalizeImfDataMapperSeries(
  rawJson: unknown,
  indicatorCode: string,
  indicatorName: string,
  unit: string,
  country: { readonly alpha2: string; readonly alpha3: string; readonly name: string },
  currentCalendarYear: number,
  retrievedAt: string,
): EconomicIndicatorRecord | null {
  if (!rawJson || typeof rawJson !== 'object') return null;
  const values = (rawJson as { readonly values?: unknown }).values;
  if (!values || typeof values !== 'object') return null;
  const indicatorBlock = (values as Record<string, unknown>)[indicatorCode];
  if (!indicatorBlock || typeof indicatorBlock !== 'object') return null;
  const countrySeries = (indicatorBlock as Record<string, unknown>)[country.alpha3];
  if (!countrySeries || typeof countrySeries !== 'object') return null;

  const history: EconomicIndicatorHistoricalPoint[] = [];
  for (const [year, val] of Object.entries(countrySeries as Record<string, unknown>)) {
    if (!/^\d{4}$/.test(year)) continue;
    const formatted = formatFixedDecimal(val, 2);
    if (formatted === null) continue;
    const yNum = Number(year);
    const isForecast = yNum >= currentCalendarYear;
    history.push({
      period: year,
      publicationDate: null,
      valueDecimal: formatted,
      isForecast,
      revisionStatus: isForecast ? 'forecast' : 'final',
    });
  }

  if (history.length === 0) return null;
  history.sort((a, b) => a.period.localeCompare(b.period));

  const actuals = history.filter((h) => !h.isForecast);
  const forecasts = history.filter((h) => h.isForecast);
  const latestActual = actuals[actuals.length - 1] ?? null;
  const prevActual = actuals.length >= 2 ? actuals[actuals.length - 2] : null;
  const nextForecast = forecasts[0] ?? null;

  return Object.freeze({
    id: `imf-${country.alpha3.toLowerCase()}-${indicatorCode.toLowerCase()}`,
    indicatorCode: `IMF_${indicatorCode}`,
    indicatorName: `${indicatorName} (IMF WEO)`,
    countryCode: country.alpha2,
    countryName: country.name,
    region: country.alpha2 === 'IN' ? 'South Asia' : 'Global',
    unit,
    currency: null,
    frequency: 'annual',
    observationPeriod: (nextForecast ?? latestActual)!.period,
    publicationDate: null,
    actualValueDecimal: latestActual ? latestActual.valueDecimal : null,
    previousValueDecimal: prevActual ? prevActual.valueDecimal : null,
    revisedPreviousValueDecimal: null,
    forecastValueDecimal: nextForecast ? nextForecast.valueDecimal : null,
    isForecastSeries: Boolean(nextForecast),
    revisionStatus: nextForecast && !latestActual ? 'forecast' : latestActual ? 'final' : 'forecast',
    verificationStatus: nextForecast ? 'forecast_or_projection' : 'officially_confirmed',
    freshness: 'latest_official',
    sourceName: 'International Monetary Fund (WEO DataMapper)',
    sourceUrl: `https://www.imf.org/external/datamapper/${encodeURIComponent(indicatorCode)}`,
    methodologyNotes:
      'IMF World Economic Outlook series; forecast years explicitly flagged and never mixed with historical actuals.',
    attribution: buildIntelligenceAttribution(
      'imf-datamapper-v1',
      `https://www.imf.org/external/datamapper/${encodeURIComponent(indicatorCode)}`,
    ),
    retrievedAt,
    history,
  });
}

/**
 * IMF DataMapper Commercial Adapter — BLOCKED BY EXTERNAL DEPENDENCY unless
 * explicit commercial permission from copyright@imf.org is configured.
 */
export class ImfDataMapperAdapter {
  private readonly commercialPermissionConfirmed: boolean;
  private readonly fetcher: typeof fetch;

  constructor(options?: { readonly commercialPermissionConfirmed?: boolean; readonly fetcher?: typeof fetch }) {
    this.commercialPermissionConfirmed =
      options?.commercialPermissionConfirmed ??
      process.env.IMF_COMMERCIAL_PERMISSION_CONFIRMED === 'true';
    this.fetcher = options?.fetcher ?? fetch;
  }

  isConfigured(): boolean {
    return this.commercialPermissionConfirmed;
  }

  async getWeoGrowthForecast(countryCode: string): Promise<EconomicIndicatorRecord> {
    if (!this.isConfigured()) {
      throw new IntelligenceError(
        {
          code: 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
          providerId: 'imf-datamapper-v1',
          message:
            'IMF DataMapper commercial reuse requires explicit clearance from copyright@imf.org.',
          requiredAction:
            'Obtain commercial permission from copyright@imf.org and set IMF_COMMERCIAL_PERMISSION_CONFIRMED=true.',
        },
        503,
      );
    }

    const country = normalizeCountryFilter(countryCode);
    if (!country) {
      throw new IntelligenceError({ code: 'UNSUPPORTED_COUNTRY', message: 'Invalid country code.' }, 400);
    }

    const url = `https://www.imf.org/external/datamapper/api/v1/NGDP_RPCH/${encodeURIComponent(country.alpha3)}`;
    assertAllowedOutboundUrl(url);
    const res = await this.fetcher(url, { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) {
      throw new IntelligenceError({ code: 'PROVIDER_OUTAGE', message: `IMF API HTTP ${res.status}`, providerId: 'imf-datamapper-v1' }, 503);
    }
    const json = (await res.json()) as unknown;
    const normalized = normalizeImfDataMapperSeries(
      json,
      'NGDP_RPCH',
      'Real GDP Growth',
      '% annual',
      country,
      new Date().getUTCFullYear(),
      new Date().toISOString(),
    );
    if (!normalized) {
      throw new IntelligenceError({ code: 'INVALID_PROVIDER_RESPONSE', message: 'Empty IMF series.', providerId: 'imf-datamapper-v1' }, 502);
    }
    return normalized;
  }
}

/**
 * St. Louis Fed FRED API Adapter — REQUIRES_CREDENTIALS (free app-specific API key + terms).
 */
export class FredIndicatorsAdapter {
  private readonly apiKey: string;
  private readonly termsAccepted: boolean;
  private readonly fetcher: typeof fetch;

  constructor(options?: { readonly apiKey?: string; readonly termsAccepted?: boolean; readonly fetcher?: typeof fetch }) {
    this.apiKey = (options?.apiKey ?? process.env.FRED_API_KEY ?? '').trim();
    this.termsAccepted = options?.termsAccepted ?? process.env.FRED_TERMS_ACCEPTED === 'true';
    this.fetcher = options?.fetcher ?? fetch;
  }

  isConfigured(): boolean {
    return this.apiKey.length >= 16 && this.termsAccepted;
  }

  async getSeriesLatest(seriesId: string): Promise<EconomicIndicatorRecord> {
    if (!this.isConfigured()) {
      throw new IntelligenceError(
        {
          code: 'REQUIRES_CREDENTIALS',
          providerId: 'stlouisfed-fred-api',
          message: 'FRED API requires a registered server API key and acceptance of FRED Terms of Use.',
          requiredAction: 'Set FRED_API_KEY and FRED_TERMS_ACCEPTED=true in the server environment.',
        },
        503,
      );
    }
    if (!/^[A-Z0-9_]{2,24}$/.test(seriesId)) {
      throw new IntelligenceError({ code: 'INVALID_PARAMETER', message: 'Invalid FRED series ID.' }, 400);
    }
    const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${encodeURIComponent(seriesId)}&api_key=${encodeURIComponent(this.apiKey)}&file_type=json&sort_order=desc&limit=5`;
    assertAllowedOutboundUrl(url);
    const res = await this.fetcher(url, { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) {
      throw new IntelligenceError({ code: 'PROVIDER_OUTAGE', message: `FRED HTTP ${res.status}`, providerId: 'stlouisfed-fred-api' }, 503);
    }
    const body = (await res.json()) as { readonly observations?: readonly { readonly date?: unknown; readonly value?: unknown }[] };
    const obs = (body.observations ?? []).filter((o) => formatFixedDecimal(o.value, 4) !== null);
    if (obs.length === 0) {
      throw new IntelligenceError({ code: 'INVALID_PROVIDER_RESPONSE', message: 'No numeric FRED observations.' }, 502);
    }
    const latest = obs[0];
    return Object.freeze({
      id: `fred-${seriesId.toLowerCase()}`,
      indicatorCode: `FRED_${seriesId}`,
      indicatorName: `FRED Series ${seriesId}`,
      countryCode: 'US',
      countryName: 'United States',
      region: 'North America',
      unit: 'Series Native Unit',
      currency: 'USD',
      frequency: 'monthly',
      observationPeriod: String(latest.date),
      publicationDate: String(latest.date),
      actualValueDecimal: formatFixedDecimal(latest.value, 4),
      previousValueDecimal: obs[1] ? formatFixedDecimal(obs[1].value, 4) : null,
      revisedPreviousValueDecimal: null,
      forecastValueDecimal: null,
      isForecastSeries: false,
      revisionStatus: 'final',
      verificationStatus: 'officially_confirmed',
      freshness: 'latest_official',
      sourceName: 'FRED, Federal Reserve Bank of St. Louis',
      sourceUrl: `https://fred.stlouisfed.org/series/${encodeURIComponent(seriesId)}`,
      methodologyNotes: 'Official Federal Reserve Bank of St. Louis FRED API observation.',
      attribution: buildIntelligenceAttribution(
        'stlouisfed-fred-api',
        `https://fred.stlouisfed.org/series/${encodeURIComponent(seriesId)}`,
      ),
      retrievedAt: new Date().toISOString(),
      history: obs.map((o) => ({
        period: String(o.date),
        publicationDate: String(o.date),
        valueDecimal: formatFixedDecimal(o.value, 4) ?? '0',
        isForecast: false,
        revisionStatus: 'final' as const,
      })).reverse(),
    });
  }
}
