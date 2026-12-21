import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { StructuredPageContent } from '../types/site.ts';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { FaqAccordion } from '../components/FaqAccordion.tsx';
import { SeoHead } from '../components/SeoHead.tsx';
import { SpatialRelationshipMap } from '../components/spatial/SpatialRelationshipMap.tsx';
import { SpatialNetworkNexus } from '../components/spatial/SpatialNetworkNexus.tsx';

export type PageArchetype =
  | 'platform'
  | 'journey'
  | 'network'
  | 'solutions'
  | 'institutional';

interface ContentPageProps {
  readonly content: StructuredPageContent;
  readonly archetype?: PageArchetype;
}

const JOURNEY_RAIL = [
  { index: '01', label: 'Explore', path: '/business-journey/explore' },
  { index: '02', label: 'Establish', path: '/business-journey/establish' },
  { index: '03', label: 'Operate', path: '/business-journey/operate' },
  { index: '04', label: 'Grow', path: '/business-journey/grow' },
  { index: '05', label: 'Transitions', path: '/business-journey/transitions' },
] as const;

function getNetworkAccent(path: string): { border: string; text: string; label: string } {
  if (path.includes('/connect')) {
    return { border: 'border-t-2 border-t-[#5A6B4F]', text: 'text-[#5A6B4F] dark:text-[#A8BC9B]', label: 'Pillar 01 · Connect' };
  }
  if (path.includes('/guidance')) {
    return { border: 'border-t-2 border-t-[#7D622D]', text: 'text-[#7D622D] dark:text-[#C8A96B]', label: 'Pillar 02 · Guidance' };
  }
  if (path.includes('/funding')) {
    return { border: 'border-t-2 border-t-[#C8A96B]', text: 'text-[#7D622D] dark:text-[#C8A96B]', label: 'Pillar 03 · Funding' };
  }
  if (path.includes('/business-services')) {
    return { border: 'border-t-2 border-t-[#B45B4A]', text: 'text-[#9E4C3C] dark:text-[#E28A79]', label: 'Pillar 04 · Business Services' };
  }
  return { border: 'border-t-2 border-t-[#C8A96B]', text: 'text-[#7D622D] dark:text-[#C8A96B]', label: 'Business Growth Network' };
}

