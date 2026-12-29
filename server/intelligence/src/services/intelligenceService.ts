import {
  BASELINE_COUNTRIES,
  DEFAULT_COUNTRY,
  getRegistrySummary,
} from '../../../../packages/global-registry/dist/index.js';
import {
  NonGenerativeIntelligenceAiService,
  type IntelligenceAiService,
} from '../ai/intelligenceAiService.js';
import { INTELLIGENCE_PROVIDER_REGISTER } from '../attribution/providerRegister.js';
import { IntelligenceCache, sharedIntelligenceCache } from '../caching/intelligenceCache.js';
import type {
  AiIntelligenceAnalysis,
  EconomicIndicatorRecord,
  GovernmentPolicyRecord,
  ImportanceLevel,
  IntelligenceCategory,
  IntelligenceContentType,
  IntelligenceProviderEntry,
  IntelligenceRecord,
  ProviderHealthSnapshot,
  VerificationStatus,
} from '../contracts/types.js';
import { dedupeAndGroupIntelligenceRecords } from '../normalization/dedupeAndClassifier.js';
import {
  FredIndicatorsAdapter,
  ImfDataMapperAdapter,
} from '../providers/indicators/imfAndFredAdapters.js';
import { MospiIndiaProvider } from '../providers/indicators/mospiIndiaProvider.js';
import { WorldBankIndicatorsProvider } from '../providers/indicators/worldBankIndicatorsProvider.js';
import { GNewsCommercialAdapter } from '../providers/news/commercialNewsAdapters.js';
import {
  APPROVED_PUBLIC_RSS_FEEDS,
  GatedIndianRegulatorRssAdapter,
  RssIntelligenceProvider,
} from '../providers/news/rssFeedProviders.js';
import { WorldBankNewsProvider } from '../providers/news/worldBankNewsProvider.js';
import {
  OFFICIAL_POLICY_PORTAL_DIRECTORY,
  derivePoliciesFromOfficialRecords,
  type OfficialPolicyPortalReference,
} from '../providers/policy/governmentPolicyNormalizer.js';
import { IntelligenceError } from '../security/authAndLimits.js';
import { normalizeCountryFilter } from '../validation/xmlAndDataValidation.js';

export interface IntelligenceFeedFilters {
  readonly q?: string;
  readonly country?: string;
  readonly region?: string;
  readonly category?: IntelligenceCategory | 'all';
  readonly publisher?: string;
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly contentType?: IntelligenceContentType | 'all';
  readonly verificationStatus?: VerificationStatus | 'all';
  readonly importance?: ImportanceLevel | 'all';
  readonly page?: number;
  readonly pageSize?: number;
}

export interface IntelligenceOverviewResponse {
  readonly defaultCountryCode: string;
  readonly defaultCountryName: string;
  readonly registeredCountryCount: number;
  readonly featuredIndicators: {
    readonly india: readonly EconomicIndicatorRecord[];
    readonly global: readonly EconomicIndicatorRecord[];
    readonly stale: boolean;
  };
  readonly recentDevelopments: readonly IntelligenceRecord[];
  readonly policies: readonly GovernmentPolicyRecord[];
  readonly officialPortals: readonly OfficialPolicyPortalReference[];
  readonly businessNewsStatus: {
    readonly status: 'ACTIVE' | 'REQUIRES_CREDENTIALS' | 'BLOCKED_BY_EXTERNAL_DEPENDENCY';
    readonly message: string;
    readonly requiredAction: string;
  };
  readonly aiCapabilityStatus: {
    readonly generativeAiAvailable: false;
    readonly mode: 'non_generative_source_grounded';
    readonly notice: string;
  };
  readonly providers: readonly IntelligenceProviderEntry[];
  readonly health: readonly ProviderHealthSnapshot[];
}

export class IntelligenceService {
  readonly cache: IntelligenceCache;
  readonly worldBankIndicators: WorldBankIndicatorsProvider;
  readonly mospiIndicators: MospiIndiaProvider;
  readonly worldBankNews: WorldBankNewsProvider;
  readonly rssProvider: RssIntelligenceProvider;
  readonly imfAdapter: ImfDataMapperAdapter;
  readonly fredAdapter: FredIndicatorsAdapter;
  readonly gatedRegulators: GatedIndianRegulatorRssAdapter;
  readonly gnewsAdapter: GNewsCommercialAdapter;
  readonly aiService: IntelligenceAiService;

