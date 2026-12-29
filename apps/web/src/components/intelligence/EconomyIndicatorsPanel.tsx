import { useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import {
  fetchCountryIndicators,
  isSafeExternalHttpsUrl,
  type CountryOptionDto,
  type EconomicIndicatorDto,
} from '../../services/intelligence/intelligenceApiClient.ts';
import { EmptyStateCard } from '../workspace/WorkspacePrimitives.tsx';

function formatMetricValue(val: string | null, unit: string): string {
  if (val === null) return 'Not published';
  const num = Number(val);
  if (!Number.isFinite(num)) return `${val} ${unit}`;
  if (Math.abs(num) >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}B (${unit})`;
  }
  return `${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${unit}`;
}

function IndicatorSparkline({
  points,
}: {
  readonly points: readonly { readonly period: string; readonly valueDecimal: string; readonly isForecast: boolean }[];
}) {
  const numeric = points
    .map((p) => ({ period: p.period, value: Number(p.valueDecimal), isForecast: p.isForecast }))
    .filter((p) => Number.isFinite(p.value));
  if (numeric.length < 2) return null;

  const min = Math.min(...numeric.map((p) => p.value));
  const max = Math.max(...numeric.map((p) => p.value));
  const span = max - min || 1;
  const width = 220;
  const height = 44;

  const coords = numeric.map((pt, i) => {
    const x = (i / (numeric.length - 1)) * (width - 8) + 4;
    const y = height - 6 - ((pt.value - min) / span) * (height - 12);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <div className="pt-1">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-11 overflow-visible"
        role="img"
        aria-label={`Trend from ${numeric[0].period} to ${numeric[numeric.length - 1].period}`}
      >
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="text-[#7D622D] dark:text-[#C8A96B]"
          points={coords.join(' ')}
        />
      </svg>
      <div className="flex justify-between text-[10px] font-mono-tabular text-[#3B2F2A]/60 dark:text-[#F2E8D6]/60">
        <span>{numeric[0].period}</span>
        <span>{numeric[numeric.length - 1].period}</span>
      </div>
    </div>
  );
}

export function EconomyIndicatorsPanel({
  initialIndiaIndicators,
  initialGlobalIndicators,
  countries,
}: {
  readonly initialIndiaIndicators: readonly EconomicIndicatorDto[];
  readonly initialGlobalIndicators: readonly EconomicIndicatorDto[];
  readonly countries: readonly CountryOptionDto[];
}) {
  const [selectedCountry, setSelectedCountry] = useState<string>('IN');
  const [selectedCountryName, setSelectedCountryName] = useState<string>('India');
  const [customIndicators, setCustomIndicators] = useState<readonly EconomicIndicatorDto[] | null>(null);
  const [loadingCountry, setLoadingCountry] = useState(false);
  const [countryError, setCountryError] = useState<string | null>(null);

  const handleCountryChange = async (code: string) => {
    setSelectedCountry(code);
    setCountryError(null);
    if (code === 'IN') {
      setSelectedCountryName('India');
      setCustomIndicators(null);
      return;
    }
    if (code === 'WLD') {
      setSelectedCountryName('World / Global');
      setCustomIndicators(initialGlobalIndicators);
      return;
    }
    setLoadingCountry(true);
    const res = await fetchCountryIndicators(code);
    setLoadingCountry(false);
    if (res.ok && res.data) {
      setSelectedCountryName(res.data.country.name);
      setCustomIndicators(res.data.indicators);
    } else {
      setCountryError(res.error?.message ?? 'Unable to load country indicators.');
    }
  };

  const displayedIndicators =
    selectedCountry === 'IN' && customIndicators === null
      ? initialIndiaIndicators
      : customIndicators ?? [];

  return (
    <div className="space-y-6">
      <div className="neo-card rounded-[8px] p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Official Economic Indicators &amp; Historical Series
          </h2>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 max-w-2xl">
            Live India indicators from MoSPI eSankhyiki (CPI/WPI) and World Bank Open Data, plus global benchmarks across all registered countries. Original units, observation periods, and revision states are preserved verbatim.
          </p>
        </div>

        <div className="w-full sm:w-64 space-y-1 shrink-0">
          <label
            htmlFor="intel-economy-country"
            className="block text-[11px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]"
          >
            Select Country / Economy
          </label>
          <select
            id="intel-economy-country"
            value={selectedCountry}
            onChange={(e) => void handleCountryChange(e.target.value)}
            className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs font-medium text-[#3B2F2A] dark:text-[#F2E8D6] focus:outline-none focus:ring-2 focus:ring-[#C8A96B]"
          >
            <option value="IN">IN — India (MoSPI + World Bank)</option>
            <option value="WLD">WLD — World / Global Benchmark</option>
            {countries
              .filter((c) => c.alpha2 !== 'IN' && c.alpha2 !== 'WLD')
              .map((c) => (
                <option key={c.alpha2} value={c.alpha2}>
                  {c.alpha2} — {c.name}
                </option>
              ))}
          </select>
        </div>
      </div>

      {loadingCountry ? (
        <div className="neo-inset-well rounded-[8px] p-10 flex items-center justify-center gap-2 text-sm text-[#7D622D] dark:text-[#C8A96B]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Fetching official series for {selectedCountry}…</span>
        </div>
      ) : countryError ? (
        <EmptyStateCard title="Indicator Series Unavailable" description={countryError} />
      ) : displayedIndicators.length === 0 ? (
        <EmptyStateCard
          title={`No Live Series Published for ${selectedCountryName}`}
          description="No non-null observations were returned by the active official statistical API for this economy."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedIndicators.map((ind) => (
            <div key={ind.id} className="neo-card rounded-[8px] p-5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <p className="text-[11px] font-mono-tabular uppercase tracking-[0.06em] text-[#7D622D] dark:text-[#C8A96B]">
                  {ind.countryCode} &middot; {ind.frequency} &middot;{' '}
                  {ind.isForecastSeries ? 'FORECAST SERIES' : `ACTUAL (${ind.revisionStatus.toUpperCase()})`}
                </p>
                <h3 className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {ind.indicatorName}
                </h3>
                <p className="text-2xl font-semibold font-mono-tabular text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {formatMetricValue(ind.actualValueDecimal ?? ind.forecastValueDecimal, ind.unit)}
                </p>
                <p className="text-xs font-mono-tabular text-[#3B2F2A]/72 dark:text-[#F2E8D6]/72">
                  Period: {ind.observationPeriod}
                  {ind.previousValueDecimal !== null
                    ? ` · Prev: ${formatMetricValue(ind.previousValueDecimal, ind.unit)}`
                    : ''}
                </p>
              </div>

              <IndicatorSparkline points={ind.history} />

              <div className="pt-2 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/12 flex items-center justify-between gap-2 text-[11px] text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                <span className="truncate">{ind.sourceName}</span>
                {isSafeExternalHttpsUrl(ind.sourceUrl) && (
                  <a
                    href={ind.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#7D622D] dark:text-[#C8A96B] hover:underline shrink-0"
                  >
                    Source <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
