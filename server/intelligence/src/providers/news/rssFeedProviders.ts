import crypto from 'node:crypto';
import { buildIntelligenceAttribution } from '../../attribution/providerRegister.js';
import { IntelligenceCache } from '../../caching/intelligenceCache.js';
import type {
  FreshnessClassification,
  IntelligenceCategory,
  IntelligenceContentType,
  IntelligenceRecord,
  IntelligenceSubcategory,
  SourceReliabilityTier,
} from '../../contracts/types.js';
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
  sanitizeErrorMessage,
} from '../../security/authAndLimits.js';
import {
  normalizeCanonicalUrl,
  parseSafeRssOrAtomXml,
  type ParsedFeedItem,
} from '../../validation/xmlAndDataValidation.js';

export interface RssFeedConfig {
  readonly providerId: string;
  readonly sourceName: string;
  readonly institution: string;
  readonly feedUrl: string;
  readonly defaultCountryCodes: readonly string[];
  readonly region: string;
  readonly language: string;
  readonly defaultCategory: IntelligenceCategory;
  readonly defaultSubcategory: IntelligenceSubcategory;
  readonly defaultContentType: IntelligenceContentType;
  readonly reliabilityTier: SourceReliabilityTier;
  readonly upgradeHttpForHosts?: readonly string[];
  readonly freshness: FreshnessClassification;
  readonly freshnessNote: string;
}

export const APPROVED_PUBLIC_RSS_FEEDS: readonly RssFeedConfig[] = Object.freeze([
  {
    providerId: 'pib-india-rss',
    sourceName: 'Press Information Bureau (Government of India)',
    institution: 'Press Information Bureau, Government of India',
    feedUrl: 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3',
    defaultCountryCodes: ['IN'],
    region: 'South Asia',
    language: 'hi',
    defaultCategory: 'government_and_policy',
    defaultSubcategory: 'government_notification',
    defaultContentType: 'official_announcement',
    reliabilityTier: 'official_government_or_central_bank',
    freshness: 'latest_official',
    freshnessNote:
      'Live PIB RSS feed (headline and official PRID link; timestamp omitted by PIB RSS XML).',
  },
  {
    providerId: 'federal-reserve-rss',
    sourceName: 'Board of Governors of the Federal Reserve System',
    institution: 'U.S. Federal Reserve Board',
    feedUrl: 'https://www.federalreserve.gov/feeds/press_all.xml',
    defaultCountryCodes: ['US'],
    region: 'North America',
    language: 'en',
    defaultCategory: 'financial_and_regulatory',
    defaultSubcategory: 'monetary_policy',
    defaultContentType: 'official_announcement',
    reliabilityTier: 'official_government_or_central_bank',
    freshness: 'latest_official',
    freshnessNote: 'Official Federal Reserve RSS (public domain under 17 U.S.C. § 105).',
  },
  {
    providerId: 'ecb-press-rss',
    sourceName: 'European Central Bank (ECB)',
    institution: 'European Central Bank',
    feedUrl: 'https://www.ecb.europa.eu/rss/press.html',
    defaultCountryCodes: ['EU'],
    region: 'Europe',
    language: 'en',
    defaultCategory: 'financial_and_regulatory',
    defaultSubcategory: 'central_bank',
    defaultContentType: 'official_announcement',
    reliabilityTier: 'official_government_or_central_bank',
    freshness: 'latest_official',
    freshnessNote: 'Official ECB Press RSS (free reuse with attribution; unaltered context).',
  },
  {
    providerId: 'bis-media-rss',
    sourceName: 'Bank for International Settlements (BIS)',
    institution: 'Bank for International Settlements',
    feedUrl: 'https://www.bis.org/doclist/all_pressrels.rss',
    defaultCountryCodes: ['WLD'],
    region: 'Global',
    language: 'en',
    defaultCategory: 'financial_and_regulatory',
    defaultSubcategory: 'financial_regulation',
    defaultContentType: 'official_announcement',
    reliabilityTier: 'multilateral_institution',
    freshness: 'latest_official',
    freshnessNote: 'Official BIS media release feed (Basel & global payments standards).',
  },
  {
    providerId: 'wto-news-rss',
    sourceName: 'World Trade Organization (WTO)',
    institution: 'World Trade Organization',
    feedUrl: 'https://www.wto.org/library/rss/latest_news_e.xml',
    defaultCountryCodes: ['WLD'],
    region: 'Global',
    language: 'en',
    defaultCategory: 'global_developments',
    defaultSubcategory: 'trade_policy',
    defaultContentType: 'official_announcement',
    reliabilityTier: 'multilateral_institution',
    upgradeHttpForHosts: ['www.wto.org', 'wto.org'],
    freshness: 'latest_official',
    freshnessNote: 'Official WTO news RSS feed (headline, snippet, and canonical link).',
  },
  {
    providerId: 'un-economic-news-rss',
    sourceName: 'United Nations News — Economic Development',
    institution: 'United Nations',
    feedUrl: 'https://news.un.org/feed/subscribe/en/news/topic/economic-development/feed/rss.xml',
    defaultCountryCodes: ['WLD'],
    region: 'Global',
    language: 'en',
    defaultCategory: 'global_developments',
    defaultSubcategory: 'economic_outlook',
    defaultContentType: 'institutional_report',
    reliabilityTier: 'multilateral_institution',
    freshness: 'latest_official',
    freshnessNote: 'Official UN News Economic Development RSS (excerpt and original link only).',
  },
]);

