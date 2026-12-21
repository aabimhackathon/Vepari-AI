import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

interface SpatialNode {
  readonly id: string;
  readonly index: string;
  readonly title: string;
  readonly layerLabel: string;
  readonly path: string;
  readonly summary: string;
  readonly accentHex: string;
  readonly darkTextOnLight: string;
  readonly linksTo: readonly string[];
  readonly dark?: boolean;
}

const ECOSYSTEM_NODES: readonly SpatialNode[] = [
  {
    id: 'ai-cofounder',
    index: '01',
    title: 'AI Co-Founder',
    layerLabel: 'Intelligence Layer',
    path: '/platform/ai-co-founder',
    summary:
      'Explains financial, operational, and statutory context in plain regional language—always grounded in deterministic records and human approval.',
    accentHex: '#C8A96B',
    darkTextOnLight: '#7D622D',
    linksTo: ['business-memory', 'financial-intel', 'credit-intel'],
  },
  {
    id: 'business-memory',
    index: '02',
    title: 'Business Memory',
    layerLabel: 'Persistent Core',
    path: '/platform/business-memory',
    summary:
      'Carries founding assumptions, decisions, milestones, and records continuously across Explore, Establish, Operate, and Grow.',
    accentHex: '#C8A96B',
    darkTextOnLight: '#C8A96B',
    linksTo: ['ai-cofounder', 'financial-intel', 'operations', 'growth-network'],
    dark: true,
  },
  {
    id: 'financial-intel',
    index: '03',
    title: 'Financial Intelligence',
    layerLabel: 'Ledger & Cash',
    path: '/platform/financial-intelligence',
    summary:
      'Double-entry clarity, margin visibility, and cash-versus-profit reading computed with exact decimal precision from real vouchers.',
    accentHex: '#7D622D',
    darkTextOnLight: '#7D622D',
    linksTo: ['business-memory', 'credit-intel', 'ai-cofounder'],
  },
  {
    id: 'operations',
    index: '04',
    title: 'Business Operations',
    layerLabel: 'Daily Execution',
    path: '/platform/business-operations',
    summary:
      'Orders, procurement, movement-based inventory, and indexed paperwork feeding clean operational facts directly into Business Memory.',
    accentHex: '#5A6B4F',
    darkTextOnLight: '#5A6B4F',
    linksTo: ['business-memory', 'financial-intel', 'growth-network'],
  },
  {
    id: 'credit-intel',
    index: '05',
    title: 'Credit Intelligence',
    layerLabel: 'Working Capital',
    path: '/platform/credit-intelligence',
    summary:
      'Receivable ageing, payable discipline, and borrowing-readiness context prepared transparently without fabricating credit approvals.',
    accentHex: '#B45B4A',
    darkTextOnLight: '#9E4C3C',
    linksTo: ['financial-intel', 'ai-cofounder', 'growth-network'],
  },
  {
    id: 'growth-network',
    index: '06',
    title: 'Business Growth Network',
    layerLabel: 'Four External Pillars',
    path: '/business-growth-network',
    summary:
      'Connect, Guidance, Funding, and Business Services operating alongside the core—linking real enterprise records to vetted external pathways.',
    accentHex: '#5A6B4F',
    darkTextOnLight: '#5A6B4F',
    linksTo: ['business-memory', 'operations', 'credit-intel'],
  },
];

const NODE_MAP: Record<string, SpatialNode> = Object.fromEntries(
  ECOSYSTEM_NODES.map((n) => [n.id, n]),
);

