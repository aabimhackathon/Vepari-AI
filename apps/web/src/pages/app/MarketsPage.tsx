import { useEffect, useState } from 'react';
import { ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import { CryptoPanel } from '../../components/market/CryptoPanel.tsx';
import { FxPanel } from '../../components/market/FxPanel.tsx';
import { SecuritiesPanel } from '../../components/market/SecuritiesPanel.tsx';
import {
  DataTable,
  EmptyStateCard,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';
import {
  fetchMarketOverview,
  fetchSupportedCurrencies,
  isSafeExternalHttpsUrl,
  type MarketOverviewDto,
  type ProviderRegisterDto,
} from '../../services/market/marketApiClient.ts';

type MarketTab = 'overview' | 'fx' | 'crypto' | 'securities' | 'providers';

export default function MarketsPage() {
  const [tab, setTab] = useState<MarketTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<MarketOverviewDto | null>(null);
  const [currencies, setCurrencies] = useState<readonly { readonly code: string; readonly name: string }[]>([]);

  const load = async () => {
    setLoading(true);
    setError(null);
    const [ov, cur] = await Promise.all([fetchMarketOverview(), fetchSupportedCurrencies()]);
    setLoading(false);
    if (!ov.ok || !ov.data) {
      setOverview(null);
      setError(ov.error?.message ?? 'Market data gateway unavailable.');
    } else {
      setOverview(ov.data);
    }
    if (cur.ok && cur.data) {
      setCurrencies(cur.data.currencies);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Phase 02 · Market Intelligence"
        title="Live Market Data"
        subtitle="Verified external FX reference rates (INR default, USD reference), license-gated cryptocurrency and securities integrations, and transparent provider attribution."
        actions={
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="neo-btn-secondary inline-flex items-center gap-2 rounded-[4px] px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Refresh
          </button>
        }
      />

      <TabStrip<MarketTab>
        ariaLabel="Market data sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'fx', label: 'Foreign Exchange' },
          { id: 'crypto', label: 'Crypto Assets' },
          { id: 'securities', label: 'Securities' },
          { id: 'providers', label: 'Providers & Licensing' },
        ]}
      />

      {loading && !overview ? (
        <div className="neo-inset-well rounded-[8px] p-10 flex items-center justify-center gap-2 text-sm text-[#7D622D] dark:text-[#C8A96B]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading verified market data…</span>
        </div>
      ) : error && !overview ? (
        <EmptyStateCard
          title="Market Data Gateway Unavailable"
          description={error}
          action={
            <button
              type="button"
              onClick={() => void load()}
              className="neo-btn-primary rounded-[4px] px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Retry Connection
            </button>
          }
        />
      ) : overview ? (
        <>
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="neo-card rounded-[8px] p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                      FX Reference Rates
                    </p>
                    <StatusBadge
                      label={overview.fx.status}
                      tone={overview.fx.status === 'active' ? 'olive' : 'bronze'}
                    />
                  </div>
                  <p className="text-2xl font-semibold font-mono-tabular">
                    {overview.fx.rates.length} pairs
                  </p>
                  <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                    Default base: {overview.defaultBusinessCurrency} · Reference: {overview.defaultReferenceCurrency} · {overview.supportedFiatCount} ISO fiat currencies registered.
                  </p>
                </div>

                <div className="neo-card rounded-[8px] p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                      Crypto Assets
                    </p>
                    <StatusBadge
                      label={overview.crypto.status === 'active' ? 'ACTIVE' : 'BLOCKED BY LICENCE'}
                      tone={overview.crypto.status === 'active' ? 'olive' : 'bronze'}
                    />
                  </div>
                  <p className="text-2xl font-semibold font-mono-tabular">
                    {overview.crypto.status === 'active' ? `${overview.crypto.assets.length} assets` : 'Gated'}
                  </p>
                  <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                    Free Demo plans exclude commercial use; requires licensed commercial credentials.
                  </p>
                </div>

                <div className="neo-card rounded-[8px] p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                      Securities Indices
                    </p>
                    <StatusBadge
                      label={overview.securities.status === 'active' ? 'EOD LICENSED' : 'BLOCKED BY LICENCE'}
                      tone={overview.securities.status === 'active' ? 'olive' : 'bronze'}
                    />
                  </div>
                  <p className="text-2xl font-semibold font-mono-tabular">
                    {overview.securities.marketSessions.length} exchanges
                  </p>
                  <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                    No scraping or fabricated quotes. Real-time NSE/BSE requires authorised vendor licensing.
                  </p>
                </div>
              </div>

              <FxPanel
                rates={overview.fx.rates}
                baseCurrency={overview.fx.base}
                error={overview.fx.error}
                currencies={currencies}
              />
            </div>
          )}

          {tab === 'fx' && (
            <FxPanel
              rates={overview.fx.rates}
              baseCurrency={overview.fx.base}
              error={overview.fx.error}
              currencies={currencies}
            />
          )}

          {tab === 'crypto' && (
            <CryptoPanel
              status={overview.crypto.status}
              assets={overview.crypto.assets}
              message={overview.crypto.message}
              requiredAction={overview.crypto.requiredAction}
            />
          )}

          {tab === 'securities' && (
            <SecuritiesPanel
              status={overview.securities.status}
              marketSessions={overview.securities.marketSessions}
              trackedIndicesCatalog={overview.securities.trackedIndicesCatalog}
              message={overview.securities.message}
              requiredAction={overview.securities.requiredAction}
            />
          )}

          {tab === 'providers' && (
            <div className="neo-card rounded-[8px] p-5 space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  Provider Register & Licensing Compliance
                </h2>
                <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                  Every market-data integration is tracked with explicit commercial rights, attribution rules, and external dependency status.
                </p>
              </div>
              <DataTable
                columns={[
                  {
                    key: 'provider',
                    header: 'Provider',
                    render: (p: ProviderRegisterDto) => (
                      <div className="space-y-0.5 max-w-xs">
                        <p className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">{p.name}</p>
                        <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D] dark:text-[#C8A96B]">
                          {p.category} · {p.id}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'status',
                    header: 'Status',
                    render: (p) => (
                      <StatusBadge
                        label={p.status}
                        tone={
                          p.status === 'active'
                            ? 'olive'
                            : p.status === 'blocked_by_external_dependency'
                              ? 'bronze'
                              : 'terracotta'
                        }
                      />
                    ),
                  },
                  {
                    key: 'commercial',
                    header: 'Commercial Use',
                    render: (p) => (
                      <StatusBadge
                        label={p.commercialUseAllowed ? 'PERMITTED' : 'LICENSE REQ.'}
                        tone={p.commercialUseAllowed ? 'olive' : 'bronze'}
                      />
                    ),
                  },
                  {
                    key: 'terms',
                    header: 'Attribution / Terms',
                    render: (p) => (
                      <div className="space-y-1 max-w-sm text-xs">
                        <p className="text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">{p.attributionRequirement}</p>
                        {isSafeExternalHttpsUrl(p.termsUrl) && (
                          <a
                            href={p.termsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                          >
                            Official Terms <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ),
                  },
                ]}
                rows={overview.providers}
                rowKey={(p) => p.id}
              />
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
