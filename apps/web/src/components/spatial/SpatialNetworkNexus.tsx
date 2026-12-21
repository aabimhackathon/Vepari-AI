import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

interface PillarSpec {
  readonly index: string;
  readonly title: string;
  readonly path: string;
  readonly summary: string;
  readonly items: string;
  readonly borderAccent: string;
  readonly textAccent: string;
}

const PILLARS: readonly PillarSpec[] = [
  {
    index: '01',
    title: 'Connect',
    path: '/business-growth-network/connect',
    summary:
      'Suppliers, buyers, partners, and business networks structured around transparent verification tiers—not unvetted directories.',
    items: 'Buyers · Suppliers · Partners · Collaboration',
    borderAccent: 'border-t-2 border-t-[#5A6B4F]',
    textAccent: 'text-[#5A6B4F] dark:text-[#A8BC9B]',
  },
  {
    index: '02',
    title: 'Guidance',
    path: '/business-growth-network/guidance',
    summary:
      'Mentorship, advisory expertise, and structured action plans informed directly by your business context rather than generic checklists.',
    items: 'Mentors · Specialists · Action Plans',
    borderAccent: 'border-t-2 border-t-[#7D622D]',
    textAccent: 'text-[#7D622D] dark:text-[#C8A96B]',
  },
  {
    index: '03',
    title: 'Funding',
    path: '/business-growth-network/funding',
    summary:
      'Capital readiness preparation, government schemes, loans, and investor discovery—never guaranteeing approvals or eligibility.',
    items: 'Readiness · Schemes · Loans · Discovery',
    borderAccent: 'border-t-2 border-t-[#C8A96B]',
    textAccent: 'text-[#7D622D] dark:text-[#C8A96B]',
  },
  {
    index: '04',
    title: 'Business Services',
    path: '/business-growth-network/business-services',
    summary:
      'Entity formation, registration checklists, licences, documentation hygiene, and qualified professional service discovery.',
    items: 'Formation · Licences · Compliance',
    borderAccent: 'border-t-2 border-t-[#B45B4A]',
    textAccent: 'text-[#9E4C3C] dark:text-[#E28A79]',
  },
];

/**
 * Spatial mosaic showing the four Business Growth Network pillars arranged
 * around a recessed Espresso operating core nexus instead of four uniform cards.
 */
export function SpatialNetworkNexus() {
  return (
    <div className="relative">
      <div className="grid gap-4 lg:grid-cols-12 items-stretch">
        {/* Top-left wide frosted pillar */}
        <Link
          to={PILLARS[0].path}
          className={`group lg:col-span-7 rounded-[10px] spatial-glass-panel spatial-interactive p-7 sm:p-9 flex flex-col justify-between min-h-[220px] ${PILLARS[0].borderAccent}`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className={`font-mono-tabular text-[10.5px] tracking-[0.12em] uppercase ${PILLARS[0].textAccent}`}>
                Pillar {PILLARS[0].index}
              </span>
              <span className="font-mono-tabular text-[10px] text-[#3B2F2A]/62 dark:text-[#F2E8D6]/62">
                {PILLARS[0].items}
              </span>
            </div>
            <h3 className="text-3xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              {PILLARS[0].title}
            </h3>
            <p className="text-[15px] leading-[1.72] text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 max-w-lg">
              {PILLARS[0].summary}
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold pt-6 ${PILLARS[0].textAccent}`}>
            Explore Connect <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </Link>

        {/* Top-right narrow pillar */}
        <Link
          to={PILLARS[1].path}
          className={`group lg:col-span-5 rounded-[10px] spatial-parchment spatial-interactive p-7 flex flex-col justify-between min-h-[220px] ${PILLARS[1].borderAccent}`}
        >
          <div className="space-y-3">
            <span className={`font-mono-tabular text-[10.5px] tracking-[0.12em] uppercase ${PILLARS[1].textAccent}`}>
              Pillar {PILLARS[1].index}
            </span>
            <h3 className="text-2xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              {PILLARS[1].title}
            </h3>
            <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
              {PILLARS[1].summary}
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold pt-6 ${PILLARS[1].textAccent}`}>
            Explore Guidance <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </Link>

        {/* Center-left narrow pillar */}
        <Link
          to={PILLARS[2].path}
          className={`group lg:col-span-4 rounded-[10px] spatial-glass-panel spatial-interactive p-7 flex flex-col justify-between min-h-[220px] ${PILLARS[2].borderAccent}`}
        >
          <div className="space-y-3">
            <span className={`font-mono-tabular text-[10.5px] tracking-[0.12em] uppercase ${PILLARS[2].textAccent}`}>
              Pillar {PILLARS[2].index}
            </span>
            <h3 className="text-2xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              {PILLARS[2].title}
            </h3>
            <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
              {PILLARS[2].summary}
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold pt-6 ${PILLARS[2].textAccent}`}>
            Explore Funding <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </Link>

        {/* Center Espresso Operating Core Nexus bridging all 4 pillars */}
        <Link
          to="/platform"
          className="group lg:col-span-4 rounded-[10px] spatial-monolith p-7 flex flex-col justify-between min-h-[220px] transition-transform duration-200 hover:-translate-y-1"
        >
          <div className="space-y-2.5">
            <span className="font-mono-tabular text-[10px] tracking-[0.14em] uppercase text-[#C8A96B]">
              Shared Foundation
            </span>
            <h3 className="font-wordmark text-lg tracking-[0.1em] text-[#FAF7F2]">
              VEPARI AI Core
            </h3>
            <p className="text-xs leading-relaxed text-[#F2E8D6]/82">
              Every pillar connects back to one company ledger and Business Memory—never four disconnected listings.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8A96B] pt-5">
            Inspect Operating Core <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </Link>

        {/* Lower-right pillar */}
        <Link
          to={PILLARS[3].path}
          className={`group lg:col-span-4 rounded-[10px] spatial-parchment spatial-interactive p-7 flex flex-col justify-between min-h-[220px] ${PILLARS[3].borderAccent}`}
        >
          <div className="space-y-3">
            <span className={`font-mono-tabular text-[10.5px] tracking-[0.12em] uppercase ${PILLARS[3].textAccent}`}>
              Pillar {PILLARS[3].index}
            </span>
            <h3 className="text-2xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              {PILLARS[3].title}
            </h3>
            <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
              {PILLARS[3].summary}
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold pt-6 ${PILLARS[3].textAccent}`}>
            Explore Business Services <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </Link>
      </div>
    </div>
  );
}
