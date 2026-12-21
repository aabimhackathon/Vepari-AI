import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

interface LayerItem {
  readonly code: string;
  readonly title: string;
  readonly role: string;
  readonly detail: string;
  readonly path: string;
  readonly borderClass: string;
  readonly dark?: boolean;
}

const ARCHITECTURE_LAYERS: readonly LayerItem[] = [
  {
    code: 'STRATUM 01',
    title: 'Operations',
    role: 'Capture',
    detail: 'Orders, procurement, inventory movements, and indexed business documents recorded once.',
    path: '/platform/business-operations',
    borderClass: 'border-t-2 border-t-[#5A6B4F]',
  },
  {
    code: 'STRATUM 02',
    title: 'Finance & Tax',
    role: 'Verify',
    detail: 'Immutable double-entry ledger math, cash visibility, receivable ageing, and GST structure.',
    path: '/platform/accounting',
    borderClass: 'border-t-2 border-t-[#C8A96B]',
  },
  {
    code: 'STRATUM 03',
    title: 'Business Memory',
    role: 'Remember',
    detail: 'Assumptions, milestones, decisions, and history carried forward across every lifecycle stage.',
    path: '/platform/business-memory',
    borderClass: 'border-t-2 border-t-[#C8A96B]',
    dark: true,
  },
  {
    code: 'STRATUM 04',
    title: 'Growth Network',
    role: 'Extend',
    detail: 'Connect, Guidance, Funding, and Business Services drawing cleanly from verified records.',
    path: '/business-growth-network',
    borderClass: 'border-t-2 border-t-[#B45B4A]',
  },
];

interface SpatialRelationshipMapProps {
  readonly compact?: boolean;
}

/**
 * Layered horizontal spatial cutaway diagram illustrating how operational data
 * ascends through verification and memory into external growth opportunities.
 */
export function SpatialRelationshipMap({ compact = false }: SpatialRelationshipMapProps) {
  return (
    <div className="relative space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono-tabular text-[10.5px] tracking-[0.12em] uppercase text-[#C8A96B]">
        <span>Architectural Continuity · Four Coupled Strata</span>
        <span>Operations &rarr; Finance &rarr; Memory &rarr; Network</span>
      </div>

      {/* Stepped overlapping spatial strata planes */}
      <div className={`grid gap-4 ${compact ? 'md:grid-cols-2 lg:grid-cols-4' : 'lg:grid-cols-4 items-stretch'}`}>
        {ARCHITECTURE_LAYERS.map((layer, idx) => (
          <Link
            key={layer.code}
            to={layer.path}
            className={`group relative rounded-[10px] p-6 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1.5 ${layer.borderClass} ${
              layer.dark
                ? 'bg-[#3B2F2A] text-[#FAF7F2] border border-[#C8A96B]/45 shadow-[0_24px_48px_-18px_rgba(0,0,0,0.55)]'
                : 'bg-[#FAF7F2]/92 dark:bg-[#2E241F]/88 text-[#3B2F2A] dark:text-[#F2E8D6] border border-[#C8A96B]/28 shadow-[0_18px_36px_-22px_rgba(0,0,0,0.45)]'
            }`}
            style={
              !compact
                ? { marginTop: `${(idx % 2 === 1 ? 1 : 0) * 18}px` }
                : undefined
            }
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10px] tracking-[0.1em]">
                <span className={layer.dark ? 'text-[#C8A96B]' : 'text-[#7D622D] dark:text-[#C8A96B]'}>
                  {layer.code}
                </span>
                <span className={layer.dark ? 'text-[#F2E8D6]/75' : 'text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75'}>
                  {layer.role}
                </span>
              </div>
              <h3 className={`text-xl font-semibold ${layer.dark ? 'text-[#FAF7F2]' : 'text-[#3B2F2A] dark:text-[#F2E8D6]'}`}>
                {layer.title}
              </h3>
              <p className={`text-sm leading-relaxed ${layer.dark ? 'text-[#F2E8D6]/84' : 'text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80'}`}>
                {layer.detail}
              </p>
            </div>

            <div className="pt-6 flex items-center justify-between">
              <span className={`text-xs font-semibold inline-flex items-center gap-1.5 ${layer.dark ? 'text-[#C8A96B]' : 'text-[#7D622D] dark:text-[#C8A96B]'}`}>
                Explore stratum <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
              {idx < 3 && (
                <span
                  aria-hidden="true"
                  className="hidden lg:inline font-mono-tabular text-xs text-[#C8A96B]"
                >
                  &rarr;
                </span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