export function normalizeRssItemToIntelligenceRecord(
  item: ParsedFeedItem,
  config: RssFeedConfig,
  retrievedAt: string,
): IntelligenceRecord {
  const canonicalUrl = normalizeCanonicalUrl(item.link);
  const idDigest = crypto
    .createHash('sha256')
    .update(`${config.providerId}:${canonicalUrl}`)
    .digest('hex')
    .slice(0, 14);
  const classification = classifyHeadlineTopic(
    item.title,
    item.description,
    config.defaultCategory,
    config.defaultSubcategory,
  );
  const countryCodes = inferCountryCodesFromText(
    `${item.title} ${item.description ?? ''}`,
    config.defaultCountryCodes,
  );
  const countryNames = resolveCountryDisplayNames(countryCodes);

  return Object.freeze({
    id: `${config.providerId}-${idDigest}`,
    headline: item.title,
    summary: item.description,
    sourceName: config.sourceName,
    sourceUrl: item.link,
    officialSourceUrl: item.link,
    publishedAt: item.publishedAt,
    retrievedAt,
    updatedAt: null,
    countryCodes,
    countryNames,
    region: config.region,
    category: classification.category,
    subcategory: classification.subcategory,
    institution: config.institution,
    language: config.language,
    contentType: config.defaultContentType,
    reliabilityTier: config.reliabilityTier,
    verificationStatus: classification.verificationStatus,
    importance: classification.importance,
    relatedIndicators: [],
    relatedEntities: [],
    sectors: classification.sectors,
    effectiveDate: null,
    deadlineDate: null,
    recordNature: classification.recordNature,
    attribution: buildIntelligenceAttribution(config.providerId, item.link),
    canonicalUrl,
    duplicateGroupId: computeEventGroupId(item.title, item.publishedAt),
    canonicalSourceId: null,
    freshness: config.freshness,
    freshnessNote: config.freshnessNote,
    businessRelevance: buildCautiousBusinessImpact({
      category: classification.category,
      subcategory: classification.subcategory,
      headline: item.title,
      institution: config.institution,
      verificationStatus: classification.verificationStatus,
      officialUrl: item.link,
      countryNames,
    }),
  });
}

const RSS_TTL_MS = 30 * 60 * 1000; // 30 minutes
const RSS_MAX_STALE_MS = 24 * 60 * 60 * 1000; // 24 hours

async function fetchWithBoundedRetry(
  fetcher: typeof fetch,
  url: string,
  maxAttempts: number = 2,
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await fetcher(url, {
        headers: {
          Accept: 'application/rss+xml, application/xml, text/xml;q=0.9',
          'User-Agent': 'VEPARI-AI-Intelligence/1.0',
        },
        signal: AbortSignal.timeout(8_500),
      });
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
        return res;
      }
      lastError = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 250 * attempt));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('RSS fetch failed');
}

export class RssIntelligenceProvider {
  private readonly cache: IntelligenceCache;
  private readonly fetcher: typeof fetch;

  constructor(options?: { readonly cache?: IntelligenceCache; readonly fetcher?: typeof fetch }) {
    this.cache = options?.cache ?? new IntelligenceCache();
    this.fetcher = options?.fetcher ?? fetch;
  }

