import { ExternalLink } from 'lucide-react';
import {
  isSafeExternalHttpsUrl,
  type IntelligenceProviderDto,
  type ProviderHealthDto,
} from '../../services/intelligence/intelligenceApiClient.ts';
import { DataTable, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

function statusToTone(status: IntelligenceProviderDto['integrationStatus']): 'olive' | 'bronze' | 'terracotta' {
  if (status === 'ACTIVE') return 'olive';
  if (status === 'ACTIVE_WITH_LIMITATIONS' || status === 'REQUIRES_CREDENTIALS') return 'bronze';
  return 'terracotta';
}

export function SourceTransparencyPanel({
  providers,
  health,
}: {
  readonly providers: readonly IntelligenceProviderDto[];
  readonly health: readonly ProviderHealthDto[];
}) {
  const healthMap = new Map(health.map((h) => [h.providerId, h]));

  return (
    <div className="neo-card rounded-[8px] p-5 space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
          Intelligence Provider Register, Licensing &amp; Source Reliability
        </h2>
        <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 max-w-3xl">
          Every external economic, government, central-bank, and business-news source is documented honestly with verification status, commercial licence terms, known feed limitations, and required credentials or permissions.
        </p>
      </div>

      <DataTable
        columns={[
          {
            key: 'source',
            header: 'Source & Scope',
            render: (p: IntelligenceProviderDto) => (
              <div className="space-y-0.5 max-w-xs">
                <p className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">{p.name}</p>
                <p className="text-[11px] font-mono-tabular uppercase text-[#7D622D] dark:text-[#C8A96B]">
                  {p.countryOrRegion} &middot; {p.id}
                </p>
                <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">{p.dataSupplied}</p>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Verification State',
            render: (p) => {
              const h = healthMap.get(p.id);
              return (
                <div className="space-y-1">
                  <StatusBadge label={p.integrationStatus} tone={statusToTone(p.integrationStatus)} />
                  <p className="text-[11px] font-mono-tabular text-[#3B2F2A]/68 dark:text-[#F2E8D6]/68">
                    Circuit: {h?.circuitState ?? 'closed'} · Hits: {h?.cacheHits ?? 0}
                  </p>
                </div>
              );
            },
          },
          {
            key: 'licence',
            header: 'Licensing & Limitations',
            render: (p) => (
              <div className="space-y-1 max-w-xs text-xs">
                <p className="font-medium text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {p.commercialUseAllowed ? 'Commercial Permitted' : 'Restricted / Approval Req.'} (
                  {p.commercialLicenceStatus.replace(/_/g, ' ')})
                </p>
                <p className="text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">{p.knownLimitations}</p>
              </div>
            ),
          },
          {
            key: 'action',
            header: 'Attribution & Required Action',
            render: (p) => (
              <div className="space-y-1 max-w-sm text-xs">
                <p className="text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">{p.attributionRequirements}</p>
                {p.requiredUserAction !== 'None required.' && (
                  <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                    Action: {p.requiredUserAction}
                  </p>
                )}
                {isSafeExternalHttpsUrl(p.officialSourceUrl) && (
                  <a
                    href={p.officialSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                  >
                    Official Terms / Portal <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ),
          },
        ]}
        rows={providers}
        rowKey={(p) => p.id}
      />
    </div>
  );
}