function getBentoSpan(index: number, total: number): string {
  if (total === 4) {
    if (index === 0) return 'lg:col-span-7';
    if (index === 1) return 'lg:col-span-5';
    if (index === 2) return 'lg:col-span-5';
    return 'lg:col-span-7';
  }
  if (total === 7) {
    if (index === 0) return 'lg:col-span-7';
    if (index === 1) return 'lg:col-span-5';
    if (index < 5) return 'lg:col-span-4';
    if (index === 5) return 'lg:col-span-5';
    return 'lg:col-span-7';
  }
  if (total >= 10) {
    if (index === 0) return 'md:col-span-2 lg:col-span-7';
    if (index === 1) return 'lg:col-span-5';
    if (index === 2 || index === 3 || index === 4) return 'lg:col-span-4';
    if (index === 5) return 'md:col-span-2 lg:col-span-8';
    if (index === 6) return 'lg:col-span-4';
    if (index === 7) return 'lg:col-span-5';
    if (index === 8) return 'lg:col-span-7';
    return 'lg:col-span-4';
  }
  return index === 0 ? 'lg:col-span-7' : 'lg:col-span-5';
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function ContentPage({ content, archetype = 'institutional' }: ContentPageProps) {
  const hasRail = content.sections.length >= 2;
  const activeJourney = JOURNEY_RAIL.find((step) => content.path === step.path);
  const networkAccent = getNetworkAccent(content.path);

  const renderHero = () => {
    if (archetype === 'platform') {
      return (
        <header className="space-y-0">
          <div className="rounded-[14px] spatial-monolith spatial-depth-warm p-7 sm:p-11 lg:p-14 pb-16 sm:pb-20 space-y-6">
            <div className="text-[#C8A96B]">
              <Breadcrumbs items={content.breadcrumbs} />
            </div>
            <div className="grid gap-8 lg:grid-cols-12 items-end">
              <div className="lg:col-span-9 space-y-4">
                <p className="font-mono-tabular text-[10.5px] tracking-[0.14em] uppercase text-[#C8A96B]">
                  {content.kicker}
                </p>
                <h1 className="text-3xl sm:text-[46px] font-semibold leading-[1.09] tracking-[-0.02em] text-[#FAF7F2]">
                  {content.title}
                </h1>
                <p className="text-base sm:text-lg leading-[1.72] text-[#F2E8D6]/85 max-w-[60ch]">
                  {content.intro}
                </p>
              </div>
              <div className="lg:col-span-3 lg:text-right font-mono-tabular text-[10.5px] tracking-[0.12em] uppercase text-[#C8A96B]/85">
                Platform Architecture
              </div>
            </div>
          </div>

          {/* Overlapping frosted glass status dock straddling the Espresso monolith seam */}
          <div className="relative z-10 -mt-10 mx-3 sm:mx-8 rounded-[10px] spatial-glass-panel p-5 sm:p-6 grid gap-4 md:grid-cols-12 items-center">
            <div className="md:col-span-4 space-y-0.5">
              <span className="font-mono-tabular text-[10px] tracking-[0.12em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                Current Classification
              </span>
              <p className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                {content.status}
              </p>
            </div>
            <p className="md:col-span-8 text-xs sm:text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 md:border-l md:border-[#3B2F2A]/12 dark:md:border-[#C8A96B]/18 md:pl-6">
              {content.statusNote}
            </p>
          </div>
        </header>
      );
    }

    if (archetype === 'journey') {
      return (
        <header className="space-y-6">
          <div className="rounded-[14px] spatial-parchment spatial-depth-light p-7 sm:p-11 lg:p-12 space-y-7">
            <Breadcrumbs items={content.breadcrumbs} />

            <div className="grid gap-8 lg:grid-cols-12 items-center">
              <div className="lg:col-span-8 space-y-4">
                <p className="neo-eyebrow">{content.kicker}</p>
                <h1 className="text-3xl sm:text-[46px] font-semibold leading-[1.09] tracking-[-0.02em] text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {content.title}
                </h1>
                <p className="text-base sm:text-lg leading-[1.72] text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 max-w-[60ch]">
                  {content.intro}
                </p>
              </div>
              <div className="lg:col-span-4 flex lg:flex-col lg:items-end justify-between gap-3">
                <span className="font-wordmark text-5xl sm:text-7xl font-semibold text-[#7D622D]/80 dark:text-[#C8A96B]/85 leading-none">
                  {activeJourney ? activeJourney.index : '01–05'}
                </span>
                <span className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#7D622D] dark:text-[#C8A96B]">
                  {content.status}
                </span>
              </div>
            </div>

            {/* Interactive 5-stage horizontal timeline bar */}
            <nav
              aria-label="Business lifecycle stages"
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 pt-4 border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/18"
            >
              {JOURNEY_RAIL.map((step) => {
                const active = content.path === step.path;
                return (
                  <Link
                    key={step.path}
                    to={step.path}
                    className={`rounded-[7px] px-3.5 py-2.5 flex items-baseline justify-between gap-2 transition-all ${
                      active
                        ? 'neo-nav-active'
                        : 'spatial-glass-panel hover:border-[#7D622D] dark:hover:border-[#C8A96B]'
                    }`}
                  >
                    <span className="text-sm font-semibold">{step.label}</span>
                    <span className="font-mono-tabular text-[10px] opacity-75">{step.index}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </header>
      );
    }

    if (archetype === 'network') {
      return (
        <header className="space-y-6">
          <div className={`rounded-[14px] spatial-glass-panel ${networkAccent.border} p-7 sm:p-11 lg:p-12 space-y-6`}>
            <Breadcrumbs items={content.breadcrumbs} />

            <div className="grid gap-8 lg:grid-cols-12 items-start">
              <div className="lg:col-span-8 space-y-4">
                <p className={`font-mono-tabular text-[10.5px] tracking-[0.14em] uppercase ${networkAccent.text}`}>
                  {networkAccent.label}
                </p>
                <h1 className="text-3xl sm:text-[46px] font-semibold leading-[1.09] tracking-[-0.02em] text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {content.title}
                </h1>
                <p className="text-base sm:text-lg leading-[1.72] text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 max-w-[60ch]">
                  {content.intro}
                </p>
              </div>
              <aside className="lg:col-span-4 rounded-[10px] neo-inset-well p-5 space-y-2">
                <span className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#7D622D] dark:text-[#C8A96B]">
                  Readiness Scope
                </span>
                <p className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {content.status}
                </p>
                <p className="text-xs leading-relaxed text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
                  {content.statusNote}
                </p>
              </aside>
            </div>
          </div>
        </header>
      );
    }

    if (archetype === 'solutions') {
      return (
        <header className="grid gap-8 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-8 flex flex-col justify-center space-y-5 py-2">
            <Breadcrumbs items={content.breadcrumbs} />
            <p className="neo-eyebrow">{content.kicker}</p>
            <h1 className="text-3xl sm:text-[48px] font-semibold leading-[1.08] tracking-[-0.02em] text-[#3B2F2A] dark:text-[#FAF7F2]">
              {content.title}
            </h1>
            <p className="text-base sm:text-lg leading-[1.74] text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 max-w-[58ch]">
              {content.intro}
            </p>
          </div>
          <aside className="lg:col-span-4 rounded-[12px] spatial-monolith p-7 flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <span className="font-mono-tabular text-[10px] tracking-[0.14em] uppercase text-[#C8A96B]">
                Enterprise Profile
              </span>
              <p className="text-xl font-semibold text-[#FAF7F2]">{content.status}</p>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-[#F2E8D6]/82 border-t border-[#C8A96B]/22 pt-4">
              {content.statusNote}
            </p>
          </aside>
        </header>
      );
    }

    // institutional (About, Trust, Legal broadsheet)
    return (
      <header className="space-y-5 border-b border-[#3B2F2A]/16 dark:border-[#C8A96B]/22 pb-10">
        <Breadcrumbs items={content.breadcrumbs} />
        <div className="grid gap-6 lg:grid-cols-12 items-end">
          <div className="lg:col-span-8 space-y-4">
            <p className="neo-eyebrow">{content.kicker}</p>
            <h1 className="text-3xl sm:text-[44px] font-semibold leading-[1.12] tracking-[-0.015em] text-[#3B2F2A] dark:text-[#FAF7F2]">
              {content.title}
            </h1>
            <p className="text-base sm:text-lg leading-[1.74] text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 max-w-[64ch]">
              {content.intro}
            </p>
          </div>
          <div className="lg:col-span-4 lg:text-right space-y-1">
            <p className="font-mono-tabular text-[10px] tracking-[0.12em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
              Document Status
            </p>
            <p className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              {content.status}
            </p>
            <p className="text-xs text-[#3B2F2A]/72 dark:text-[#F2E8D6]/72">
              {content.statusNote}
            </p>
          </div>
        </div>
      </header>
    );
  };

  return (
    <article className="space-y-16 lg:space-y-20">
      <SeoHead
        title={content.seoTitle}
        description={content.seoDescription}
        path={content.path}
        breadcrumbs={content.breadcrumbs}
        faqs={content.faqs}
      />

      {renderHero()}

      {/* Overview spatial relationship maps where most meaningful */}
      {content.path === '/platform' && (
        <section className="rounded-[12px] spatial-parchment p-6 sm:p-8 lg:p-10">
          <SpatialRelationshipMap compact />
        </section>
      )}

      {content.path === '/business-growth-network' && (
        <section aria-label="Four-pillar ecosystem nexus" className="space-y-5">
          <p className="neo-eyebrow">Connected Pillar Architecture</p>
          <SpatialNetworkNexus />
        </section>
      )}

      {/* Specification Ledger */}
      {content.specRows && content.specRows.length > 0 && (
        <section aria-label="Capability summary" className="space-y-5">
          <p className="neo-eyebrow">Specification Ledger</p>
          <div className="rounded-[12px] spatial-glass-panel px-6 sm:px-8 py-2">
            <dl className="divide-y divide-[#3B2F2A]/12 dark:divide-[#C8A96B]/14">
              {content.specRows.map((row) => (
                <div key={row.label} className="grid gap-2 sm:grid-cols-12 py-4 text-sm">
                  <dt className="sm:col-span-4 font-mono-tabular text-[11px] uppercase tracking-[0.07em] font-medium text-[#7D622D] dark:text-[#C8A96B] pt-0.5">
                    {row.label}
                  </dt>
                  <dd className="sm:col-span-8 leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                    {row.detail}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {/* Asymmetric Spatial Highlights Directory (skip duplicate on network overview which uses nexus) */}
      {content.highlights &&
        content.highlights.length > 0 &&
        content.path !== '/business-growth-network' && (
          <section aria-label="Included pages" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div className="space-y-1.5">
                <p className="neo-eyebrow">Directory</p>
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  Pages inside {content.section}
                </h2>
              </div>
              <span className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                {content.highlights.length} dedicated routes
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-12">
              {content.highlights.map((card, idx) => {
                const total = content.highlights!.length;
                const span = getBentoSpan(idx, total);
                const isHeroDark = idx === 0 && total >= 4;
                const surface = isHeroDark
                  ? 'spatial-monolith'
                  : idx % 3 === 1
                    ? 'spatial-parchment'
                    : 'spatial-glass-panel';
                return (
                  <Link
                    key={card.path}
                    to={card.path}
                    className={`group ${span} rounded-[10px] ${surface} spatial-interactive p-6 sm:p-7 flex flex-col justify-between min-h-[178px]`}
                  >
                    <div className="space-y-2.5">
                      <div
                        className={`flex items-center justify-between gap-2 font-mono-tabular text-[10.5px] ${
                          isHeroDark ? 'text-[#C8A96B]' : 'text-[#7D622D] dark:text-[#C8A96B]'
                        }`}
                      >
                        <span>{card.index}</span>
                        <span>{card.status}</span>
                      </div>
                      <h3
                        className={`text-xl font-semibold ${
                          isHeroDark ? 'text-[#FAF7F2]' : 'text-[#3B2F2A] dark:text-[#FAF7F2]'
                        }`}
                      >
                        {card.title}
                      </h3>
                      <p
                        className={`text-sm leading-relaxed ${
                          isHeroDark ? 'text-[#F2E8D6]/85' : 'text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80'
                        }`}
                      >
                        {card.summary}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold pt-6 ${
                        isHeroDark ? 'text-[#C8A96B]' : 'text-[#7D622D] dark:text-[#C8A96B]'
                      }`}
                    >
                      Open page <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

      {/* Editorial Reading Canvas with Floating Frosted TOC Capsule */}
      <div className={hasRail ? 'grid gap-10 lg:grid-cols-12 items-start' : 'max-w-3xl'}>
        {hasRail && (
          <nav
            aria-label="On this page"
            className="hidden lg:block lg:col-span-3 lg:sticky lg:top-24 rounded-[10px] spatial-glass-panel p-5 space-y-3"
          >
            <p className="font-mono-tabular text-[10px] tracking-[0.12em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
              In This Page
            </p>
            <ul className="space-y-2.5 text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              {content.sections.map((section, idx) => (
                <li key={section.heading}>
                  <a
                    href={`#${slugify(section.heading)}`}
                    className="flex items-baseline gap-2.5 hover:text-[#7D622D] dark:hover:text-[#C8A96B] transition-colors"
                  >
                    <span className="font-mono-tabular text-[10px] text-[#7D622D] dark:text-[#C8A96B] shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="leading-snug">{section.heading}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className={hasRail ? 'lg:col-span-9 space-y-12 max-w-3xl' : 'space-y-12'}>
          {content.sections.map((section, secIdx) => (
            <section
              key={section.heading}
              id={slugify(section.heading)}
              className={`space-y-4 scroll-mt-24 ${
                secIdx > 0 ? 'border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 pt-10' : ''
              }`}
            >
              <div className="flex items-baseline gap-3">
                <span className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                  {String(secIdx + 1).padStart(2, '0')}
                </span>
                <h2 className="text-2xl sm:text-[28px] font-semibold leading-snug text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {section.heading}
                </h2>
              </div>
              {section.body.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 48)}
                  className="text-[15.5px] leading-[1.82] text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85"
                >
                  {paragraph}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-2.5 pt-3 text-[15px] leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                  {section.bullets.map((bullet, idx) => (
                    <li
                      key={bullet}
                      className="flex items-baseline gap-3.5 py-2 border-b border-[#3B2F2A]/8 dark:border-[#C8A96B]/10 last:border-b-0"
                    >
                      <span className="font-mono-tabular text-[10.5px] text-[#7D622D] dark:text-[#C8A96B] shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>

      {/* Use Cases */}
      {content.useCases && content.useCases.length > 0 && (
        <section className="space-y-6 border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-12">
          <p className="neo-eyebrow">Practical Scenario</p>
          <div className="grid gap-5 md:grid-cols-12">
            {content.useCases.map((useCase, idx) => (
              <div
                key={useCase.title}
                className={`${
                  content.useCases!.length === 1
                    ? 'md:col-span-9'
                    : idx === 0
                      ? 'md:col-span-7'
                      : 'md:col-span-5'
                } rounded-[10px] spatial-parchment p-7 space-y-3`}
              >
                <h3 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {useCase.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
                  <strong className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">Context:</strong>{' '}
                  {useCase.context}
                </p>
                <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
                  <strong className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">How it helps:</strong>{' '}
                  {useCase.outcome}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Caveats / Verification Notes */}
      {content.caveats && content.caveats.length > 0 && (
        <section className="rounded-[10px] border border-[#B45B4A]/35 bg-[#B45B4A]/[0.06] dark:bg-[#281F1B]/80 backdrop-blur-[10px] p-6 sm:p-7 space-y-3 max-w-3xl">
          <h2 className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] font-semibold text-[#9E4C3C] dark:text-[#E28A79]">
            Scope &amp; Verification Notes
          </h2>
          <ul className="space-y-2 list-disc pl-5 text-sm leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
            {content.caveats.map((caveat) => (
              <li key={caveat}>{caveat}</li>
            ))}
          </ul>
        </section>
      )}

      {/* FAQs */}
      {content.faqs && content.faqs.length > 0 && (
        <div className="border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-12">
          <FaqAccordion items={content.faqs} splitLayout />
        </div>
      )}

      {/* Related Links */}
      {content.relatedLinks.length > 0 && (
        <section className="border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-12 space-y-5">
          <h2 className="text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Continue Reading
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {content.relatedLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className="group rounded-[10px] spatial-glass-panel spatial-interactive p-5 space-y-1.5"
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2] group-hover:text-[#7D622D] dark:group-hover:text-[#C8A96B]">
                  {link.label}{' '}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
                <p className="text-xs leading-relaxed text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                  {link.summary}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Next Step Monolith */}
      <section className="rounded-[12px] spatial-monolith spatial-depth-warm p-2">
        <div className="rounded-[9px] border border-[#C8A96B]/26 px-6 py-9 sm:px-10 sm:py-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="font-mono-tabular text-[10px] tracking-[0.14em] uppercase text-[#C8A96B]">
              Next Step
            </p>
            <h2 className="text-2xl font-semibold text-[#FAF7F2]">
              {content.nextStep.heading}
            </h2>
            <p className="text-sm leading-relaxed text-[#F2E8D6]/82">
              {content.nextStep.description}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to={content.nextStep.primaryPath}
              className="inline-flex items-center gap-2 rounded-[7px] neo-btn-gold px-5 py-2.5 text-sm font-semibold whitespace-nowrap"
            >
              <span>{content.nextStep.primaryLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {content.nextStep.secondaryPath && content.nextStep.secondaryLabel && (
              <Link
                to={content.nextStep.secondaryPath}
                className="inline-flex items-center justify-center rounded-[7px] border border-[#F2E8D6]/30 px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] hover:border-[#C8A96B] transition-colors whitespace-nowrap"
              >
                {content.nextStep.secondaryLabel}
              </Link>
            )}
          </div>
        </div>
      </section>
    </article>
  );
}
