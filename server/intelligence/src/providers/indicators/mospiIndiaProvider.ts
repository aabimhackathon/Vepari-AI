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
  monthNameToNumber,
} from '../../validation/xmlAndDataValidation.js';

interface MospiCpiRow {
  readonly baseyear?: unknown;
  readonly year?: unknown;
  readonly month?: unknown;
  readonly state?: unknown;
  readonly sector?: unknown;
  readonly group?: unknown;
  readonly subgroup?: unknown;
  readonly index?: unknown;
  readonly inflation?: unknown;
  readonly status?: unknown;
}

interface MospiWpiRow {
  readonly base_year?: unknown;
  readonly year?: unknown;
  readonly month?: unknown;
  readonly majorgroup?: unknown;
  readonly group?: unknown;
  readonly subgroup?: unknown;
  readonly index_value?: unknown;
}

const MOSPI_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MOSPI_MAX_STALE_MS = 7 * 24 * 60 * 60 * 1000;

function formatPeriodLabel(year: unknown, month: unknown): { readonly label: string; readonly sortKey: string } | null {
  const y = typeof year === 'number' ? year : typeof year === 'string' && /^\d{4}$/.test(year.trim()) ? Number(year.trim()) : null;
  const mStr = typeof month === 'string' ? month.trim() : '';
  const mNum = mStr ? monthNameToNumber(mStr) : null;
  if (!y || !mNum) return null;
  return {
    label: `${y}-${String(mNum).padStart(2, '0')} (${mStr})`,
    sortKey: `${y}-${String(mNum).padStart(2, '0')}`,
  };
}