  async fetchFeed(config: RssFeedConfig, maxItems: number = 12): Promise<{
    readonly records: readonly IntelligenceRecord[];
    readonly stale: boolean;
  }> {
    assertAllowedOutboundUrl(config.feedUrl);
    const cacheKey = `rss:${config.providerId}`;

    const result = await this.cache.getOrFetch(
      {
        providerId: config.providerId,
        key: cacheKey,
        ttlMs: RSS_TTL_MS,
        maxStaleMs: RSS_MAX_STALE_MS,
      },
      async () => {
        const retrievedAt = new Date().toISOString();
        const res = await fetchWithBoundedRetry(this.fetcher, config.feedUrl, 2);
        if (!res.ok) {
          throw new IntelligenceError(
            {
              code: 'PROVIDER_OUTAGE',
              message: sanitizeErrorMessage(`${config.sourceName} RSS returned HTTP ${res.status}`),
              providerId: config.providerId,
            },
            503,
          );
        }
        const xmlText = await res.text();
        const parsed = parseSafeRssOrAtomXml(xmlText, {
          upgradeHttpForHosts: config.upgradeHttpForHosts,
        });
        return parsed
          .slice(0, maxItems)
          .map((item) => normalizeRssItemToIntelligenceRecord(item, config, retrievedAt));
      },
    );

    const records = result.stale
      ? result.value.map((r) => ({
          ...r,
          freshness: 'stale' as const,
          freshnessNote: `Serving cached ${config.sourceName} item from ${result.cachedAt} due to temporary feed failure.`,
        }))
      : result.value;

    return { records, stale: result.stale };
  }
}

/**
 * Permission-gated official Indian regulators (RBI / SEBI).
 * Technically validated against HTTP 200 XML, but BLOCKED BY EXTERNAL DEPENDENCY
 * until written copyright/reproduction clearance is confirmed via environment flag.
 */
export class GatedIndianRegulatorRssAdapter {
  private readonly rbiPermitted: boolean;
  private readonly sebiPermitted: boolean;
  private readonly rssProvider: RssIntelligenceProvider;

  constructor(options?: {
    readonly rbiPermitted?: boolean;
    readonly sebiPermitted?: boolean;
    readonly cache?: IntelligenceCache;
    readonly fetcher?: typeof fetch;
  }) {
    this.rbiPermitted = options?.rbiPermitted ?? process.env.RBI_REPRODUCTION_PERMISSION_CONFIRMED === 'true';
    this.sebiPermitted = options?.sebiPermitted ?? process.env.SEBI_REPRODUCTION_PERMISSION_CONFIRMED === 'true';
    this.rssProvider = new RssIntelligenceProvider({
      cache: options?.cache,
      fetcher: options?.fetcher,
    });
  }

  async getRbiPressReleases(): Promise<readonly IntelligenceRecord[]> {
    if (!this.rbiPermitted) {
      throw new IntelligenceError(
        {
          code: 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
          providerId: 'rbi-official-rss',
          message: 'RBI press releases require written copyright permission from RBI before commercial product display.',
          requiredAction:
            'Obtain written approval from helpdoc@rbi.org.in and set RBI_REPRODUCTION_PERMISSION_CONFIRMED=true.',
        },
        503,
      );
    }
    const res = await this.rssProvider.fetchFeed({
      providerId: 'rbi-official-rss',
      sourceName: 'Reserve Bank of India (RBI)',
      institution: 'Reserve Bank of India',
      feedUrl: 'https://www.rbi.org.in/pressreleases_rss.xml',
      defaultCountryCodes: ['IN'],
      region: 'South Asia',
      language: 'en',
      defaultCategory: 'financial_and_regulatory',
      defaultSubcategory: 'monetary_policy',
      defaultContentType: 'official_announcement',
      reliabilityTier: 'official_government_or_central_bank',
      upgradeHttpForHosts: ['www.rbi.org.in', 'rbi.org.in'],
      freshness: 'latest_official',
      freshnessNote: 'Official RBI RSS feed with written reproduction confirmation.',
    });
    return res.records;
  }

  async getSebiUpdates(): Promise<readonly IntelligenceRecord[]> {
    if (!this.sebiPermitted) {
      throw new IntelligenceError(
        {
          code: 'BLOCKED_BY_EXTERNAL_DEPENDENCY',
          providerId: 'sebi-official-rss',
          message: 'SEBI RSS reproduction requires prior email permission under SEBI Website Policy.',
          requiredAction: 'Obtain SEBI clearance and set SEBI_REPRODUCTION_PERMISSION_CONFIRMED=true.',
        },
        503,
      );
    }
    const res = await this.rssProvider.fetchFeed({
      providerId: 'sebi-official-rss',
      sourceName: 'Securities and Exchange Board of India (SEBI)',
      institution: 'SEBI',
      feedUrl: 'https://www.sebi.gov.in/sebirss.xml',
      defaultCountryCodes: ['IN'],
      region: 'South Asia',
      language: 'en',
      defaultCategory: 'financial_and_regulatory',
      defaultSubcategory: 'securities_regulation',
      defaultContentType: 'official_announcement',
      reliabilityTier: 'official_government_or_central_bank',
      freshness: 'latest_official',
      freshnessNote: 'Official SEBI RSS feed with permission confirmation.',
    });
    return res.records;
  }
}