  private readonly recordIndex = new Map<string, IntelligenceRecord>();

  constructor(options?: {
    readonly cache?: IntelligenceCache;
    readonly fetcher?: typeof fetch;
    readonly aiService?: IntelligenceAiService;
    readonly gnewsApiKey?: string;
    readonly gnewsCommercialConfirmed?: boolean;
    readonly fredApiKey?: string;
    readonly fredTermsAccepted?: boolean;
    readonly imfCommercialConfirmed?: boolean;
    readonly rbiPermitted?: boolean;
    readonly sebiPermitted?: boolean;
  }) {
    this.cache = options?.cache ?? sharedIntelligenceCache;
    const fetcher = options?.fetcher ?? fetch;
    this.worldBankIndicators = new WorldBankIndicatorsProvider({ cache: this.cache, fetcher });
    this.mospiIndicators = new MospiIndiaProvider({ cache: this.cache, fetcher });
    this.worldBankNews = new WorldBankNewsProvider({ cache: this.cache, fetcher });
    this.rssProvider = new RssIntelligenceProvider({ cache: this.cache, fetcher });
    this.imfAdapter = new ImfDataMapperAdapter({
      commercialPermissionConfirmed: options?.imfCommercialConfirmed,
      fetcher,
    });
    this.fredAdapter = new FredIndicatorsAdapter({
      apiKey: options?.fredApiKey,
      termsAccepted: options?.fredTermsAccepted,
      fetcher,
    });
    this.gatedRegulators = new GatedIndianRegulatorRssAdapter({
      rbiPermitted: options?.rbiPermitted,
      sebiPermitted: options?.sebiPermitted,
      cache: this.cache,
      fetcher,
    });
    this.gnewsAdapter = new GNewsCommercialAdapter({
      apiKey: options?.gnewsApiKey,
      commercialLicenseConfirmed: options?.gnewsCommercialConfirmed,
      fetcher,
    });
    this.aiService = options?.aiService ?? new NonGenerativeIntelligenceAiService();
  }

  getProviderRegister(): readonly IntelligenceProviderEntry[] {
    return INTELLIGENCE_PROVIDER_REGISTER;
  }

  getProviderHealth(): readonly ProviderHealthSnapshot[] {
    return INTELLIGENCE_PROVIDER_REGISTER.map((entry) =>
      this.cache.getHealthSnapshot(entry.id, entry.integrationStatus),
    );
  }

  getSupportedCountries(): readonly {
    readonly alpha2: string;
    readonly alpha3: string;
    readonly name: string;
    readonly region: string;
    readonly currencyCode: string | null;
  }[] {
    return [
      { alpha2: 'WLD', alpha3: 'WLD', name: 'World / Global', region: 'Global', currencyCode: 'USD' },
      ...BASELINE_COUNTRIES.map((c) => ({
        alpha2: c.alpha2,
        alpha3: c.alpha3,
        name: c.commonName,
        region: c.m49.regionName,
        currencyCode: c.primaryCurrency,
      })),
    ];
  }

  private indexRecords(records: readonly IntelligenceRecord[]): void {
    for (const rec of records) {
      if (this.recordIndex.size >= 400) {
        const oldest = this.recordIndex.keys().next().value;
        if (oldest !== undefined) this.recordIndex.delete(oldest);
      }
      this.recordIndex.set(rec.id, rec);
    }
  }

  private async collectAllLiveFeedRecords(): Promise<{
    readonly records: readonly IntelligenceRecord[];
    readonly stale: boolean;
  }> {
    const tasks: Promise<{ readonly records: readonly IntelligenceRecord[]; readonly stale: boolean }>[] = [
      this.worldBankNews.fetchNews({ countryNameExact: 'India', rows: 8 }),
      this.worldBankNews.fetchNews({ rows: 10 }),
      ...APPROVED_PUBLIC_RSS_FEEDS.map((feed) => this.rssProvider.fetchFeed(feed, 8)),
    ];

    if (this.gnewsAdapter.isConfigured()) {
      tasks.push(
        this.gnewsAdapter
          .searchBusinessNews('India economy OR MSME OR startup')
          .then((records) => ({ records, stale: false })),
      );
    }

    const settled = await Promise.allSettled(tasks);
    const collected: IntelligenceRecord[] = [];
    let anyStale = false;

    for (const res of settled) {
      if (res.status === 'fulfilled') {
        if (res.value.stale) anyStale = true;
        collected.push(...res.value.records);
      }
    }

    const normalized = dedupeAndGroupIntelligenceRecords(collected);
    const sorted = [...normalized].sort((a, b) => {
      const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
      const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
      return tb - ta;
    });

    this.indexRecords(sorted);
    return { records: sorted, stale: anyStale };
  }

