import { ArrowRight, ExternalLink, Info, Layers, ShieldAlert } from 'lucide-react';
import { EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';
import type { TaxonomyNodeDetailsDto } from '../../services/taxonomy/taxonomyApiClient.ts';

export function ClassificationDetailPanel({
  details,
  loading,
  onSelectNode,
  onAssignToBusiness,
}: {
  readonly details: TaxonomyNodeDetailsDto | null;
  readonly loading: boolean;
  readonly onSelectNode: (idOrCode: string) => void;
  readonly onAssignToBusiness: (nodeId: string) => void;
}) {
  if (loading) {
    return (
      <div className="neo-inset-well rounded-[8px] p-8 text-center text-sm text-[#7D622D] dark:text-[#C8A96B]">
        Loading canonical classification record…
      </div>
    );
  }

  if (!details) {
    return (
      <EmptyStateCard
        icon={<Layers className="h-5 w-5" />}
        title="Select a classification node"
        description="Choose any sector, industry, business activity, or product node from the directory or explorer to inspect its full 7-level hierarchy, localized naming, linked goods/services, and cross-standard mappings."
      />
    );
  }

  const { node, localizedLabel, hierarchyPath, children, relatedActivities, relatedProductsServices, externalMappings, countryExtensions, lifecycle } = details;

  return (
    <div className="space-y-6">
      {/* Header block */}
      <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#241C18] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tabular text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B]">
                {node.code}
              </span>
              <StatusBadge label={`Level ${node.level} · ${node.levelName}`} tone="bronze" />
              <StatusBadge label={node.macroSectorTier} tone="neutral" />
              <StatusBadge label={node.status} />
            </div>
            <h2 className="text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              {node.canonicalName}
            </h2>
            {localizedLabel.languageCode !== 'en-IN' && (
              <p className="text-sm text-[#7D622D] dark:text-[#C8A96B]">
                {localizedLabel.label}
                {localizedLabel.transliteration ? ` (${localizedLabel.transliteration})` : ''} ·{' '}
                <span className="font-mono-tabular text-[11px] uppercase">
                  {localizedLabel.status.replace(/_/g, ' ')}
                </span>
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={node.status === 'retired'}
            onClick={() => onAssignToBusiness(node.id)}
            className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] disabled:opacity-50 cursor-pointer shrink-0"
          >
            Assign to Active Business
          </button>
        </div>

        <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
          {node.description}
        </p>

        {lifecycle.isDeprecatedOrRetired && (
          <div className="rounded-[6px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 p-3.5 text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-[#8C3F31] dark:text-[#F0ADA0]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Lifecycle Notice ({node.status.toUpperCase()})</span>
            </div>
            {node.deprecationNote && (
              <p className="text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">{node.deprecationNote}</p>
            )}
            {lifecycle.activeReplacement && (
              <button
                type="button"
                onClick={() => onSelectNode(lifecycle.activeReplacement!.id)}
                className="inline-flex items-center gap-1.5 font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline cursor-pointer"
              >
                Inspect active replacement: {lifecycle.activeReplacement.canonicalName} (
                {lifecycle.activeReplacement.code})
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Ancestor breadcrumb */}
        <div className="pt-2 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/12 space-y-1.5">
          <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            7-Level Canonical Ancestor Path
          </p>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {hierarchyPath.map((step, idx) => (
              <span key={step.id} className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectNode(step.id)}
                  className={`rounded-[4px] px-2 py-0.5 border text-left transition-colors cursor-pointer ${
                    step.id === node.id
                      ? 'border-[#C8A96B] bg-[#F2E8D6] dark:bg-[#3B221E] font-semibold'
                      : 'border-[#3B2F2A]/12 dark:border-[#F2E8D6]/14 hover:border-[#C8A96B]/60'
                  }`}
                >
                  <span className="font-mono-tabular text-[10px] opacity-75 mr-1">L{step.level}</span>
                  {step.canonicalName}
                </button>
                {idx < hierarchyPath.length - 1 && (
                  <span className="text-[#3B2F2A]/40 dark:text-[#F2E8D6]/40">&rarr;</span>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Metadata row */}
        <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/12 text-xs">
          <div>
            <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
              Operating Modes
            </p>
            <p className="mt-1 text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
              {node.enterpriseModes.map((m) => m.replace(/_/g, ' ')).join(', ')}
            </p>
          </div>
          <div>
            <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
              Country Applicability
            </p>
            <p className="mt-1 text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
              {node.countryApplicability === 'global'
                ? 'Global (India & International)'
                : node.countryApplicability.join(', ')}
            </p>
          </div>
          <div>
            <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
              Dataset Version & Effective
            </p>
            <p className="mt-1 font-mono-tabular text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
              v{node.version} · {node.effectiveDate}
            </p>
          </div>
        </div>
      </div>

      {/* Child Sub-nodes */}
      {children.length > 0 && (
        <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/70 dark:bg-[#241C18]/70 p-4 space-y-3">
          <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Direct Child Nodes ({children.length})
          </p>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {children.map(({ node: child, localizedLabel: childLoc }) => (
              <button
                key={child.id}
                type="button"
                onClick={() => onSelectNode(child.id)}
                className="text-left rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/14 p-3 hover:border-[#C8A96B] transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                    {child.code}
                  </span>
                  <span className="text-[10px] font-mono-tabular uppercase opacity-70">
                    L{child.level}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {child.canonicalName}
                </p>
                {childLoc.languageCode !== 'en-IN' && childLoc.status !== 'english_fallback' && (
                  <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">{childLoc.label}</p>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Cross-Standard Mappings */}
      <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/70 dark:bg-[#241C18]/70 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            International & National Standard Crosswalks ({externalMappings.length})
          </p>
          <span className="text-[11px] text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65">
            Structural references & proprietary gates
          </span>
        </div>
        {externalMappings.length === 0 ? (
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            No direct mapping record pinned at this node level; check parent sector or full MoSPI/UNSD tables when imported.
          </p>
        ) : (
          <div className="divide-y divide-[#3B2F2A]/10 dark:divide-[#F2E8D6]/10">
            {externalMappings.map((m) => (
              <div key={m.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                      {m.targetStandard} · {m.targetCode}
                    </span>
                    <StatusBadge label={m.relationship} tone="neutral" />
                    <StatusBadge
                      label={m.verificationStatus}
                      tone={m.verificationStatus === 'proprietary_license_required' ? 'terracotta' : 'olive'}
                    />
                  </div>
                  {m.targetTitle && (
                    <p className="font-medium text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                      {m.targetTitle}
                    </p>
                  )}
                  <p className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">{m.notes}</p>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B] shrink-0">
                  {m.targetVersion}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Linked Products & Services + Local Country Extensions */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/70 dark:bg-[#241C18]/70 p-4 space-y-3">
          <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Linked Products & Services ({relatedProductsServices.length})
          </p>
          {relatedProductsServices.length === 0 ? (
            <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
              Products and services are maintained in the separate Product & Service Directory.
            </p>
          ) : (
            <div className="space-y-2.5">
              {relatedProductsServices.map((ps) => (
                <div
                  key={ps.id}
                  className="border-b last:border-b-0 border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pb-2.5 last:pb-0 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                      {ps.name}
                    </span>
                    <StatusBadge label={ps.kind} tone={ps.kind === 'product' ? 'bronze' : 'olive'} />
                  </div>
                  <p className="text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">{ps.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/70 dark:bg-[#241C18]/70 p-4 space-y-3">
          <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Country & Local Terminology ({countryExtensions.length})
          </p>
          {countryExtensions.length === 0 ? (
            <div className="flex items-start gap-2 text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#7D622D] dark:text-[#C8A96B]" />
              <span>
                Select a leaf Level 5 Business Activity node (e.g. Kirana, Home Tiffin, Handloom, Software SaaS) to inspect regional MSME naming and official registry notes.
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              {countryExtensions.map((ext) => (
                <div key={ext.id} className="space-y-1 text-xs border-b last:border-b-0 border-[#3B2F2A]/10 pb-2.5 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                      {ext.countryName} ({ext.countryCode})
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                      {ext.nationalStandardReference}
                    </span>
                  </div>
                  <p className="text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                    Local terms: {ext.localTerminology.join(', ')}
                  </p>
                  <p className="text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">{ext.nationalCodeNote}</p>
                  {ext.officialPortalReference && (
                    <a
                      href={ext.officialPortalReference}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#7D622D] dark:text-[#C8A96B] hover:underline font-medium"
                    >
                      Official Reference Portal <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Related Business Activities */}
      {relatedActivities.length > 0 && (
        <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/70 dark:bg-[#241C18]/70 p-4 space-y-2.5">
          <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Related Activities
          </p>
          <div className="flex flex-wrap gap-2">
            {relatedActivities.map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => onSelectNode(rel.id)}
                className="rounded-[4px] border border-[#3B2F2A]/15 dark:border-[#C8A96B]/25 px-3 py-1.5 text-xs hover:border-[#C8A96B] transition-colors cursor-pointer"
              >
                <span className="font-mono-tabular text-[10px] text-[#7D622D] dark:text-[#C8A96B] mr-1.5">
                  {rel.code}
                </span>
                {rel.canonicalName}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
