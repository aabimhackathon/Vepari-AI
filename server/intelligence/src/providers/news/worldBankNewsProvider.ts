import crypto from 'node:crypto';
import { buildIntelligenceAttribution } from '../../attribution/providerRegister.js';
import { IntelligenceCache } from '../../caching/intelligenceCache.js';
import type { IntelligenceRecord } from '../../contracts/types.js';
import {
  buildCautiousBusinessImpact,
  classifyContentType,
  classifyHeadlineTopic,
  computeEventGroupId,
  inferCountryCodesFromText,
  resolveCountryDisplayNames,
} from '../../normalization/dedupeAndClassifier.js';
import {
  IntelligenceError,
  assertAllowedOutboundUrl,
  sanitizeErrorMessage,
  sanitizeExternalReferenceUrl,
} from '../../security/authAndLimits.js';
import {
  normalizeCanonicalUrl,
  parseFeedTimestampToIso,
  stripHtmlAndControlChars,
} from '../../validation/xmlAndDataValidation.js';

interface WorldBankDocRaw {
  readonly id?: unknown;
  readonly url?: unknown;
  readonly title?: unknown;
  readonly descr?: unknown;
  readonly lang?: unknown;
  readonly lnchdt?: unknown;
  readonly country?: unknown;
  readonly countcode?: unknown;
  readonly regionname?: unknown;
  readonly conttype?: unknown;
}

const WB_NEWS_TTL_MS = 60 * 60 * 1000; // 1 hour
const WB_NEWS_MAX_STALE_MS = 48 * 60 * 60 * 1000;

function extractWorldBankText(field: unknown): string {
  if (typeof field === 'string') return field;
  if (field && typeof field === 'object' && 'cdata!' in field) {
    const cdata = (field as { readonly 'cdata!'?: unknown })['cdata!'];
    if (typeof cdata === 'string') return cdata;
  }
  return '';
}

export function normalizeWorldBankNewsDoc(
  doc: WorldBankDocRaw,
  retrievedAt: string,
): IntelligenceRecord | null {
  if (!doc || typeof doc !== 'object') return null;
  const headline = stripHtmlAndControlChars(extractWorldBankText(doc.title), 260);
  const safeUrl = sanitizeExternalReferenceUrl(
    typeof doc.url === 'string' ? doc.url : null,
    { upgradeHttpForHosts: ['worldbank.org', 'www.worldbank.org'] },
  );
  if (!headline || !safeUrl) return null;

  const summary = stripHtmlAndControlChars(extractWorldBankText(doc.descr), 420) || null;
  const publishedAt = parseFeedTimestampToIso(typeof doc.lnchdt === 'string' ? doc.lnchdt : null);
  const rawCodes =
    typeof doc.countcode === 'string'
      ? doc.countcode
          .split(',')
          .map((c) => c.trim().toUpperCase())
          .filter((c) => /^[A-Z]{2}$/.test(c))
      : [];
  const countryCodes =
    rawCodes.length > 0
      ? rawCodes.slice(0, 6)
      : inferCountryCodesFromText(`${headline} ${summary ?? ''}`, ['WLD']);
  const countryNames = resolveCountryDisplayNames(countryCodes);
  const region =
    typeof doc.regionname === 'string' && doc.regionname.trim()
      ? doc.regionname.trim()
      : 'Global';

  const classification = classifyHeadlineTopic(headline, summary, 'global_developments', 'economic_outlook');
  const contentType = classifyContentType(
    typeof doc.conttype === 'string' ? doc.conttype : null,
    'institutional_report',
  );
  const canonicalUrl = normalizeCanonicalUrl(safeUrl);
  const digest = crypto.createHash('sha256').update(`wb-news:${canonicalUrl}`).digest('hex').slice(0, 14);

  return Object.freeze({
    id: `wbnews-${digest}`,
    headline,
    summary,
    sourceName: 'The World Bank',
    sourceUrl: safeUrl,
    officialSourceUrl: safeUrl,
    publishedAt,
    retrievedAt,
    updatedAt: null,
    countryCodes,
    countryNames,
    region,
    category: classification.category,
    subcategory: classification.subcategory,
    institution: 'The World Bank',
    language: 'en',
    contentType,
    reliabilityTier: 'multilateral_institution',
    verificationStatus: classification.verificationStatus,
    importance: classification.importance,
    relatedIndicators: [],
    relatedEntities: [],
    sectors: classification.sectors,
    effectiveDate: null,
    deadlineDate: null,
    recordNature: classification.recordNature,
    attribution: buildIntelligenceAttribution('worldbank-news-v2', safeUrl),
    canonicalUrl,
    duplicateGroupId: computeEventGroupId(headline, publishedAt),
    canonicalSourceId: null,
    freshness: 'latest_official',
    freshnessNote: 'Retrieved from World Bank News & Publications API v2 (CC BY 4.0).',
    businessRelevance: buildCautiousBusinessImpact({
      category: classification.category,
      subcategory: classification.subcategory,
      headline,
      institution: 'The World Bank',
      verificationStatus: classification.verificationStatus,
      officialUrl: safeUrl,
      countryNames,
    }),
  });
}

