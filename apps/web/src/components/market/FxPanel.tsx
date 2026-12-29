import { useState, type FormEvent } from 'react';
import { ArrowRightLeft, Loader2 } from 'lucide-react';
import {
  fetchFxConversion,
  fetchFxHistory,
  type FxConversionDto,
  type FxHistoryDto,
  type FxRateDto,
} from '../../services/market/marketApiClient.ts';
import { DataTable, EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';
import { MarketAttributionBanner } from './MarketAttributionBanner.tsx';

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

export function FxPanel({
  rates,
  baseCurrency,
  error,
  currencies,
}: {
  readonly rates: readonly FxRateDto[];
  readonly baseCurrency: string;
  readonly error: string | null;
  readonly currencies: readonly { readonly code: string; readonly name: string }[];
}) {
  const [from, setFrom] = useState('INR');
  const [to, setTo] = useState('USD');
  const [amount, setAmount] = useState('10000');
  const [converting, setConverting] = useState(false);
  const [conversion, setConversion] = useState<FxConversionDto | null>(null);
  const [convertError, setConvertError] = useState<string | null>(null);

  const [historyFrom, setHistoryFrom] = useState(isoDaysAgo(30));
  const [historyTo, setHistoryTo] = useState(isoDaysAgo(1));
  const [historyLoading, setHistoryLoading] = useState(false);
  const [history, setHistory] = useState<FxHistoryDto | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const selectable =
    currencies.length > 0
      ? currencies
      : [
          { code: 'INR', name: 'Indian Rupee' },
          { code: 'USD', name: 'US Dollar' },
          { code: 'EUR', name: 'Euro' },
          { code: 'GBP', name: 'Pound Sterling' },
          { code: 'JPY', name: 'Yen' },
          { code: 'AED', name: 'UAE Dirham' },
          { code: 'SGD', name: 'Singapore Dollar' },
          { code: 'CAD', name: 'Canadian Dollar' },
          { code: 'AUD', name: 'Australian Dollar' },
        ];

  const onConvert = async (e: FormEvent) => {
    e.preventDefault();
    setConverting(true);
    setConvertError(null);
    const res = await fetchFxConversion(from, to, amount.trim());
    setConverting(false);
    if (!res.ok || !res.data) {
      setConversion(null);
      setConvertError(res.error?.message ?? 'Unable to convert currency pair.');
      return;
    }
    setConversion(res.data);
  };

  const onLoadHistory = async (e: FormEvent) => {
    e.preventDefault();
    setHistoryLoading(true);
    setHistoryError(null);
    const res = await fetchFxHistory(from, to, historyFrom, historyTo);
    setHistoryLoading(false);
    if (!res.ok || !res.data) {
      setHistory(null);
      setHistoryError(res.error?.message ?? 'Historical rates unavailable for this selection.');
      return;
    }
    setHistory(res.data);
  };

  const primaryObservation = rates[0]?.envelope;

  return (
    <div className="space-y-6">
      <div className="neo-card rounded-[8px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              Foreign Exchange Reference Rates (Base: {baseCurrency})
            </h2>
            <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
              Central-bank daily reference rates (not continuously traded live spot quotes). Business accounting base currency remains INR.
            </p>
          </div>
          <StatusBadge label={rates.length > 0 ? 'REFERENCE FEED' : 'UNAVAILABLE'} tone={rates.length > 0 ? 'olive' : 'terracotta'} />
        </div>

        {error && rates.length === 0 ? (
          <EmptyStateCard
            title="FX Provider Temporarily Unavailable"
            description={error}
          />
        ) : (
          <DataTable
            columns={[
              {
                key: 'pair',
                header: 'Pair',
                render: (row: FxRateDto) => (
                  <span className="font-mono-tabular font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                    {row.base}/{row.quote}
                  </span>
                ),
              },
              {
                key: 'rate',
                header: 'Rate',
                align: 'right',
                render: (row: FxRateDto) => <span className="font-mono-tabular">{row.rateDecimal}</span>,
              },
              {
                key: 'inverse',
                header: 'Inverse (1 Quote)',
                align: 'right',
                render: (row: FxRateDto) => (
                  <span className="font-mono-tabular text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                    {row.inverseRateDecimal} {row.base}
                  </span>
                ),
              },
              {
                key: 'date',
                header: 'Obs. Date',
                render: (row: FxRateDto) => <span className="font-mono-tabular text-xs">{row.rateDate}</span>,
              },
              {
                key: 'type',
                header: 'Classification',
                render: (row: FxRateDto) => (
                  <StatusBadge
                    label={row.derivedCrossRate ? 'DERIVED CROSS' : 'REFERENCE'}
                    tone={row.derivedCrossRate ? 'bronze' : 'neutral'}
                  />
                ),
              },
              {
                key: 'fresh',
                header: 'Freshness',
                render: (row: FxRateDto) => (
                  <StatusBadge
                    label={row.envelope.freshness}
                    tone={row.envelope.freshness === 'fresh' ? 'olive' : 'bronze'}
                  />
                ),
              },
            ]}
            rows={rates}
            rowKey={(r) => `${r.base}-${r.quote}-${r.envelope.providerId}`}
            emptyTitle="No FX reference rates returned"
            emptyDescription="No live central-bank reference rates were returned by the gateway."
          />
        )}

        {primaryObservation && (
          <MarketAttributionBanner
            attribution={primaryObservation.attribution}
            freshness={primaryObservation.freshness}
            dataClassification={primaryObservation.dataClassification}
            observationTime={primaryObservation.observationTime}
            retrievedAt={primaryObservation.retrievedAt}
            staleWarning={primaryObservation.staleWarning}
          />
        )}
      </div>

      {/* Exact Minor-Unit Converter */}
      <div className="neo-card rounded-[8px] p-5 space-y-4">
        <h3 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
          Currency Converter (Reference Rate)
        </h3>
        <form onSubmit={(e) => void onConvert(e)} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <label className="space-y-1 text-xs font-medium">
            <span>From</span>
            <select
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-sm bg-transparent"
            >
              {selectable.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>To</span>
            <select
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-sm bg-transparent"
            >
              {selectable.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium">
            <span>Amount ({from})</span>
            <input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-sm font-mono-tabular text-right"
              placeholder="10000"
            />
          </label>
          <button
            type="submit"
            disabled={converting}
            className="neo-btn-primary inline-flex items-center justify-center gap-2 rounded-[4px] px-4 py-2 text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            {converting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRightLeft className="h-4 w-4" />}
            Convert
          </button>
        </form>

        {convertError && (
          <p role="alert" className="text-xs text-[#9E4C3C] dark:text-[#E28A79]">
            {convertError}
          </p>
        )}

        {conversion && (
          <div className="space-y-3 rounded-[8px] border border-[#C8A96B]/40 bg-[#FAF7F2]/80 dark:bg-[#241C18]/80 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-mono-tabular text-sm text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                {conversion.inputAmountDecimal} {conversion.fromCurrency} =
              </p>
              <p className="font-mono-tabular text-2xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                {conversion.convertedAmountDecimal} {conversion.toCurrency}
              </p>
            </div>
            <p className="text-xs font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
              Rate: 1 {conversion.fromCurrency} = {conversion.rate.rateDecimal} {conversion.toCurrency}
              {conversion.roundingApplied ? ' · Rounded to target ISO minor unit' : ''}
            </p>
            <MarketAttributionBanner
              attribution={conversion.rate.envelope.attribution}
              freshness={conversion.rate.envelope.freshness}
              dataClassification={conversion.rate.envelope.dataClassification}
              observationTime={conversion.rate.envelope.observationTime}
              retrievedAt={conversion.rate.envelope.retrievedAt}
              staleWarning={conversion.rate.envelope.staleWarning}
            />
          </div>
        )}
      </div>

      {/* Historical Series */}
      <div className="neo-card rounded-[8px] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              Historical Daily Reference Rates ({from}/{to})
            </h3>
            <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
              Retrieve daily central-bank observations (up to 366 days per query).
            </p>
          </div>
          <form onSubmit={(e) => void onLoadHistory(e)} className="flex flex-wrap items-end gap-2">
            <label className="space-y-1 text-xs">
              <span className="block">From</span>
              <input
                type="date"
                value={historyFrom}
                onChange={(e) => setHistoryFrom(e.target.value)}
                className="neo-inset-well rounded-[4px] px-2.5 py-1.5 text-xs font-mono-tabular"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="block">To</span>
              <input
                type="date"
                value={historyTo}
                onChange={(e) => setHistoryTo(e.target.value)}
                className="neo-inset-well rounded-[4px] px-2.5 py-1.5 text-xs font-mono-tabular"
              />
            </label>
            <button
              type="submit"
              disabled={historyLoading}
              className="neo-btn-secondary inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {historyLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Load History
            </button>
          </form>
        </div>

        {historyError && (
          <p role="alert" className="text-xs text-[#9E4C3C] dark:text-[#E28A79]">
            {historyError}
          </p>
        )}

        {history?.summary && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="neo-inset-well rounded-[6px] p-3">
                <p className="text-[#7D622D] dark:text-[#C8A96B]">Period Change</p>
                <p className="font-mono-tabular text-base font-semibold">{history.summary.changePercent}%</p>
              </div>
              <div className="neo-inset-well rounded-[6px] p-3">
                <p className="text-[#7D622D] dark:text-[#C8A96B]">High</p>
                <p className="font-mono-tabular text-base font-semibold">{history.summary.highRate}</p>
              </div>
              <div className="neo-inset-well rounded-[6px] p-3">
                <p className="text-[#7D622D] dark:text-[#C8A96B]">Low</p>
                <p className="font-mono-tabular text-base font-semibold">{history.summary.lowRate}</p>
              </div>
              <div className="neo-inset-well rounded-[6px] p-3">
                <p className="text-[#7D622D] dark:text-[#C8A96B]">Observations</p>
                <p className="font-mono-tabular text-base font-semibold">{history.summary.pointCount}</p>
              </div>
            </div>
            <DataTable
              columns={[
                { key: 'date', header: 'Date', render: (p) => <span className="font-mono-tabular">{p.date}</span> },
                { key: 'rate', header: `${history.base}/${history.quote}`, align: 'right', render: (p) => <span className="font-mono-tabular">{p.rateDecimal}</span> },
              ]}
              rows={history.points.slice(-15).reverse()}
              rowKey={(p) => p.date}
            />
            <MarketAttributionBanner
              attribution={history.attribution}
              freshness={history.freshness}
              dataClassification={history.dataClassification}
              observationTime={`${history.summary.firstDate} to ${history.summary.lastDate}`}
              retrievedAt={history.retrievedAt}
            />
          </div>
        )}
      </div>
    </div>
  );
}
