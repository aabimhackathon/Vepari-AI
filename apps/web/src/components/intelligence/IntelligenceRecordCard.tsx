import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Loader2, ShieldAlert } from 'lucide-react';
import {
  analyzeIntelligenceRecord,
  isSafeExternalHttpsUrl,
  type AiIntelligenceAnalysisDto,
  type IntelligenceRecordDto,
} from '../../services/intelligence/intelligenceApiClient.ts';

const CATEGORY_LABELS: Record<string, string> = {
  economy: 'Economy',
  government_and_policy: 'Government & Policy',
  business_and_industry: 'Business & Industry',
  financial_and_regulatory: 'Financial & Regulatory',
  global_developments: 'Global Developments',
};

const VERIFICATION_LABELS: Record<string, string> = {
  officially_confirmed: 'Officially Confirmed',
  reported_reputable: 'Reported (Reputable)',
  proposed_or_consultation: 'Proposed / Consultation',
  preliminary_unverified: 'Preliminary',
  forecast_or_projection: 'Forecast / Projection',
  historical: 'Historical',
};

function formatDateLabel(iso: string | null): string {
  if (!iso) return 'Timestamp omitted by source feed';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function IntelligenceRecordCard({
  record,
  peerCountInGroup = 1,
}: {
  readonly record: IntelligenceRecordDto;
  readonly peerCountInGroup?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AiIntelligenceAnalysisDto | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const toggleDetails = async () => {
    const next = !expanded;
    setExpanded(next);
    if (next && !analysis && !analysisLoading) {
      setAnalysisLoading(true);
      setAnalysisError(null);
      const res = await analyzeIntelligenceRecord(record.id);
      setAnalysisLoading(false);
      if (res.ok && res.data) {
        setAnalysis(res.data);
      } else {
        setAnalysisError(res.error?.message ?? null);
      }
    }
  };

  const categoryLabel = CATEGORY_LABELS[record.category] ?? record.category.replace(/_/g, ' ');
  const verificationLabel =
    VERIFICATION_LABELS[record.verificationStatus] ?? record.verificationStatus.replace(/_/g, ' ');
  const countryLabel =
    record.countryNames.length > 0 ? record.countryNames.slice(0, 3).join(', ') : record.region;
  const externalUrl = isSafeExternalHttpsUrl(record.sourceUrl)
    ? record.sourceUrl
    : isSafeExternalHttpsUrl(record.officialSourceUrl)
      ? record.officialSourceUrl
      : null;

  return (
    <article className="neo-card rounded-[8px] p-5 space-y-3">
      {/* Unboxed typographic metadata row — zero static pill clutter */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-mono-tabular uppercase tracking-[0.06em] text-[#7D622D] dark:text-[#C8A96B]">
        <span>
          {categoryLabel} &middot; {countryLabel} &middot; {verificationLabel}
          {record.importance === 'high' ? ' · High Priority' : ''}
        </span>
        <span className="text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65">
          {formatDateLabel(record.publishedAt)}
        </span>
      </div>

      <h3 className="text-base sm:text-lg font-semibold leading-snug text-[#3B2F2A] dark:text-[#FAF7F2]">
        {record.headline}
      </h3>

      {record.summary && (
        <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
          {record.summary}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#3B2F2A]/72 dark:text-[#F2E8D6]/72 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14">
        <div className="space-y-0.5 min-w-0">
          <p className="font-medium text-[#3B2F2A]/90 dark:text-[#F2E8D6]/90 truncate">
            {record.attribution.attributionText}
          </p>
          <p className="text-[11px] font-mono-tabular text-[#3B2F2A]/60 dark:text-[#F2E8D6]/60">
            Language: {record.language.toUpperCase()} &middot; Nature: {record.recordNature.replace(/_/g, ' ')}
            {peerCountInGroup > 1 ? ` · ${peerCountInGroup} publisher reports grouped` : ''}
            {record.freshness === 'stale' ? ' · Cached fallback' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void toggleDetails()}
            aria-expanded={expanded}
            className="neo-btn-secondary inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            Business Impact
          </button>

          {externalUrl && (
            <a
              href={externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="neo-btn-primary inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
            >
              Read Original
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      {expanded && (
        <div className="pt-3 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/15 space-y-3 text-xs">
          {analysisLoading && (
            <div className="flex items-center gap-2 text-[#7D622D] dark:text-[#C8A96B]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Preparing structured source-grounded brief…</span>
            </div>
          )}

          {analysis && (
            <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
              {analysis.aiGeneratedLabel} &middot; Generative AI inactive (deterministic extraction)
            </p>
          )}

          {analysisError && (
            <p className="flex items-center gap-1.5 text-[#9E4C3C] dark:text-[#E28A79]">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>{analysisError} — showing record-embedded briefing below.</span>
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">Confirmed Source Facts</p>
              <ul className="space-y-1 text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 list-disc pl-4">
                {(analysis?.businessImpact.confirmedFacts ?? record.businessRelevance.confirmedFacts).map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">Reasonable Implications</p>
              <ul className="space-y-1 text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 list-disc pl-4">
                {(
                  analysis?.businessImpact.reasonableImplications ??
                  record.businessRelevance.reasonableImplications
                ).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">Unknowns & Conditions</p>
              <ul className="space-y-1 text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 list-disc pl-4">
                {(
                  analysis?.businessImpact.unknownsAndConditions ??
                  record.businessRelevance.unknownsAndConditions
                ).map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </div>
          </div>

          <p className="text-[11px] text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65 italic">
            {record.businessRelevance.disclaimer}
          </p>
        </div>
      )}
    </article>
  );
}
