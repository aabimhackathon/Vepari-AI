import crypto from 'node:crypto';
import { buildIntelligenceAttribution } from '../../attribution/providerRegister.js';
import type { IntelligenceRecord } from '../../contracts/types.js';
import {
  buildCautiousBusinessImpact,
  classifyHeadlineTopic,
  computeEventGroupId,
  inferCountryCodesFromText,
  resolveCountryDisplayNames,
} from '../../normalization/dedupeAndClassifier.js';
import {
  IntelligenceError,
  assertAllowedOutboundUrl,
  sanitizeExternalReferenceUrl,
} from '../../security/authAndLimits.js';
import {
  normalizeCanonicalUrl,
  parseFeedTimestampToIso,
  stripHtmlAndControlChars,
} from '../../validation/xmlAndDataValidation.js';

interface GNewsArticleRaw {
  readonly title?: unknown;
  readonly description?: unknown;
  readonly url?: unknown;
  readonly publishedAt?: unknown;
  readonly source?: { readonly name?: unknown; readonly url?: unknown };
}

/**
 * Normalize a commercial GNews headline/snippet without storing any full copyrighted body.
 */
export function normalizeGNewsArticle(
  raw: GNewsArticleRaw,
  retrievedAt: string,
): IntelligenceRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const headline = stripHtmlAndControlChars(typeof raw.title === 'string' ? raw.title : '', 240);
  const safeUrl = sanitizeExternalReferenceUrl(typeof raw.url === 'string' ? raw.url : null);
  if (!headline || !safeUrl) return null;

  const publisher = stripHtmlAndControlChars(
    typeof raw.source?.name === 'string' ? raw.source.name : 'Licensed News Publisher',
    120,
  );
  const summary = stripHtmlAndControlChars(typeof raw.description === 'string' ? raw.description : '', 320) || null;
  const publishedAt = parseFeedTimestampToIso(typeof raw.publishedAt === 'string' ? raw.publishedAt : null);
  const countryCodes = inferCountryCodesFromText(`${headline} ${summary ?? ''}`, ['IN', 'WLD']);
  const countryNames = resolveCountryDisplayNames(countryCodes);
  const classification = classifyHeadlineTopic(headline, summary, 'business_and_industry', 'sector_development');
  const canonicalUrl = normalizeCanonicalUrl(safeUrl);
  const digest = crypto.createHash('sha256').update(`gnews:${canonicalUrl}`).digest('hex').slice(0, 14);

  return Object.freeze({
    id: `gnews-${digest}`,
    headline,
    summary,
    sourceName: publisher,
    sourceUrl: safeUrl,
    officialSourceUrl: null,
    publishedAt,
    retrievedAt,
    updatedAt: null,
    countryCodes,
    countryNames,
    region: countryCodes.includes('IN') ? 'South Asia' : 'Global',
    category: classification.category,
    subcategory: classification.subcategory,
    institution: publisher,
    language: 'en',
    contentType: 'business_news',
    reliabilityTier: 'reputable_news_publisher',
    verificationStatus: classification.verificationStatus === 'officially_confirmed'
      ? 'reported_reputable'
      : classification.verificationStatus,
    importance: classification.importance,
    relatedIndicators: [],
    relatedEntities: [],
    sectors: classification.sectors,
    effectiveDate: null,
    deadlineDate: null,
    recordNature: 'reported_event',
    attribution: buildIntelligenceAttribution('gnews-commercial', safeUrl),
    canonicalUrl,
    duplicateGroupId: computeEventGroupId(headline, publishedAt),
    canonicalSourceId: null,
    freshness: 'live_recent',
    freshnessNote: 'Licensed commercial business news headline & link only (full text not stored).',
    businessRelevance: buildCautiousBusinessImpact({
      category: classification.category,
      subcategory: classification.subcategory,
      headline,
      institution: publisher,
      verificationStatus: 'reported_reputable',
      officialUrl: safeUrl,
      countryNames,
    }),
  });
}

/**
 * Commercial GNews Business News Adapter — REQUIRES_CREDENTIALS.
 * Strictly refuses free non-commercial keys unless GNEWS_COMMERCIAL_LICENSE_CONFIRMED=true.
 */
export class GNewsCommercialAdapter {
  private readonly apiKey: string;
  private readonly commercialConfirmed: boolean;
  private readonly fetcher: typeof fetch;

  constructor(options?: {
    readonly apiKey?: string;
    readonly commercialLicenseConfirmed?: boolean;
    readonly fetcher?: typeof fetch;
  }) {
    this.apiKey = (options?.apiKey ?? process.env.GNEWS_API_KEY ?? '').trim();
    this.commercialConfirmed =
      options?.commercialLicenseConfirmed ??
      process.env.GNEWS_COMMERCIAL_LICENSE_CONFIRMED === 'true';
    this.fetcher = options?.fetcher ?? fetch;
  }

  isConfigured(): boolean {
    return this.apiKey.length >= 16 && this.commercialConfirmed;
  }

  async searchBusinessNews(query: string = 'India economy OR MSME OR startup'): Promise<readonly IntelligenceRecord[]> {
    if (!this.isConfigured()) {
      throw new IntelligenceError(
        {
          code: 'REQUIRES_CREDENTIALS',
          providerId: 'gnews-commercial',
          message:
            'Commercial business press feeds require a paid GNews license; free tier is non-commercial & 12h delayed.',
          requiredAction:
            'Subscribe to a paid GNews commercial plan and configure GNEWS_API_KEY + GNEWS_COMMERCIAL_LICENSE_CONFIRMED=true.',
        },
        503,
      );
    }

    const url = new URL('https://gnews.io/api/v4/search');
    url.searchParams.set('q', query.slice(0, 80));
    url.searchParams.set('lang', 'en');
    url.searchParams.set('topic', 'business');
    url.searchParams.set('max', '10');
    url.searchParams.set('apikey', this.apiKey);
    assertAllowedOutboundUrl(url.toString());

    const res = await this.fetcher(url.toString(), { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) {
      throw new IntelligenceError({ code: 'PROVIDER_OUTAGE', message: `GNews HTTP ${res.status}`, providerId: 'gnews-commercial' }, 503);
    }
    const json = (await res.json()) as { readonly articles?: readonly GNewsArticleRaw[] };
    const retrievedAt = new Date().toISOString();
    return (json.articles ?? [])
      .map((a) => normalizeGNewsArticle(a, retrievedAt))
      .filter((r): r is IntelligenceRecord => r !== null);
  }
}