export class WorldBankNewsProvider {
  private readonly cache: IntelligenceCache;
  private readonly fetcher: typeof fetch;

  constructor(options?: { readonly cache?: IntelligenceCache; readonly fetcher?: typeof fetch }) {
    this.cache = options?.cache ?? new IntelligenceCache();
    this.fetcher = options?.fetcher ?? fetch;
  }

  async fetchNews(options?: { readonly countryNameExact?: string; readonly rows?: number }): Promise<{
    readonly records: readonly IntelligenceRecord[];
    readonly stale: boolean;
  }> {
    const rows = Math.min(20, Math.max(1, options?.rows ?? 12));
    const countryFilter = options?.countryNameExact ?? 'all';
    const cacheKey = `wb-news:${countryFilter}:${rows}`;

    const res = await this.cache.getOrFetch(
      {
        providerId: 'worldbank-news-v2',
        key: cacheKey,
        ttlMs: WB_NEWS_TTL_MS,
        maxStaleMs: WB_NEWS_MAX_STALE_MS,
      },
      async () => {
        const retrievedAt = new Date().toISOString();
        const url = new URL('https://search.worldbank.org/api/v2/news');
        url.searchParams.set('format', 'json');
        url.searchParams.set('rows', String(rows));
        url.searchParams.set('lang_exact', 'English');
        if (options?.countryNameExact) {
          url.searchParams.set('count_exact', options.countryNameExact);
        }
        assertAllowedOutboundUrl(url.toString());

        const httpRes = await this.fetcher(url.toString(), {
          headers: { Accept: 'application/json', 'User-Agent': 'VEPARI-AI-Intelligence/1.0' },
          signal: AbortSignal.timeout(9_000),
        });
        if (!httpRes.ok) {
          throw new IntelligenceError(
            {
              code: 'PROVIDER_OUTAGE',
              message: sanitizeErrorMessage(`World Bank News returned HTTP ${httpRes.status}`),
              providerId: 'worldbank-news-v2',
            },
            503,
          );
        }
        const json = (await httpRes.json()) as { readonly documents?: Record<string, WorldBankDocRaw> };
        const docs = Object.values(json.documents ?? {});
        return docs
          .map((d) => normalizeWorldBankNewsDoc(d, retrievedAt))
          .filter((r): r is IntelligenceRecord => r !== null);
      },
    );

    const records = res.stale
      ? res.value.map((r) => ({
          ...r,
          freshness: 'stale' as const,
          freshnessNote: `Serving cached World Bank record from ${res.cachedAt} due to upstream outage.`,
        }))
      : res.value;

    return { records, stale: res.stale };
  }
}