  async queryFeed(filters: IntelligenceFeedFilters): Promise<{
    readonly items: readonly IntelligenceRecord[];
    readonly total: number;
    readonly page: number;
    readonly pageSize: number;
    readonly totalPages: number;
    readonly stale: boolean;
  }> {
    const { records, stale } = await this.collectAllLiveFeedRecords();

    const normalizedCountry = filters.country ? normalizeCountryFilter(filters.country) : null;
    const qLower = filters.q?.trim().toLowerCase() ?? '';
    const regionLower = filters.region?.trim().toLowerCase() ?? '';
    const publisherLower = filters.publisher?.trim().toLowerCase() ?? '';

    const filtered = records.filter((rec) => {
      if (filters.category && filters.category !== 'all' && rec.category !== filters.category) {
        return false;
      }
      if (filters.contentType && filters.contentType !== 'all' && rec.contentType !== filters.contentType) {
        return false;
      }
      if (
        filters.verificationStatus &&
        filters.verificationStatus !== 'all' &&
        rec.verificationStatus !== filters.verificationStatus
      ) {
        return false;
      }
      if (filters.importance && filters.importance !== 'all' && rec.importance !== filters.importance) {
        return false;
      }
      if (normalizedCountry && !rec.countryCodes.includes(normalizedCountry.alpha2)) {
        return false;
      }
      if (regionLower && regionLower !== 'all' && !rec.region.toLowerCase().includes(regionLower)) {
        return false;
      }
      if (
        publisherLower &&
        publisherLower !== 'all' &&
        rec.attribution.providerId.toLowerCase() !== publisherLower &&
        !rec.sourceName.toLowerCase().includes(publisherLower)
      ) {
        return false;
      }
      if (filters.dateFrom) {
        const pubDate = rec.publishedAt?.slice(0, 10) ?? '';
        if (!pubDate || pubDate < filters.dateFrom) return false;
      }
      if (filters.dateTo) {
        const pubDate = rec.publishedAt?.slice(0, 10) ?? '';
        if (!pubDate || pubDate > filters.dateTo) return false;
      }
      if (qLower) {
        const text = `${rec.headline} ${rec.summary ?? ''} ${rec.sourceName} ${rec.institution ?? ''} ${rec.sectors.join(' ')}`.toLowerCase();
        if (!text.includes(qLower)) return false;
      }
      return true;
    });

    const pageSize = Math.min(25, Math.max(1, filters.pageSize ?? 12));
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(totalPages, Math.max(1, filters.page ?? 1));
    const start = (page - 1) * pageSize;

    return {
      items: filtered.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
      stale,
    };
  }

  async getCountryIndicators(countryCodeInput: string = 'IN'): Promise<{
    readonly country: { readonly alpha2: string; readonly alpha3: string; readonly name: string };
    readonly indicators: readonly EconomicIndicatorRecord[];
    readonly stale: boolean;
  }> {
    const wb = await this.worldBankIndicators.getCountryIndicators(countryCodeInput);
    let combined = [...wb.indicators];
    let anyStale = wb.stale;

    if (wb.country.alpha2 === 'IN') {
      try {
        const mospi = await this.mospiIndicators.getIndiaPriceIndices();
        if (mospi.stale) anyStale = true;
        combined = [...mospi.indicators, ...combined];
      } catch {
        // World Bank India indicators still remain available even if MoSPI temporarily errors
      }
    }

    return {
      country: wb.country,
      indicators: combined,
      stale: anyStale,
    };
  }

