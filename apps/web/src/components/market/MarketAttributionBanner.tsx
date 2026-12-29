import { AlertTriangle, ExternalLink } from 'lucide-react';
import {
  isSafeExternalHttpsUrl,
  type MarketClassification,
  type MarketFreshness,
  type ProviderAttributionDto,
} from '../../services/market/marketApiClient.ts';
import { StatusBadge, type BadgeTone } from '../workspace/WorkspacePrimitives.tsx';

function freshnessTone(freshness: MarketFreshness): BadgeTone {
  if (freshness === 'fresh') return 'olive';
  if (freshness === 'stale') return 'bronze';
  return 'terracotta';
}

function classificationLabel(classification: MarketClassification): string {
  switch (classification) {
    case 'reference_rate':
      return 'REFERENCE RATE';
    case 'derived_cross_rate':
      return 'DERIVED CROSS-RATE';
    case 'indicative_rate':
      return 'INDICATIVE RATE';
    case 'market_quote':
      return 'MARKET QUOTE';
    case 'delayed_quote':
      return 'DELAYED QUOTE';
    case 'end_of_day':
      return 'END OF DAY';
  }
}

export function MarketAttributionBanner({
  attribution,
  freshness,
  dataClassification,
  observationTime,
  retrievedAt,
  staleWarning,
}: {
  readonly attribution: ProviderAttributionDto;
  readonly freshness: MarketFreshness;
  readonly dataClassification: MarketClassification;
  readonly observationTime: string;
  readonly retrievedAt: string;
  readonly staleWarning?: string | null;
}) {
  const safeUrl = isSafeExternalHttpsUrl(attribution.url) ? attribution.url : null;

  return (
    <div className="space-y-2 rounded-[8px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/18 bg-[#F2E8D6]/45 dark:bg-[#261E1A]/75 p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge label={classificationLabel(dataClassification)} tone="neutral" />
          <StatusBadge label={freshness} tone={freshnessTone(freshness)} />
          <span className="font-mono-tabular text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Obs: {observationTime}
          </span>
          <span className="font-mono-tabular text-[11px] text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65">
            Fetched: {retrievedAt.replace('T', ' ').slice(0, 19)}Z
          </span>
        </div>
        {safeUrl && (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline"
          >
            Source Terms <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      <p className="text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 leading-relaxed">
        <strong className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
          {attribution.providerName}:
        </strong>{' '}
        {attribution.text}
        {attribution.modificationNotice && (
          <span className="block mt-1 text-[#6B5324] dark:text-[#E5CCA0]">
            Note: {attribution.modificationNotice}
          </span>
        )}
      </p>

      {staleWarning && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[4px] border border-[#C8A96B]/50 bg-[#C8A96B]/14 px-2.5 py-2 text-[#6B5324] dark:text-[#E5CCA0]"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>{staleWarning}</span>
        </div>
      )}
    </div>
  );
}