export function normalizeMospiCpiPayload(
  rawJson: unknown,
  retrievedAt: string,
): readonly EconomicIndicatorRecord[] {
  if (!rawJson || typeof rawJson !== 'object') return [];
  const data = (rawJson as { readonly data?: unknown }).data;
  if (!Array.isArray(data) || data.length === 0) return [];

  // Group into key baskets (Food Price Overall, Housing Overall, Fuel & Light Overall, Clothing & Footwear Overall)
  const wantedGroups = new Set([
    'Consumer Food Price-Overall',
    'Fuel and Light-Overall',
    'Housing-Overall',
    'Clothing and Footwear-Overall',
    'Miscellaneous-Overall',
  ]);

  const bySubgroup = new Map<string, { rows: MospiCpiRow[]; sortKey: string }[]>();
  for (const row of data as readonly MospiCpiRow[]) {
    if (!row || typeof row !== 'object') continue;
    const subgroup = typeof row.subgroup === 'string' ? row.subgroup.trim() : '';
    if (!wantedGroups.has(subgroup)) continue;
    const period = formatPeriodLabel(row.year, row.month);
    if (!period) continue;
    const list = bySubgroup.get(subgroup) ?? [];
    list.push({ rows: [row], sortKey: period.sortKey });
    bySubgroup.set(subgroup, list);
  }

  const indicators: EconomicIndicatorRecord[] = [];
  for (const [subgroup, entries] of bySubgroup.entries()) {
    entries.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    const latestRow = entries[0]?.rows[0];
    if (!latestRow) continue;
    const period = formatPeriodLabel(latestRow.year, latestRow.month);
    if (!period) continue;

    const inflationVal = formatFixedDecimal(latestRow.inflation, 2);
    const indexVal = formatFixedDecimal(latestRow.index, 2);
    const displayVal = inflationVal ?? indexVal;
    if (displayVal === null) continue;

    const isInflation = inflationVal !== null;
    const statusCode = typeof latestRow.status === 'string' ? latestRow.status.trim().toUpperCase() : '';
    const revisionStatus: EconomicIndicatorHistoricalPoint['revisionStatus'] =
      statusCode === 'P' ? 'provisional' : statusCode === 'F' ? 'final' : 'unknown';

    const history: EconomicIndicatorHistoricalPoint[] = entries
      .map((e): EconomicIndicatorHistoricalPoint | null => {
        const r = e.rows[0];
        const p = formatPeriodLabel(r.year, r.month);
        const v = formatFixedDecimal(isInflation ? r.inflation : r.index, 2);
        if (!p || v === null) return null;
        return {
          period: p.sortKey,
          publicationDate: null,
          valueDecimal: v,
          isForecast: false,
          revisionStatus,
        };
      })
      .filter((p): p is EconomicIndicatorHistoricalPoint => p !== null)
      .reverse();

    indicators.push(
      Object.freeze({
        id: `mospi-cpi-${subgroup.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        indicatorCode: `MOSPI_CPI_${subgroup.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`,
        indicatorName: `India CPI ${isInflation ? 'YoY Inflation' : 'Index'} — ${subgroup.replace('-Overall', '')}`,
        countryCode: 'IN',
        countryName: 'India',
        region: 'South Asia',
        unit: isInflation ? '% YoY' : `Index (Base ${String(latestRow.baseyear ?? '2012')})`,
        currency: null,
        frequency: 'monthly',
        observationPeriod: period.label,
        publicationDate: null,
        actualValueDecimal: displayVal,
        previousValueDecimal: history.length >= 2 ? history[history.length - 2].valueDecimal : null,
        revisedPreviousValueDecimal: null,
        forecastValueDecimal: null,
        isForecastSeries: false,
        revisionStatus,
        verificationStatus: 'officially_confirmed',
        freshness: 'latest_official',
        sourceName: 'MoSPI eSankhyiki (Government of India)',
        sourceUrl: 'https://api.mospi.gov.in/',
        methodologyNotes: `All-India Combined CPI (Base Year ${String(latestRow.baseyear ?? '2012')}, Index=${indexVal ?? 'N/A'}, MoSPI Status=${statusCode || 'Unspecified'}).`,
        attribution: buildIntelligenceAttribution('mospi-esankhyiki-api', 'https://api.mospi.gov.in/'),
        retrievedAt,
        history,
      }),
    );
  }

  return indicators;
}

export function normalizeMospiWpiPayload(
  rawJson: unknown,
  retrievedAt: string,
): EconomicIndicatorRecord | null {
  if (!rawJson || typeof rawJson !== 'object') return null;
  const data = (rawJson as { readonly data?: unknown }).data;
  if (!Array.isArray(data) || data.length === 0) return null;

  const overallRows = (data as readonly MospiWpiRow[])
    .filter((r) => r && typeof r === 'object' && r.majorgroup === 'Wholesale price index' && r.group === null)
    .map((r) => ({ row: r, period: formatPeriodLabel(r.year, r.month) }))
    .filter((item): item is { row: MospiWpiRow; period: { label: string; sortKey: string } } => item.period !== null);

  if (overallRows.length === 0) return null;
  overallRows.sort((a, b) => b.period.sortKey.localeCompare(a.period.sortKey));
  const latest = overallRows[0];
  const val = formatFixedDecimal(latest.row.index_value, 2);
  if (val === null) return null;

  return Object.freeze({
    id: 'mospi-wpi-all-commodities',
    indicatorCode: 'MOSPI_WPI_OVERALL',
    indicatorName: 'India Wholesale Price Index (All Commodities)',
    countryCode: 'IN',
    countryName: 'India',
    region: 'South Asia',
    unit: `Index (Base ${String(latest.row.base_year ?? '2011-12')})`,
    currency: null,
    frequency: 'monthly',
    observationPeriod: latest.period.label,
    publicationDate: null,
    actualValueDecimal: val,
    previousValueDecimal: overallRows[1] ? formatFixedDecimal(overallRows[1].row.index_value, 2) : null,
    revisedPreviousValueDecimal: null,
    forecastValueDecimal: null,
    isForecastSeries: false,
    revisionStatus: 'provisional',
    verificationStatus: 'officially_confirmed',
    freshness: 'latest_official',
    sourceName: 'MoSPI / Office of Economic Adviser (GoI)',
    sourceUrl: 'https://api.mospi.gov.in/',
    methodologyNotes: `Wholesale Price Index (Base ${String(latest.row.base_year ?? '2011-12')}) retrieved from MoSPI eSankhyiki API under GODL-India.`,
    attribution: buildIntelligenceAttribution('mospi-esankhyiki-api', 'https://api.mospi.gov.in/'),
    retrievedAt,
    history: [...overallRows]
      .reverse()
      .map((item) => ({
        period: item.period.sortKey,
        publicationDate: null,
        valueDecimal: formatFixedDecimal(item.row.index_value, 2) ?? '0',
        isForecast: false,
        revisionStatus: 'provisional' as const,
      })),
  });
}

export class MospiIndiaProvider {
  private readonly cache: IntelligenceCache;
  private readonly fetcher: typeof fetch;
  private readonly apiToken: string | undefined;

  constructor(options?: {
    readonly cache?: IntelligenceCache;
    readonly fetcher?: typeof fetch;
    readonly apiToken?: string;
  }) {
    this.cache = options?.cache ?? new IntelligenceCache();
    this.fetcher = options?.fetcher ?? fetch;
    this.apiToken = options?.apiToken ?? process.env.MOSPI_API_TOKEN;
  }

  async getIndiaPriceIndices(): Promise<{
    readonly indicators: readonly EconomicIndicatorRecord[];
    readonly cacheHit: boolean;
    readonly stale: boolean;
  }> {
    const result = await this.cache.getOrFetch(
      {
        providerId: 'mospi-esankhyiki-api',
        key: 'mospi:india-prices:latest',
        ttlMs: MOSPI_TTL_MS,
        maxStaleMs: MOSPI_MAX_STALE_MS,
      },
      async () => {
        const retrievedAt = new Date().toISOString();
        const headers: Record<string, string> = {
          Accept: 'application/json',
          'User-Agent': 'VEPARI-AI-Intelligence/1.0',
        };
        if (this.apiToken) headers.Authorization = `Bearer ${this.apiToken}`;

        const cpiUrl = 'https://api.mospi.gov.in/api/cpi/getCPIIndex?year=2025&state_code=99&sector_code=3&limit=10';
        const wpiUrl = 'https://api.mospi.gov.in/api/wpi/getWpiRecords?year=2026&majorgroup_code=1000000000&limit=5';
        assertAllowedOutboundUrl(cpiUrl);
        assertAllowedOutboundUrl(wpiUrl);

        const [cpiRes, wpiRes] = await Promise.allSettled([
          this.fetcher(cpiUrl, { headers, signal: AbortSignal.timeout(9_000) }),
          this.fetcher(wpiUrl, { headers, signal: AbortSignal.timeout(9_000) }),
        ]);

        const out: EconomicIndicatorRecord[] = [];
        if (cpiRes.status === 'fulfilled' && cpiRes.value.ok) {
          const json = (await cpiRes.value.json()) as unknown;
          out.push(...normalizeMospiCpiPayload(json, retrievedAt));
        }
        if (wpiRes.status === 'fulfilled' && wpiRes.value.ok) {
          const json = (await wpiRes.value.json()) as unknown;
          const wpi = normalizeMospiWpiPayload(json, retrievedAt);
          if (wpi) out.push(wpi);
        }

        if (out.length === 0) {
          throw new IntelligenceError(
            {
              code: 'PROVIDER_OUTAGE',
              message: sanitizeErrorMessage('MoSPI CPI/WPI endpoints returned no parseable observations.'),
              providerId: 'mospi-esankhyiki-api',
            },
            503,
          );
        }
        return out;
      },
    );

    const indicators = result.stale
      ? result.value.map((r) => ({ ...r, freshness: 'stale' as const }))
      : result.value;

    return { indicators, cacheHit: result.cacheHit, stale: result.stale };
  }
}
