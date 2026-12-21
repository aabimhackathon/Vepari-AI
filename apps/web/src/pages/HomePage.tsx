import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { SpatialEcosystemScene } from '../components/spatial/SpatialEcosystemScene.tsx';
import { SpatialRelationshipMap } from '../components/spatial/SpatialRelationshipMap.tsx';
import { SpatialNetworkNexus } from '../components/spatial/SpatialNetworkNexus.tsx';
import { FaqAccordion } from '../components/FaqAccordion.tsx';
import { GENERAL_FAQS } from '../data/pages/resources.ts';

interface FrictionEntry {
  readonly id: string;
  readonly index: string;
  readonly title: string;
  readonly detail: string;
  readonly ripple: string;
  readonly relatedLabel: string;
  readonly relatedPath: string;
}

const FRICTIONS: readonly FrictionEntry[] = [
  {
    id: 'scattered',
    index: '01',
    title: 'Scattered Business Information',
    detail:
      'Orders, receipts, notes, and contacts live across notebooks, phone galleries, messaging threads, and disconnected spreadsheets.',
    ripple: 'Owners lose context before pricing, stocking, renewing licences, or speaking to lenders.',
    relatedLabel: 'Business Memory',
    relatedPath: '/platform/business-memory',
  },
  {
    id: 'financial',
    index: '02',
    title: 'Unclear Financial Picture',
    detail:
      'Difficulty separating paper profit from usable cash, tracking true margins, or spotting quiet cost drift early.',
    ripple: 'Healthy-looking sales can still coincide with sudden working-capital pressure.',
    relatedLabel: 'Financial Intelligence',
    relatedPath: '/platform/financial-intelligence',
  },
  {
    id: 'credit',
    index: '03',
    title: 'Credit Tracking Gaps',
    detail:
      'Delayed customer dues and untracked informal credit terms silently strain everyday supplier payments.',
    ripple: 'Without structured ageing, borrowing conversations start from incomplete records.',
    relatedLabel: 'Credit Intelligence',
    relatedPath: '/platform/credit-intelligence',
  },
  {
    id: 'docs',
    index: '04',
    title: 'Complex Documentation',
    detail:
      'Licences, vendor bills, and statutory certificates get misplaced during renewals, GST preparation, or audits.',
    ripple: 'Preventable delays slow compliance reviews and external scheme applications.',
    relatedLabel: 'Documents',
    relatedPath: '/platform/documents',
  },
  {
    id: 'guidance',
    index: '05',
    title: 'Limited Guidance',
    detail:
      'Founders navigate entity choices, pricing, and expansion milestones without experienced contextual advisory.',
    ripple: 'Early structural decisions compound over years when made in isolation.',
    relatedLabel: 'Guidance Pillar',
    relatedPath: '/business-growth-network/guidance',
  },
  {
    id: 'opportunities',
    index: '06',
    title: 'Opportunity Barriers',
    detail:
      'Reliable buyers, vetted suppliers, partners, and relevant schemes remain hard to discover and evaluate.',
    ripple: 'Small enterprises stay bounded by local word-of-mouth networks.',
    relatedLabel: 'Connect Pillar',
    relatedPath: '/business-growth-network/connect',
  },
  {
    id: 'operations',
    index: '07',
    title: 'Operational Friction',
    detail:
      'Manual re-entry, stock drift, and heavy reliance on founder memory slow daily fulfilment.',
    ripple: 'Growth increases chaos instead of producing clearer margins and control.',
    relatedLabel: 'Business Operations',
    relatedPath: '/platform/business-operations',
  },
  {
    id: 'disconnected',
    index: '08',
    title: 'Disconnected Insight',
    detail:
      'Isolated tools never inform compliance calendars, capital readiness, or multi-stage expansion.',
    ripple: 'Businesses rebuild the same data repeatedly across apps and spreadsheets.',
    relatedLabel: 'Platform Overview',
    relatedPath: '/platform',
  },
];