  async getPolicies(countryCodeInput?: string): Promise<{
    readonly policies: readonly GovernmentPolicyRecord[];
    readonly portals: readonly OfficialPolicyPortalReference[];
    readonly stale: boolean;
  }> {
    const { records, stale } = await this.collectAllLiveFeedRecords();
    const policies = derivePoliciesFromOfficialRecords(records);
    const normalizedCountry = countryCodeInput ? normalizeCountryFilter(countryCodeInput) : null;
    const filteredPolicies = normalizedCountry
      ? policies.filter((p) => p.countryCode === normalizedCountry.alpha2)
      : policies;
    const filteredPortals = normalizedCountry
      ? OFFICIAL_POLICY_PORTAL_DIRECTORY.filter((p) => p.countryCode === normalizedCountry.alpha2)
      : OFFICIAL_POLICY_PORTAL_DIRECTORY;

    return {
      policies: filteredPolicies,
      portals: filteredPortals,
      stale,
    };
  }

  async analyzeRecordById(recordId: string): Promise<AiIntelligenceAnalysis> {
    if (!recordId || !/^[a-z0-9-]{4,80}$/i.test(recordId)) {
      throw new IntelligenceError(
        { code: 'INVALID_PARAMETER', message: 'Invalid intelligence record identifier.' },
        400,
      );
    }
    let rec = this.recordIndex.get(recordId);
    if (!rec) {
      await this.collectAllLiveFeedRecords();
      rec = this.recordIndex.get(recordId);
    }
    if (!rec) {
      throw new IntelligenceError(
        { code: 'NOT_FOUND', message: 'Intelligence record not found in active feed window.' },
        404,
      );
    }
    return this.aiService.analyzeRecord(rec);
  }

  async getOverview(): Promise<IntelligenceOverviewResponse> {
    const summary = getRegistrySummary();
    const [inRes, wldRes, feedRes] = await Promise.allSettled([
      this.getCountryIndicators('IN'),
      this.getCountryIndicators('WLD'),
      this.collectAllLiveFeedRecords(),
    ]);

    const indiaIndicators = inRes.status === 'fulfilled' ? inRes.value.indicators : [];
    const globalIndicators = wldRes.status === 'fulfilled' ? wldRes.value.indicators : [];
    const recentDevelopments =
      feedRes.status === 'fulfilled' ? feedRes.value.records.slice(0, 18) : [];
    const stale =
      (inRes.status === 'fulfilled' && inRes.value.stale) ||
      (wldRes.status === 'fulfilled' && wldRes.value.stale) ||
      (feedRes.status === 'fulfilled' && feedRes.value.stale);

    const policies = derivePoliciesFromOfficialRecords(
      feedRes.status === 'fulfilled' ? feedRes.value.records : [],
    ).slice(0, 12);

    return {
      defaultCountryCode: DEFAULT_COUNTRY,
      defaultCountryName: 'India',
      registeredCountryCount: summary.baselineStateCount,
      featuredIndicators: {
        india: indiaIndicators,
        global: globalIndicators,
        stale,
      },
      recentDevelopments,
      policies,
      officialPortals: OFFICIAL_POLICY_PORTAL_DIRECTORY,
      businessNewsStatus: this.gnewsAdapter.isConfigured()
        ? {
            status: 'ACTIVE',
            message: 'Licensed commercial business news aggregator active (headlines & links only).',
            requiredAction: 'None required.',
          }
        : {
            status: 'REQUIRES_CREDENTIALS',
            message:
              'Commercial business/startup press (GNews / NewsData commercial & syndication feeds) requires paid commercial licensing. Free non-commercial keys are blocked.',
            requiredAction:
              'Configure GNEWS_API_KEY + GNEWS_COMMERCIAL_LICENSE_CONFIRMED=true or NEWSDATA_API_KEY + NEWSDATA_COMMERCIAL_LICENSE_CONFIRMED=true on the server.',
          },
      aiCapabilityStatus: {
        generativeAiAvailable: false,
        mode: 'non_generative_source_grounded',
        notice:
          'Generative AI summarization is unavailable until a server-side model provider is configured. All briefings use deterministic source-grounded extraction.',
      },
      providers: this.getProviderRegister(),
      health: this.getProviderHealth(),
    };
  }
}

export const sharedIntelligenceService = new IntelligenceService();