export function SpatialEcosystemScene() {
  const [activeId, setActiveId] = useState<string>('business-memory');
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  const activeNode = NODE_MAP[activeId] ?? ECOSYSTEM_NODES[1];
  const isLinked = (id: string) =>
    id === activeId || activeNode.linksTo.includes(id);

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * 4.5, ry: px * 5.5 });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  return (
    <div
      className="relative w-full space-y-5"
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
    >
      {/* Interactive 3D-Perspective Architectural Plane Composition */}
      <div className="spatial-stage-perspective relative rounded-[12px] p-3 sm:p-5 lg:p-6">
        {/* Ambient architectural halo behind the floating planes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 rounded-[12px]"
          style={{
            background:
              'radial-gradient(62% 58% at 50% 45%, rgba(200,169,107,0.3) 0%, rgba(125,98,45,0.08) 54%, transparent 80%)',
          }}
        />

        {/* Framing coordinates header */}
        <div className="relative z-20 flex items-center justify-between gap-2 pb-4 px-1 font-mono-tabular text-[10px] tracking-[0.14em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
          <span>Ecosystem Environment</span>
          <span>Select a layer to inspect relationships</span>
        </div>

        {/* Multi-layer perspective stack */}
        <div
          className="relative z-10 spatial-isometric-stack"
          style={
            tilt.rx || tilt.ry
              ? {
                  transform: `rotateX(${8 + tilt.rx}deg) rotateY(${-6 + tilt.ry}deg) rotateZ(0.8deg)`,
                }
              : undefined
          }
        >
          {/* Connection vector lattice behind floating planes (desktop) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 600 420"
            className="pointer-events-none hidden sm:block absolute inset-0 h-full w-full z-0"
            preserveAspectRatio="none"
          >
            <g fill="none" strokeWidth="1.25">
              <path
                d="M300 66 L300 198"
                stroke={isLinked('ai-cofounder') && isLinked('business-memory') ? '#C8A96B' : '#7D622D'}
                strokeOpacity={isLinked('ai-cofounder') ? 0.92 : 0.25}
              />
              <path
                d="M126 172 L248 206"
                stroke={isLinked('financial-intel') ? '#7D622D' : '#7D622D'}
                strokeOpacity={isLinked('financial-intel') ? 0.9 : 0.22}
                strokeDasharray="4 4"
              />
              <path
                d="M474 172 L352 206"
                stroke={isLinked('operations') ? '#5A6B4F' : '#7D622D'}
                strokeOpacity={isLinked('operations') ? 0.9 : 0.22}
                strokeDasharray="4 4"
              />
              <path
                d="M126 276 L248 232"
                stroke={isLinked('credit-intel') ? '#B45B4A' : '#7D622D'}
                strokeOpacity={isLinked('credit-intel') ? 0.9 : 0.22}
                strokeDasharray="4 4"
              />
              <path
                d="M300 264 L300 356"
                stroke={isLinked('growth-network') ? '#5A6B4F' : '#7D622D'}
                strokeOpacity={isLinked('growth-network') ? 0.92 : 0.25}
              />
              <path
                d="M126 290 L196 368"
                stroke={isLinked('credit-intel') && isLinked('growth-network') ? '#B45B4A' : '#7D622D'}
                strokeOpacity={isLinked('credit-intel') && isLinked('growth-network') ? 0.85 : 0.18}
              />
              <path
                d="M474 218 L412 368"
                stroke={isLinked('operations') && isLinked('growth-network') ? '#5A6B4F' : '#7D622D'}
                strokeOpacity={isLinked('operations') && isLinked('growth-network') ? 0.85 : 0.18}
              />
            </g>
          </svg>

          {/* Actual spatial layout grid (6 layered overlapping planes) */}
          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-3.5 sm:gap-4">
            {/* Plane 1: AI Co-Founder — elevated floating crown */}
            <div className="sm:col-start-3 sm:col-span-8">
              <button
                type="button"
                onClick={() => setActiveId('ai-cofounder')}
                onFocus={() => setActiveId('ai-cofounder')}
                aria-pressed={activeId === 'ai-cofounder'}
                className={`spatial-plane w-full rounded-[10px] spatial-glass-panel p-4 sm:p-5 text-left cursor-pointer ${
                  activeId === 'ai-cofounder'
                    ? 'border-[#C8A96B] -translate-y-1 shadow-[0_24px_48px_-18px_rgba(59,47,42,0.34)]'
                    : isLinked('ai-cofounder')
                      ? 'opacity-95'
                      : 'opacity-85'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-tabular text-[10px] tracking-[0.12em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                    01 · Intelligence Layer
                  </span>
                  <span className="font-mono-tabular text-[10px] text-[#5A6B4F] dark:text-[#A8BC9B]">
                    Human-reviewed
                  </span>
                </div>
                <p className="mt-1.5 text-lg sm:text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  AI Co-Founder
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
                  Regional-language reasoning anchored in deterministic records.
                </p>
              </button>
            </div>

            {/* Plane 3: Financial Intelligence — left orbital frosted glass */}
            <div className="sm:col-span-4 sm:mt-4">
              <button
                type="button"
                onClick={() => setActiveId('financial-intel')}
                onFocus={() => setActiveId('financial-intel')}
                aria-pressed={activeId === 'financial-intel'}
                className={`spatial-plane w-full rounded-[10px] spatial-glass-panel p-4 text-left cursor-pointer ${
                  activeId === 'financial-intel'
                    ? 'border-[#7D622D] -translate-y-1 shadow-[0_22px_42px_-16px_rgba(59,47,42,0.32)]'
                    : isLinked('financial-intel')
                      ? 'opacity-95'
                      : 'opacity-85'
                }`}
              >
                <span className="font-mono-tabular text-[10px] tracking-[0.1em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                  03 · Cash &amp; Ledger
                </span>
                <p className="mt-1 text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  Financial Intelligence
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#3B2F2A]/76 dark:text-[#F2E8D6]/76">
                  Double-entry math, margins, cash visibility.
                </p>
              </button>
            </div>

            {/* Plane 2: Business Memory — deep Espresso central spatial anchor */}
            <div className="sm:col-span-4">
              <button
                type="button"
                onClick={() => setActiveId('business-memory')}
                onFocus={() => setActiveId('business-memory')}
                aria-pressed={activeId === 'business-memory'}
                className={`spatial-plane w-full h-full min-h-[144px] rounded-[10px] spatial-glass-dark p-5 text-left flex flex-col justify-between cursor-pointer ${
                  activeId === 'business-memory'
                    ? 'border-[#C8A96B] -translate-y-1.5 shadow-[0_30px_56px_-18px_rgba(31,24,21,0.7)]'
                    : isLinked('business-memory')
                      ? 'opacity-95'
                      : 'opacity-90'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[10px] tracking-[0.12em] uppercase text-[#C8A96B]">
                    02 · Core Axis
                  </span>
                </div>
                <div className="space-y-1.5 pt-2">
                  <p className="font-wordmark text-sm tracking-[0.14em] text-[#C8A96B]">
                    VEPARI AI
                  </p>
                  <p className="text-xl font-semibold text-[#FAF7F2] leading-snug">
                    Business Memory
                  </p>
                  <p className="text-[11.5px] leading-relaxed text-[#F2E8D6]/80">
                    Continuous company context across every stage.
                  </p>
                </div>
              </button>
            </div>

            {/* Plane 4: Business Operations — right orbital frosted glass */}
            <div className="sm:col-span-4 sm:mt-4">
              <button
                type="button"
                onClick={() => setActiveId('operations')}
                onFocus={() => setActiveId('operations')}
                aria-pressed={activeId === 'operations'}
                className={`spatial-plane w-full rounded-[10px] spatial-glass-panel p-4 text-left cursor-pointer border-t-2 border-t-[#5A6B4F] ${
                  activeId === 'operations'
                    ? 'border-[#5A6B4F] -translate-y-1 shadow-[0_22px_42px_-16px_rgba(59,47,42,0.32)]'
                    : isLinked('operations')
                      ? 'opacity-95'
                      : 'opacity-85'
                }`}
              >
                <span className="font-mono-tabular text-[10px] tracking-[0.1em] uppercase text-[#5A6B4F] dark:text-[#A8BC9B]">
                  04 · Daily Execution
                </span>
                <p className="mt-1 text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  Business Operations
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#3B2F2A]/76 dark:text-[#F2E8D6]/76">
                  Orders, inventory, and indexed paperwork.
                </p>
              </button>
            </div>

            {/* Plane 5: Credit Intelligence — tucked left-lower bridge plane */}
            <div className="sm:col-start-2 sm:col-span-4 sm:-mt-2">
              <button
                type="button"
                onClick={() => setActiveId('credit-intel')}
                onFocus={() => setActiveId('credit-intel')}
                aria-pressed={activeId === 'credit-intel'}
                className={`spatial-plane w-full rounded-[10px] spatial-glass-panel p-4 text-left cursor-pointer border-t-2 border-t-[#B45B4A] ${
                  activeId === 'credit-intel'
                    ? 'border-[#B45B4A] -translate-y-1 shadow-[0_22px_42px_-16px_rgba(59,47,42,0.32)]'
                    : isLinked('credit-intel')
                      ? 'opacity-95'
                      : 'opacity-85'
                }`}
              >
                <span className="font-mono-tabular text-[10px] tracking-[0.1em] uppercase text-[#9E4C3C] dark:text-[#E28A79]">
                  05 · Working Capital
                </span>
                <p className="mt-1 text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  Credit Intelligence
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#3B2F2A]/76 dark:text-[#F2E8D6]/76">
                  Dues, ageing, borrowing readiness.
                </p>
              </button>
            </div>

            {/* Plane 6: Business Growth Network — panoramic base substrate */}
            <div className="sm:col-span-6 sm:-mt-2">
              <button
                type="button"
                onClick={() => setActiveId('growth-network')}
                onFocus={() => setActiveId('growth-network')}
                aria-pressed={activeId === 'growth-network'}
                className={`spatial-plane w-full rounded-[10px] spatial-glass-panel p-4 sm:p-5 text-left cursor-pointer ${
                  activeId === 'growth-network'
                    ? 'border-[#5A6B4F] -translate-y-1 shadow-[0_24px_46px_-18px_rgba(59,47,42,0.34)]'
                    : isLinked('growth-network')
                      ? 'opacity-95'
                      : 'opacity-85'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[10px] tracking-[0.12em] uppercase text-[#5A6B4F] dark:text-[#A8BC9B]">
                    06 · External Ecosystem
                  </span>
                </div>
                <p className="mt-1 text-base sm:text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  Business Growth Network
                </p>
                <p className="mt-1.5 text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                  Connect · Guidance · Funding · Business Services
                </p>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Overlapping frosted glass inspection strip synced to selected spatial node */}
      <div
        role="region"
        aria-live="polite"
        aria-label="Selected ecosystem layer details"
        className="relative z-20 rounded-[10px] spatial-glass-panel p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
      >
        <div className="space-y-1.5 max-w-xl">
          <p className="font-mono-tabular text-[10.5px] tracking-[0.12em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
            {activeNode.index} · {activeNode.layerLabel}
          </p>
          <h3 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            {activeNode.title}
          </h3>
          <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
            {activeNode.summary}
          </p>
          <p className="pt-1 font-mono-tabular text-[10.5px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Connects with:{' '}
            {activeNode.linksTo.map((id) => NODE_MAP[id]?.title).filter(Boolean).join(' · ')}
          </p>
        </div>

        <Link
          to={activeNode.path}
          className="inline-flex items-center justify-center gap-2 rounded-[6px] neo-btn-primary px-5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <span>Inspect {activeNode.title}</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