const JOURNEY_STEPS = [
  {
    index: '01',
    title: 'Explore',
    path: '/business-journey/explore',
    summary:
      'Evaluate ideas, cost structures, assumptions, and market context before formally registering.',
    offset: 'lg:mt-0',
    surface: 'spatial-glass-panel',
  },
  {
    index: '02',
    title: 'Establish',
    path: '/business-journey/establish',
    summary:
      'Prepare entity choices, registration checklists, documentation, and founding setup cleanly.',
    offset: 'lg:mt-10',
    surface: 'spatial-parchment',
  },
  {
    index: '03',
    title: 'Operate',
    path: '/business-journey/operate',
    summary:
      'Run daily records, immutable accounting, stock, banking reconciliation, and statutory calendars.',
    offset: 'lg:mt-20',
    surface: 'spatial-glass-panel',
  },
  {
    index: '04',
    title: 'Grow',
    path: '/business-journey/grow',
    summary:
      'Connect with networks, guidance, capital readiness, and multi-entity expansion support.',
    offset: 'lg:mt-28',
    surface: 'spatial-monolith',
    dark: true,
  },
] as const;

const CORE_ENGINE_LEDGER = [
  {
    index: '03',
    title: 'Financial Intelligence',
    role: 'Clarity',
    summary: 'Plain-language cash flow, margin visibility, and arithmetic scenarios tied back to real vouchers.',
    path: '/platform/financial-intelligence',
  },
  {
    index: '04',
    title: 'Accounting and Banking',
    role: 'Core Ledger',
    summary: 'Immutable double-entry ledger foundation with fixed decimal precision and planned reconciliation.',
    path: '/platform/accounting',
  },
  {
    index: '05',
    title: 'Credit Intelligence',
    role: 'Working Capital',
    summary: 'Receivable ageing, payable schedules, and borrowing-readiness indicators prepared transparently.',
    path: '/platform/credit-intelligence',
  },
  {
    index: '06',
    title: 'Business Operations',
    role: 'Execution',
    summary: 'Orders, procurement, fulfillment, and clear team handoffs aligned around one company record.',
    path: '/platform/business-operations',
  },
  {
    index: '07',
    title: 'Inventory',
    role: 'Stock & Supply',
    summary: 'Movement-based stock tracking reconciled directly with posted purchase and sales vouchers.',
    path: '/platform/inventory',
  },
] as const;

const AUDIENCE_SEGMENTS = [
  { title: 'Aspiring Entrepreneurs', path: '/solutions/aspiring-entrepreneurs', detail: 'Evaluate ideas, costs, and setup options before registering.' },
  { title: 'Informal Businesses', path: '/solutions/informal-businesses', detail: 'Simple regional-language clarity and optional formalisation steps.' },
  { title: 'Micro Businesses', path: '/solutions/micro-businesses', detail: 'Practical cash, dues, stock, and paperwork visibility for lean teams.' },
  { title: 'Small Businesses', path: '/solutions/small-businesses', detail: 'Disciplined accounting, GST preparation, and delegated operations.' },
  { title: 'Medium Businesses', path: '/solutions/medium-businesses', detail: 'Multi-branch oversight, period locks, and audit readiness.' },
  { title: 'Collectives', path: '/solutions/collectives', detail: 'Transparent books for cooperatives and producer companies.' },
  { title: 'Multi-Business Organisations', path: '/solutions/multi-business-organisations', detail: 'Strict entity isolation across distinct ventures, branches, and GSTINs—without mixing statutory books.' },
] as const;

