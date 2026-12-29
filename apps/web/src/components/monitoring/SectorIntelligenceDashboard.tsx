import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Loader2, PlayCircle } from 'lucide-react';
import type {
  EvaluatedIntelligenceItemDto,
  SectorGroupDto,
} from '../../services/monitoring/monitoringApiClient.ts';
import {
  fetchSectorDashboard,
  isSafeExternalHttpsUrl,
  triggerMonitoringEvaluation,
} from '../../services/monitoring/monitoringApiClient.ts';
import { EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

interface Props {
  readonly businessId: string;
  readonly primarySector: string;
  readonly sectors: readonly SectorGroupDto[];
  readonly onEvaluated: () => void;
}

export function SectorIntelligenceDashboard({
  businessId,
  primarySector,
  sectors,
  onEvaluated,
}: Props) {
  const [selectedSector, setSelectedSector] = useState(primarySector);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evalMessage, setEvalMessage] = useState<string | null>(null);
  const [items, setItems] = useState<readonly EvaluatedIntelligenceItemDto[]>([]);
  const [stale, setStale] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchSectorDashboard(businessId, selectedSector);
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error?.message ?? 'Unable to evaluate sector intelligence.');
      setItems([]);
      return;
    }
    setItems(res.data.items);
    setStale(res.data.stale);
  }, [businessId, selectedSector]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleRunEvaluation() {
    setEvaluating(true);
    setError(null);
    setEvalMessage(null);
    const res = await triggerMonitoringEvaluation(businessId);
    setEvaluating(false);
    if (!res.ok || !res.data) {
      setError(res.error?.message ?? 'Unable to execute monitoring rules.');
      return;
    }
    const s = res.data.summary;
    setEvalMessage(
      `Evaluated ${s.recordsInspected} live records: ${s.recordsMatched} matched, ${s.notificationsCreated} alerts created, ${s.duplicatesSuppressed} duplicates suppressed, ${s.cooldownSuppressed} in cooldown.`,
    );
    onEvaluated();
  }

  function bandTone(band: string): 'olive' | 'bronze' | 'terracotta' | 'neutral' {
    if (band === 'highly_relevant') return 'olive';
    if (band === 'relevant' || band === 'potentially_relevant') return 'bronze';
    return 'neutral';
  }

  return (
    <div className="space-y-5">
      <div className="neo-card rounded-[8px] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              Sector Relevance Analysis
            </h2>
            <StatusBadge
              label={stale ? 'CACHED STALE SOURCE' : 'EXPLAINABLE SCORING'}
              tone={stale ? 'bronze' : 'olive'}
            />
          </div>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Transparent 10-factor evaluation over live Phase 03 economic, policy, and global trade feeds.
            Switch sectors below or run monitoring rules to generate personalised alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Inspect broad sector"
            value={selectedSector}
            onChange={(e) => setSelectedSector(e.target.value)}
            className="neo-inset-well rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
          >
            {sectors.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={evaluating}
            onClick={() => void handleRunEvaluation()}
            className="neo-btn-primary inline-flex items-center gap-1.5 rounded-[4px] px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {evaluating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <PlayCircle className="h-3.5 w-3.5" />
            )}
            Evaluate Monitoring Rules
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">
          {error}
        </div>
      )}
      {evalMessage && (
        <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-xs text-[#3F4D36] dark:text-[#C5D8B7]">
          {evalMessage}
        </div>
      )}

      {loading ? (
        <div className="neo-inset-well rounded-[8px] p-10 flex items-center justify-center gap-2 text-sm text-[#7D622D] dark:text-[#C8A96B]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Scoring intelligence stream against sector profile…</span>
        </div>
      ) : items.length === 0 ? (
        <EmptyStateCard
          title="No Live Records Returned"
          description="Verify Phase 03 upstream feed availability or broaden your Business Intelligence Profile."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const safeUrl = isSafeExternalHttpsUrl(item.officialSourceUrl ?? item.sourceUrl)
              ? (item.officialSourceUrl ?? item.sourceUrl)
              : null;
            return (
              <div key={item.recordId} className="neo-card rounded-[8px] p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={`${item.relevance.overallScore}/100 · ${item.relevance.band.replace(/_/g, ' ').toUpperCase()}`}
                        tone={bandTone(item.relevance.band)}
                      />
                      <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                        {item.sourceName} &middot; {item.countryCodes.join(', ') || 'Global'}
                        {item.publishedAt ? ` · ${item.publishedAt.slice(0, 10)}` : ''}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                      {item.headline}
                    </h3>
                  </div>

                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="neo-btn-secondary inline-flex items-center gap-1 rounded-[4px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      Official Source
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                {item.summary && (
                  <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                    {item.summary}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="neo-inset-well rounded-[6px] p-3 space-y-1">
                    <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                      Why This Matched
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                      {item.relevance.explanationReasons.map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="neo-inset-well rounded-[6px] p-3 space-y-1">
                    <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                      Score Factors &amp; Verification Notes
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                      Geo {item.relevance.factorBreakdown.geographicScore} &middot; Sector{' '}
                      {item.relevance.factorBreakdown.sectorScore} &middot; Policy{' '}
                      {item.relevance.factorBreakdown.policyScore} &middot; Source{' '}
                      {item.relevance.factorBreakdown.sourceReliabilityScore}
                    </p>
                    {item.relevance.confidenceLimitations.length > 0 && (
                      <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                        {item.relevance.confidenceLimitations[0]}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
