import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { EconomyIndicatorsPanel } from '../../components/intelligence/EconomyIndicatorsPanel.tsx';
import { GovernmentPolicyPanel } from '../../components/intelligence/GovernmentPolicyPanel.tsx';
import { IntelligenceRecordCard } from '../../components/intelligence/IntelligenceRecordCard.tsx';
import { SourceTransparencyPanel } from '../../components/intelligence/SourceTransparencyPanel.tsx';
import {
  EmptyStateCard,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';
import {
  fetchIntelligenceFeed,
  fetchIntelligenceOverview,
  fetchSupportedIntelligenceCountries,
  type CountryOptionDto,
  type IntelligenceFeedResultDto,
  type IntelligenceOverviewDto,
} from '../../services/intelligence/intelligenceApiClient.ts';

type IntelligenceTab =
  | 'overview'
  | 'economy'
  | 'government'
  | 'business'
  | 'global'
  | 'sources';

export default function IntelligencePage() {
  const [tab, setTab] = useState<IntelligenceTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<IntelligenceOverviewDto | null>(null);
  const [countries, setCountries] = useState<readonly CountryOptionDto[]>([]);

  // Filterable feed state
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [feedResult, setFeedResult] = useState<IntelligenceFeedResultDto | null>(null);
  const [q, setQ] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [regionFilter, setRegionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [contentTypeFilter, setContentTypeFilter] = useState('all');
  const [verificationFilter, setVerificationFilter] = useState('all');
  const [importanceFilter, setImportanceFilter] = useState('all');
  const [publisherFilter, setPublisherFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [ov, ctry] = await Promise.all([
      fetchIntelligenceOverview(),
      fetchSupportedIntelligenceCountries(),
    ]);
    setLoading(false);
    if (!ov.ok || !ov.data) {
      setOverview(null);
      setError(ov.error?.message ?? 'Intelligence gateway unavailable.');
    } else {
      setOverview(ov.data);
    }
    if (ctry.ok && ctry.data) {
      setCountries(ctry.data.countries);
    }
  }, []);

  const loadFeed = useCallback(
    async (targetPage: number, overrideCategory?: string) => {
      setFeedLoading(true);
      setFeedError(null);
      const res = await fetchIntelligenceFeed({
        q: q || undefined,
        country: countryFilter || undefined,
        region: regionFilter === 'all' ? undefined : regionFilter,
        category: overrideCategory ?? categoryFilter,
        contentType: contentTypeFilter,
        verificationStatus: verificationFilter,
        importance: importanceFilter,
        publisher: publisherFilter === 'all' ? undefined : publisherFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        page: targetPage,
        pageSize: 10,
      });
      setFeedLoading(false);
      if (res.ok && res.data) {
        setFeedResult(res.data);
        setPage(res.data.page);
      } else {
        setFeedError(res.error?.message ?? 'Unable to load intelligence feed.');
      }
    },
    [
      categoryFilter,
      contentTypeFilter,
      countryFilter,
      dateFrom,
      dateTo,
      importanceFilter,
      publisherFilter,
      q,
      regionFilter,
      verificationFilter,
    ],
  );

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (tab === 'global' || tab === 'business') {
      const preset = tab === 'global' ? 'global_developments' : 'business_and_industry';
      void loadFeed(1, preset);
    }
  }, [tab, loadFeed]);

  const activeFeedItems = useMemo(() => {
    if (tab === 'overview') return overview?.recentDevelopments ?? [];
    return feedResult?.items ?? [];
  }, [feedResult, overview, tab]);

  const peerCountsByGroup = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of activeFeedItems) {
      counts.set(item.duplicateGroupId, (counts.get(item.duplicateGroupId) ?? 0) + 1);
    }
    return counts;
  }, [activeFeedItems]);

  const activeProviders = useMemo(
    () =>
      overview?.providers.filter(
        (p) => p.integrationStatus === 'ACTIVE' || p.integrationStatus === 'ACTIVE_WITH_LIMITATIONS',
      ) ?? [],
    [overview],
  );

  const indiaFeatured = overview?.featuredIndicators.india.slice(0, 3) ?? [];
  const globalFeatured = overview?.featuredIndicators.global.slice(0, 2) ?? [];

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Phase 03 · Economy, Policy & News Intelligence"
        title="Economic & Policy Intelligence"
        subtitle="Source-attributed Indian & global economic indicators, verified official government & central bank releases, and transparent commercial licensing governance."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/app/monitoring"
              className="neo-btn-primary inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            >
              Sector Monitoring &amp; Alerts
            </Link>
            <button
              type="button"
              onClick={() => void loadInitial()}
              disabled={loading}
              className="neo-btn-secondary inline-flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Refresh Intelligence
            </button>
          </div>
        }
      />

      <TabStrip<IntelligenceTab>
        ariaLabel="Intelligence workspace sections"
        active={tab}
        onChange={(next) => {
          setTab(next);
          if (next === 'overview' && overview) {
            setCategoryFilter('all');
          }
        }}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'economy', label: 'Economy' },
          { id: 'government', label: 'Government & Policy' },
          { id: 'business', label: 'Business & Industry' },
          { id: 'global', label: 'Global Developments' },
          { id: 'sources', label: 'Sources & Licensing' },
        ]}
      />

      {loading && !overview ? (
        <div className="neo-inset-well rounded-[8px] p-10 flex items-center justify-center gap-2 text-sm text-[#7D622D] dark:text-[#C8A96B]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading live economic and official intelligence…</span>
        </div>
      ) : error && !overview ? (
        <EmptyStateCard
          title="Intelligence Gateway Unavailable"
          description={error}
          action={
            <button
              type="button"
              onClick={() => void loadInitial()}
              className="neo-btn-primary rounded-[4px] px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Retry Connection
            </button>
          }
        />
      ) : overview ? (
        <>
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Top Operational Summary Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="neo-card rounded-[8px] p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                      India &amp; Global Macro
                    </p>
                    <StatusBadge
                      label={overview.featuredIndicators.stale ? 'CACHED STALE' : 'LIVE OFFICIAL'}
                      tone={overview.featuredIndicators.stale ? 'bronze' : 'olive'}
                    />
                  </div>
                  <p className="text-2xl font-semibold font-mono-tabular">
                    {overview.featuredIndicators.india.length} IN &middot; {overview.featuredIndicators.global.length} Global
                  </p>
                  <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                    MoSPI eSankhyiki CPI/WPI &amp; World Bank series across {overview.registeredCountryCount} registered countries.
                  </p>
                </div>

                <div className="neo-card rounded-[8px] p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                      Verified Source Feeds
                    </p>
                    <StatusBadge label={`${activeProviders.length} ACTIVE`} tone="olive" />
                  </div>
                  <p className="text-2xl font-semibold font-mono-tabular">
                    {overview.recentDevelopments.length} recent items
                  </p>
                  <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                    PIB India, Federal Reserve, ECB, BIS, WTO, UN News &amp; World Bank News. Permission-gated sources disclosed.
                  </p>
                </div>

                <div className="neo-card rounded-[8px] p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                      Briefing Engine Mode
                    </p>
                    <StatusBadge label="SOURCE GROUNDED" tone="bronze" />
                  </div>
                  <p className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                    Non-Generative Extraction Active
                  </p>
                  <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                    {overview.aiCapabilityStatus.notice}
                  </p>
                </div>
              </div>

              {/* Highlighted Macro Snapshot */}
              {(indiaFeatured.length > 0 || globalFeatured.length > 0) && (
                <div className="neo-card rounded-[8px] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                      Key Macro Benchmarks ({overview.defaultCountryName} &amp; Global)
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('economy')}
                      className="text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Explore Full Economy Series &rarr;
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {[...indiaFeatured, ...globalFeatured].map((ind) => (
                      <div key={ind.id} className="neo-inset-well rounded-[6px] p-3.5 space-y-1">
                        <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                          {ind.countryCode} &middot; {ind.observationPeriod}
                        </p>
                        <p className="text-xs font-medium text-[#3B2F2A] dark:text-[#FAF7F2] line-clamp-2">
                          {ind.indicatorName}
                        </p>
                        <p className="text-lg font-semibold font-mono-tabular text-[#3B2F2A] dark:text-[#FAF7F2]">
                          {ind.actualValueDecimal ?? 'N/A'}{' '}
                          <span className="text-[11px] font-normal opacity-75">{ind.unit}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Search & Multi-Facet Filter Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadFeed(1);
                }}
                className="neo-card rounded-[8px] p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                    Filter &amp; Search Intelligence Stream
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setQ('');
                      setCountryFilter('');
                      setRegionFilter('all');
                      setCategoryFilter('all');
                      setContentTypeFilter('all');
                      setVerificationFilter('all');
                      setImportanceFilter('all');
                      setPublisherFilter('all');
                      setDateFrom('');
                      setDateTo('');
                      setFeedResult(null);
                    }}
                    className="text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
                  >
                    Reset Filters
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label
                      htmlFor="intel-q"
                      className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1"
                    >
                      Keyword
                    </label>
                    <input
                      id="intel-q"
                      type="text"
                      maxLength={100}
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Inflation, tariff, MSME, policy…"
                      className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="intel-country"
                      className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1"
                    >
                      Country
                    </label>
                    <select
                      id="intel-country"
                      value={countryFilter}
                      onChange={(e) => setCountryFilter(e.target.value)}
                      className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
                    >
                      <option value="">All Countries &amp; Multilateral</option>
                      <option value="IN">IN — India</option>
                      <option value="WLD">WLD — Global</option>
                      <option value="US">US — United States</option>
                      {countries
                        .filter((c) => !['IN', 'WLD', 'US'].includes(c.alpha2))
                        .map((c) => (
                          <option key={c.alpha2} value={c.alpha2}>
                            {c.alpha2} — {c.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="intel-category"
                      className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1"
                    >
                      Category
                    </label>
                    <select
                      id="intel-category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
                    >
                      <option value="all">All Categories</option>
                      <option value="economy">Economy</option>
                      <option value="government_and_policy">Government &amp; Policy</option>
                      <option value="business_and_industry">Business &amp; Industry</option>
                      <option value="financial_and_regulatory">Financial &amp; Regulatory</option>
                      <option value="global_developments">Global Developments</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="intel-publisher"
                      className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1"
                    >
                      Source Publisher
                    </label>
                    <select
                      id="intel-publisher"
                      value={publisherFilter}
                      onChange={(e) => setPublisherFilter(e.target.value)}
                      className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
                    >
                      <option value="all">All Verified Sources</option>
                      {activeProviders.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="intel-verification"
                      className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1"
                    >
                      Verification Status
                    </label>
                    <select
                      id="intel-verification"
                      value={verificationFilter}
                      onChange={(e) => setVerificationFilter(e.target.value)}
                      className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
                    >
                      <option value="all">All Verification Tiers</option>
                      <option value="officially_confirmed">Officially Confirmed</option>
                      <option value="reported_reputable">Reported (Reputable)</option>
                      <option value="proposed_or_consultation">Proposed / Consultation</option>
                      <option value="forecast_or_projection">Forecast / Projection</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="intel-content-type"
                      className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1"
                    >
                      Content Type
                    </label>
                    <select
                      id="intel-content-type"
                      value={contentTypeFilter}
                      onChange={(e) => setContentTypeFilter(e.target.value)}
                      className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
                    >
                      <option value="all">All Content Types</option>
                      <option value="official_announcement">Official Announcement</option>
                      <option value="policy_notification">Policy Notification</option>
                      <option value="institutional_report">Institutional Report</option>
                      <option value="business_news">Business News</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="intel-date-from"
                      className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1"
                    >
                      Published From
                    </label>
                    <input
                      id="intel-date-from"
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
                    />
                  </div>

                  <div className="flex items-end gap-2">
                    <div className="flex-1 min-w-0">
                      <label
                        htmlFor="intel-importance"
                        className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1"
                      >
                        Importance
                      </label>
                      <select
                        id="intel-importance"
                        value={importanceFilter}
                        onChange={(e) => setImportanceFilter(e.target.value)}
                        className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
                      >
                        <option value="all">All Levels</option>
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      disabled={feedLoading}
                      className="neo-btn-primary inline-flex items-center gap-1.5 rounded-[4px] px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      {feedLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Search className="h-3.5 w-3.5" />
                      )}
                      Apply Filters
                    </button>
                  </div>
                </div>
              </form>

              {/* Feed Results */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                    {feedResult ? `Filtered Intelligence (${feedResult.total})` : 'Latest Verified Developments'}
                  </h2>
                  {feedResult && feedResult.totalPages > 1 && (
                    <div className="flex items-center gap-2 text-xs font-mono-tabular">
                      <button
                        type="button"
                        disabled={page <= 1 || feedLoading}
                        onClick={() => void loadFeed(page - 1)}
                        className="neo-btn-secondary rounded-[4px] px-3 py-1.5 font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        Prev
                      </button>
                      <span>
                        Page {page} / {feedResult.totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={page >= feedResult.totalPages || feedLoading}
                        onClick={() => void loadFeed(page + 1)}
                        className="neo-btn-secondary rounded-[4px] px-3 py-1.5 font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>

                {feedError ? (
                  <EmptyStateCard title="Feed Query Failed" description={feedError} />
                ) : activeFeedItems.length === 0 ? (
                  <EmptyStateCard
                    title="No Matching Developments"
                    description="No official or institutional releases matched the current filters. Try widening your country, category, or date filter."
                  />
                ) : (
                  <div className="space-y-3">
                    {activeFeedItems.map((rec) => (
                      <IntelligenceRecordCard
                        key={rec.id}
                        record={rec}
                        peerCountInGroup={peerCountsByGroup.get(rec.duplicateGroupId) ?? 1}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'economy' && (
            <EconomyIndicatorsPanel
              initialIndiaIndicators={overview.featuredIndicators.india}
              initialGlobalIndicators={overview.featuredIndicators.global}
              countries={countries}
            />
          )}

          {tab === 'government' && (
            <GovernmentPolicyPanel
              policies={overview.policies}
              portals={overview.officialPortals}
            />
          )}

          {tab === 'business' && (
            <div className="space-y-5">
              <div className="neo-card rounded-[8px] p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
                    <h2 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                      Business &amp; Industry News Licensing Disclosure
                    </h2>
                  </div>
                  <StatusBadge
                    label={overview.businessNewsStatus.status}
                    tone={overview.businessNewsStatus.status === 'ACTIVE' ? 'olive' : 'bronze'}
                  />
                </div>
                <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                  {overview.businessNewsStatus.message}
                </p>
                {overview.businessNewsStatus.requiredAction !== 'None required.' && (
                  <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">
                    Required configuration: {overview.businessNewsStatus.requiredAction}
                  </p>
                )}
              </div>

              {feedLoading ? (
                <div className="neo-inset-well rounded-[8px] p-10 flex items-center justify-center gap-2 text-sm text-[#7D622D] dark:text-[#C8A96B]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Checking business &amp; industry intelligence…</span>
                </div>
              ) : activeFeedItems.length === 0 ? (
                <EmptyStateCard
                  title="No Commercial Business-Press Headlines Connected"
                  description="VEPARI AI never scrapes copyrighted publications or uses non-commercial keys in production. Official MSME/economic updates are available in Overview, Economy, and Government & Policy."
                />
              ) : (
                <div className="space-y-3">
                  {activeFeedItems.map((rec) => (
                    <IntelligenceRecordCard
                      key={rec.id}
                      record={rec}
                      peerCountInGroup={peerCountsByGroup.get(rec.duplicateGroupId) ?? 1}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'global' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                    Global Trade, Multilateral &amp; Cross-Border Developments
                  </h2>
                  <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                    Live institutional updates from World Bank Open News, World Trade Organization (WTO), United Nations Economic Development, and Bank for International Settlements.
                  </p>
                </div>
                {feedResult && feedResult.totalPages > 1 && (
                  <div className="flex items-center gap-2 text-xs font-mono-tabular">
                    <button
                      type="button"
                      disabled={page <= 1 || feedLoading}
                      onClick={() => void loadFeed(page - 1, 'global_developments')}
                      className="neo-btn-secondary rounded-[4px] px-3 py-1.5 font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      Prev
                    </button>
                    <span>
                      Page {page} / {feedResult.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= feedResult.totalPages || feedLoading}
                      onClick={() => void loadFeed(page + 1, 'global_developments')}
                      className="neo-btn-secondary rounded-[4px] px-3 py-1.5 font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>

              {feedLoading ? (
                <div className="neo-inset-well rounded-[8px] p-10 flex items-center justify-center gap-2 text-sm text-[#7D622D] dark:text-[#C8A96B]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Loading global institutional feed…</span>
                </div>
              ) : activeFeedItems.length === 0 ? (
                <EmptyStateCard
                  title="No Global Releases Available"
                  description="Check Sources & Licensing for current feed health."
                />
              ) : (
                <div className="space-y-3">
                  {activeFeedItems.map((rec) => (
                    <IntelligenceRecordCard
                      key={rec.id}
                      record={rec}
                      peerCountInGroup={peerCountsByGroup.get(rec.duplicateGroupId) ?? 1}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'sources' && (
            <SourceTransparencyPanel providers={overview.providers} health={overview.health} />
          )}
        </>
      ) : null}
    </div>
  );
}