export default function HomePage() {
  const [selectedFrictionId, setSelectedFrictionId] = useState<string>(FRICTIONS[0].id);
  const activeFriction =
    FRICTIONS.find((item) => item.id === selectedFrictionId) ?? FRICTIONS[0];

  return (
    <div className="space-y-24 lg:space-y-32">
      <SeoHead
        title="VEPARI AI — Your Business Journey. One Intelligent Ecosystem."
        description="Official website of VEPARI AI — Your AI Co-Founder. Explore the Business Operating System, lifecycle stages, and Business Growth Network for Indian entrepreneurs."
        path="/"
        faqs={GENERAL_FAQS.slice(0, 5)}
      />

      {/* ================================================================
          1. FULL-VIEWPORT ASYMMETRICAL SPATIAL HERO
          Dominant sculptural headline + interactive 3D ecosystem planes
          ================================================================ */}
      <section className="relative pt-2 lg:pt-6">
        <div className="grid gap-10 lg:grid-cols-12 items-start">
          {/* Dominant editorial column */}
          <div className="lg:col-span-5 xl:col-span-5 space-y-7 lg:sticky lg:top-24 z-10">
            <p className="neo-eyebrow">VEPARI AI · Your AI Co-Founder</p>

            <h1 className="text-[40px] sm:text-[52px] xl:text-[62px] font-semibold leading-[1.03] tracking-[-0.025em] text-[#3B2F2A] dark:text-[#FAF7F2]">
              Your Business Journey.{' '}
              <span className="italic font-normal text-[#7D622D] dark:text-[#C8A96B]">
                One Intelligent
              </span>{' '}
              Ecosystem.
            </h1>

            <p className="text-[15.5px] sm:text-base leading-[1.75] text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 max-w-[46ch]">
              From exploring your first business idea to managing operations and pursuing growth, VEPARI AI unites business intelligence, essential tools, and opportunities in one spatial environment.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/platform"
                className="inline-flex items-center gap-2.5 rounded-[7px] neo-btn-primary px-6 py-3 text-sm font-semibold whitespace-nowrap"
              >
                <span>Explore the Platform</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/business-growth-network"
                className="inline-flex items-center gap-2 rounded-[7px] neo-btn-secondary px-5 py-3 text-sm font-semibold whitespace-nowrap"
              >
                <span>Growth Network</span>
              </Link>
            </div>

            {/* Translucent floating baseline motto plate */}
            <div className="inline-flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[8px] spatial-glass-panel px-4 py-2.5 text-xs text-[#7D622D] dark:text-[#C8A96B]">
              <span className="font-mono-tabular tracking-[0.08em] uppercase">
                See. Understand. Grow.
              </span>
              <span aria-hidden="true" className="opacity-40">/</span>
              <span className="font-tamil text-[13px]">பார். புரிந்து கொள். வளர.</span>
            </div>
          </div>

          {/* Interactive 3D-perspective ecosystem stage */}
          <div className="lg:col-span-7 xl:col-span-7">
            <SpatialEcosystemScene />
          </div>
        </div>
      </section>

      {/* ================================================================
          2. INTERACTIVE FRICTION LEDGER (Espresso Monolith — NO card grid)
          ================================================================ */}
      <section className="rounded-[14px] spatial-monolith spatial-depth-warm overflow-hidden p-6 sm:p-10 lg:p-12 space-y-10">
        <div className="grid gap-8 lg:grid-cols-12 items-end">
          <div className="lg:col-span-7 space-y-3">
            <p className="font-mono-tabular text-[11px] tracking-[0.14em] uppercase text-[#C8A96B]">
              01 · The Business Challenge
            </p>
            <h2 className="text-3xl sm:text-[40px] font-semibold leading-[1.12] text-[#FAF7F2]">
              Why building and running a business feels fragmented
            </h2>
          </div>
          <p className="lg:col-span-5 text-sm sm:text-[15px] leading-relaxed text-[#F2E8D6]/80">
            Select any recurring operational friction below to trace how isolated records compound across cash, compliance, and growth decisions.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 items-stretch">
          {/* Interactive hairline-ruled index rail */}
          <div
            role="tablist"
            aria-label="Common business frictions"
            className="lg:col-span-6 divide-y divide-[#F2E8D6]/12 border-y border-[#F2E8D6]/12"
          >
            {FRICTIONS.map((item) => {
              const active = item.id === selectedFrictionId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedFrictionId(item.id)}
                  className={`flex w-full items-center justify-between gap-4 py-3.5 px-3 text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-[#C8A96B]/18 text-[#FAF7F2]'
                      : 'text-[#F2E8D6]/76 hover:bg-[#FAF7F2]/5 hover:text-[#FAF7F2]'
                  }`}
                >
                  <span className="flex items-baseline gap-4 min-w-0">
                    <span
                      className={`font-mono-tabular text-[11px] shrink-0 ${
                        active ? 'text-[#C8A96B]' : 'text-[#C8A96B]/65'
                      }`}
                    >
                      {item.index}
                    </span>
                    <span className={`text-sm sm:text-[15px] truncate ${active ? 'font-semibold' : 'font-normal'}`}>
                      {item.title}
                    </span>
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                      active ? 'text-[#C8A96B] translate-x-0.5' : 'opacity-35'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Floating frosted glass diagnostic detail panel */}
          <div
            role="tabpanel"
            aria-live="polite"
            className="lg:col-span-6 rounded-[10px] spatial-glass-dark p-7 sm:p-9 flex flex-col justify-between gap-8"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#C8A96B]/22 pb-3 font-mono-tabular text-[10.5px] tracking-[0.12em] uppercase text-[#C8A96B]">
                <span>Friction {activeFriction.index} / 08</span>
                <span>Compounding Effect</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-semibold leading-snug text-[#FAF7F2]">
                {activeFriction.title}
              </h3>
              <p className="text-[15px] leading-[1.75] text-[#F2E8D6]/86">
                {activeFriction.detail}
              </p>
              <div className="rounded-[8px] border border-[#C8A96B]/24 bg-[#1F1815]/55 p-4 space-y-1.5">
                <span className="font-mono-tabular text-[10px] uppercase tracking-[0.1em] text-[#C8A96B]">
                  Downstream Impact
                </span>
                <p className="text-sm leading-relaxed text-[#F2E8D6]/82">
                  {activeFriction.ripple}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#F2E8D6]/12">
              <span className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[#F2E8D6]/65">
                Addressed inside VEPARI AI
              </span>
              <Link
                to={activeFriction.relatedPath}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C8A96B] hover:underline underline-offset-4 whitespace-nowrap"
              >
                {activeFriction.relatedLabel}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          3. EDITORIAL THESIS + LAYERED ARCHITECTURE CUTAWAY
          ================================================================ */}
      <section className="space-y-12">
        <div className="grid gap-10 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 space-y-3">
            <p className="neo-eyebrow">02 · Introducing VEPARI AI</p>
            <h2 className="text-3xl sm:text-[42px] font-semibold leading-[1.1] text-[#3B2F2A] dark:text-[#FAF7F2]">
              More than software, a chatbot, or a dashboard.
            </h2>
          </div>
          <div className="lg:col-span-7 space-y-5 text-[15.5px] leading-[1.82] text-[#3B2F2A]/84 dark:text-[#F2E8D6]/84">
            <p>
              VEPARI AI is structured as a connected Business Operating System—bringing deterministic double-entry accounting foundations, operational workflows, regional language clarity, persistent Business Memory, and human-reviewed AI assistance around one company record.
            </p>
            <p>
              Alongside that core operates the VEPARI AI Business Growth Network, uniting commercial connections, mentorship, funding readiness, and business services within one coherent architecture.
            </p>
          </div>
        </div>

        <div className="rounded-[12px] spatial-parchment p-6 sm:p-8 lg:p-10">
          <SpatialRelationshipMap />
        </div>
      </section>

      {/* ================================================================
          4. DIAGONAL STAIRCASE BUSINESS JOURNEY
          ================================================================ */}
      <section className="space-y-10 border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2.5 max-w-2xl">
            <p className="neo-eyebrow">03 · Business Journey</p>
            <h2 className="text-3xl sm:text-[40px] font-semibold leading-tight text-[#3B2F2A] dark:text-[#FAF7F2]">
              Explore &rarr; Establish &rarr; Operate &rarr; Grow
            </h2>
          </div>
          <Link
            to="/business-journey"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline underline-offset-4 whitespace-nowrap"
          >
            View lifecycle overview <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Stepped diagonal plane progression */}
        <div className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4 items-start">
          {JOURNEY_STEPS.map((step) => {
            const isDark = 'dark' in step && step.dark;
            return (
              <Link
                key={step.path}
                to={step.path}
                className={`group rounded-[10px] ${step.surface} ${step.offset} spatial-interactive p-6 sm:p-7 flex flex-col justify-between min-h-[248px]`}
              >
                <div className="space-y-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`font-wordmark text-3xl sm:text-4xl font-semibold ${
                        isDark ? 'text-[#C8A96B]' : 'text-[#7D622D]/85 dark:text-[#C8A96B]'
                      }`}
                    >
                      {step.index}
                    </span>
                    <span
                      className={`font-mono-tabular text-[9.5px] tracking-[0.12em] uppercase ${
                        isDark ? 'text-[#F2E8D6]/75' : 'text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75'
                      }`}
                    >
                      Stage
                    </span>
                  </div>
                  <h3
                    className={`text-2xl font-semibold ${
                      isDark ? 'text-[#FAF7F2]' : 'text-[#3B2F2A] dark:text-[#FAF7F2]'
                    }`}
                  >
                    {step.title}
                  </h3>
                  <p
                    className={`text-sm leading-relaxed ${
                      isDark ? 'text-[#F2E8D6]/84' : 'text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80'
                    }`}
                  >
                    {step.summary}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold pt-6 ${
                    isDark ? 'text-[#C8A96B]' : 'text-[#7D622D] dark:text-[#C8A96B]'
                  }`}
                >
                  Open stage <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ================================================================
          5. THE INTELLIGENCE CONSTELLATION (Varied Editorial Composition)
          Feature monolith + overlapping glass + open hairline ledger
          ================================================================ */}
      <section className="space-y-12 border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2.5 max-w-2xl">
            <p className="neo-eyebrow">04 · Core Platform Capabilities</p>
            <h2 className="text-3xl sm:text-[40px] font-semibold leading-tight text-[#3B2F2A] dark:text-[#FAF7F2]">
              An integrated constellation, not isolated tools
            </h2>
          </div>
          <Link
            to="/platform"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline underline-offset-4 whitespace-nowrap"
          >
            All platform pages <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Overlapping primary pair: AI Co-Founder monolith + floating Business Memory glass */}
        <div className="relative grid gap-5 lg:grid-cols-12 items-center">
          <Link
            to="/platform/ai-co-founder"
            className="group lg:col-span-8 rounded-[12px] spatial-monolith spatial-depth-warm p-8 sm:p-11 lg:pr-20 space-y-6 transition-transform duration-200 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10.5px] tracking-[0.14em] uppercase text-[#C8A96B]">
              <span>01 · Intelligence Layer</span>
              <span>Human Approval First</span>
            </div>
            <h3 className="text-3xl sm:text-4xl font-semibold text-[#FAF7F2]">
              AI Co-Founder
            </h3>
            <p className="text-[15.5px] leading-[1.78] text-[#F2E8D6]/86 max-w-xl">
              Translates ledgers, dues, inventory movements, and statutory obligations into plain language across Indian regional scripts—grounded strictly in verified records and deterministic math, never inventing facts or taking unapproved actions.
            </p>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#C8A96B]">
              Inspect AI Co-Founder <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Link>

          <Link
            to="/platform/business-memory"
            className="group lg:col-span-5 lg:-ml-14 z-10 rounded-[12px] spatial-glass-panel spatial-interactive p-7 sm:p-8 space-y-4"
          >
            <p className="font-mono-tabular text-[10px] tracking-[0.12em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
              02 · Continuity Engine
            </p>
            <h3 className="text-2xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              Business Memory
            </h3>
            <p className="text-sm leading-[1.75] text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
              Assumptions, founding rationale, milestones, and historical decisions remain linked as your business moves from idea validation into daily operations.
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] pt-1">
              Explore Business Memory <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Link>
        </div>

        {/* Open Hairline-Ruled Core Operations Ledger (zero card boxes!) */}
        <div className="border-t border-[#3B2F2A]/14 dark:border-[#C8A96B]/18">
          {CORE_ENGINE_LEDGER.map((mod) => (
            <Link
              key={mod.path}
              to={mod.path}
              className="group grid gap-2 sm:grid-cols-12 items-baseline py-6 px-3 -mx-3 border-b border-[#3B2F2A]/12 dark:border-[#C8A96B]/14 rounded-[6px] hover:bg-[#FAF7F2]/55 dark:hover:bg-[#3B2F2A]/35 transition-colors"
            >
              <span className="sm:col-span-1 font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                {mod.index}
              </span>
              <span className="sm:col-span-3 text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2] group-hover:text-[#7D622D] dark:group-hover:text-[#C8A96B] transition-colors">
                {mod.title}
              </span>
              <span className="sm:col-span-2 font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[#7D622D] dark:text-[#C8A96B]">
                {mod.role}
              </span>
              <span className="sm:col-span-5 text-sm leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                {mod.summary}
              </span>
              <span className="sm:col-span-1 sm:text-right text-[#7D622D] dark:text-[#C8A96B]">
                <ArrowUpRight className="inline h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>

        {/* Bottom varied asymmetric strip: Compliance + Paperwork + Language + Market */}
        <div className="grid gap-4 lg:grid-cols-12">
          <Link
            to="/platform/tax-and-compliance"
            className="group lg:col-span-5 rounded-[10px] spatial-parchment spatial-interactive p-7 flex flex-col justify-between min-h-[172px]"
          >
            <div className="space-y-2">
              <span className="font-mono-tabular text-[10px] tracking-[0.12em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                08 · Statutory Readiness
              </span>
              <h3 className="text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                Tax and Compliance
              </h3>
              <p className="text-sm leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                Source-linked statutory calendars and GST preparation structures—explicitly reviewed by qualified professionals.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] pt-5">
              Open module <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>

          <Link
            to="/platform/documents"
            className="group lg:col-span-3 rounded-[10px] spatial-glass-panel spatial-interactive p-7 flex flex-col justify-between min-h-[172px]"
          >
            <div className="space-y-2">
              <span className="font-mono-tabular text-[10px] tracking-[0.12em] uppercase text-[#9E4C3C] dark:text-[#E28A79]">
                09 · Paperwork
              </span>
              <h3 className="text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                Documents
              </h3>
              <p className="text-sm leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                Indexed bills, certificates, expiry tracking, and reviewable extraction.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9E4C3C] dark:text-[#E28A79] pt-5">
              Open module <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>

          <div className="lg:col-span-4 flex flex-col gap-4">
            <Link
              to="/platform/multilingual"
              className="group flex-1 rounded-[10px] spatial-glass-panel spatial-interactive p-6 flex items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <span className="font-mono-tabular text-[10px] tracking-[0.12em] uppercase text-[#5A6B4F] dark:text-[#A8BC9B]">
                  10 · 23 Languages
                </span>
                <h3 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  Multilingual
                </h3>
                <p className="font-tamil text-xs text-[#7D622D] dark:text-[#C8A96B]">
                  தமிழ் · हिन्दी · اردو + 20 more
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-[#5A6B4F] dark:text-[#A8BC9B] shrink-0" aria-hidden="true" />
            </Link>

            <Link
              to="/platform/market-intelligence"
              className="group flex-1 rounded-[10px] spatial-parchment spatial-interactive p-6 flex items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <span className="font-mono-tabular text-[10px] tracking-[0.12em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                  11 · Vision
                </span>
                <h3 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  Market Intelligence
                </h3>
                <p className="text-xs text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
                  Source-linked pricing &amp; demand context
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B] shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ================================================================
          6. BUSINESS GROWTH NETWORK NEXUS
          ================================================================ */}
      <section className="space-y-10 border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-16">
        <div className="grid gap-6 lg:grid-cols-12 items-end">
          <div className="lg:col-span-7 space-y-2.5">
            <p className="neo-eyebrow">05 · VEPARI AI Business Growth Network</p>
            <h2 className="text-3xl sm:text-[40px] font-semibold leading-tight text-[#3B2F2A] dark:text-[#FAF7F2]">
              Four interconnected pillars surrounding the operating core
            </h2>
          </div>
          <p className="lg:col-span-5 text-sm leading-relaxed text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
            Operating alongside daily books and Business Memory—never four unrelated directories, and never guaranteeing funding or regulatory approvals.
          </p>
        </div>

        <SpatialNetworkNexus />
      </section>

      {/* ================================================================
          7. WHO IT SERVES — Open Typographic Enterprise Index
          ================================================================ */}
      <section className="space-y-10 border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2.5 max-w-2xl">
            <p className="neo-eyebrow">06 · Who It Serves</p>
            <h2 className="text-3xl sm:text-[40px] font-semibold leading-tight text-[#3B2F2A] dark:text-[#FAF7F2]">
              Architected across seven stages of Indian enterprise
            </h2>
          </div>
          <Link
            to="/solutions"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline underline-offset-4 whitespace-nowrap"
          >
            All solutions <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="divide-y divide-[#3B2F2A]/12 dark:divide-[#C8A96B]/14 border-y border-[#3B2F2A]/12 dark:border-[#C8A96B]/14">
          {AUDIENCE_SEGMENTS.map((segment, idx) => (
            <Link
              key={segment.path}
              to={segment.path}
              className="group grid gap-2 sm:grid-cols-12 items-baseline py-5 px-3 -mx-3 rounded-[6px] hover:bg-[#FAF7F2]/60 dark:hover:bg-[#3B2F2A]/35 transition-colors"
            >
              <span className="sm:col-span-1 font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className="sm:col-span-4 text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2] group-hover:text-[#7D622D] dark:group-hover:text-[#C8A96B] transition-colors">
                {segment.title}
              </span>
              <span className="sm:col-span-6 text-sm leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                {segment.detail}
              </span>
              <span className="sm:col-span-1 sm:text-right text-[#7D622D] dark:text-[#C8A96B]">
                <ArrowRight className="inline h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ================================================================
          8. MONUMENTAL EDITORIAL PULL-QUOTE SPREAD
          ================================================================ */}
      <section className="py-6">
        <div className="grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 rounded-[12px] spatial-glass-panel p-8 sm:p-12">
            <blockquote className="text-2xl sm:text-[32px] italic leading-[1.36] text-[#3B2F2A] dark:text-[#FAF7F2]">
              &ldquo;AI becomes genuinely useful to an entrepreneur only when grounded in deterministic records, operational context, and human judgement.&rdquo;
            </blockquote>
          </div>
          <div className="lg:col-span-5 lg:pl-4 space-y-4 text-[15px] leading-[1.82] text-[#3B2F2A]/84 dark:text-[#F2E8D6]/84">
            <p className="neo-eyebrow">07 · Connected Design</p>
            <p>
              Operational discipline feeds reliable finance. Reliable finance strengthens credit awareness and statutory readiness. Clear records let founders engage mentors, suppliers, buyers, and lenders without rebuilding spreadsheets from scratch.
            </p>
            <p>
              That structural continuity—not isolated automation claims—is why VEPARI AI unites operating tools and ecosystem support under one roof.
            </p>
          </div>
        </div>
      </section>

      {/* ================================================================
          9. SPLIT FAQ SECTION
          ================================================================ */}
      <section className="border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-16 space-y-6">
        <FaqAccordion items={GENERAL_FAQS.slice(0, 6)} splitLayout />
        <div className="lg:grid lg:grid-cols-12">
          <div className="lg:col-start-5 lg:col-span-8">
            <Link
              to="/resources/frequently-asked-questions"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline underline-offset-4"
            >
              Read all frequently asked questions <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ================================================================
          10. FINAL DOUBLE-FRAMED ESPRESSO MONOLITH
          ================================================================ */}
      <section className="rounded-[14px] spatial-monolith spatial-depth-warm p-2.5 sm:p-3">
        <div className="rounded-[10px] border border-[#C8A96B]/28 px-6 py-12 sm:px-12 sm:py-16 space-y-7">
          <p className="font-wordmark text-xs font-semibold tracking-[0.18em] text-[#C8A96B]">
            VEPARI AI · YOUR AI CO-FOUNDER
          </p>
          <h2 className="text-3xl sm:text-[44px] font-semibold leading-[1.14] max-w-3xl text-[#FAF7F2]">
            Every small business deserves clear records, grounded guidance, and a fair path to grow.
          </h2>
          <p className="font-tamil text-base text-[#F2E8D6]/90">
            ஒவ்வொரு சிறு தொழிலும் முக்கியம்.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/platform"
              className="inline-flex items-center justify-center rounded-[7px] neo-btn-gold px-6 py-2.5 text-sm font-semibold whitespace-nowrap"
            >
              Explore Platform
            </Link>
            <Link
              to="/business-journey"
              className="inline-flex items-center justify-center rounded-[7px] border border-[#F2E8D6]/30 px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] hover:border-[#C8A96B] hover:bg-[#FAF7F2]/8 transition-colors whitespace-nowrap"
            >
              Business Journey
            </Link>
            <Link
              to="/business-growth-network"
              className="inline-flex items-center justify-center rounded-[7px] border border-[#F2E8D6]/30 px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] hover:border-[#C8A96B] hover:bg-[#FAF7F2]/8 transition-colors whitespace-nowrap"
            >
              Business Growth Network
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center justify-center rounded-[7px] border border-[#F2E8D6]/30 px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] hover:border-[#C8A96B] hover:bg-[#FAF7F2]/8 transition-colors whitespace-nowrap"
            >
              Contact
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
