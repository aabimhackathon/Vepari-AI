import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { FaqAccordion } from '../components/FaqAccordion.tsx';
import { SeoHead } from '../components/SeoHead.tsx';
import { EmptySearchState } from '../components/SystemStates.tsx';
import {
  BUSINESS_GUIDES,
  GENERAL_FAQS,
  GLOSSARY_TERMS,
} from '../data/pages/resources.ts';

type ResourcesView = 'overview' | 'guides' | 'knowledge' | 'faq' | 'glossary';

interface ResourcesPageProps {
  readonly view: ResourcesView;
}

export function ResourcesPage({ view }: ResourcesPageProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');

  const metaByView: Record<
    ResourcesView,
    { title: string; seoTitle: string; description: string; path: string; kicker: string; intro: string }
  > = {
    overview: {
      title: 'Resources & Practical Guidance',
      seoTitle: 'Resources — Guides, Knowledge Centre, FAQs & Glossary | VEPARI AI',
      description: 'Browse educational business guides, core knowledge topics, FAQs, glossary definitions, and factual VEPARI AI project updates.',
      path: '/resources',
      kicker: 'Resources',
      intro: 'Educational explanations, plain-language definitions, and factual updates designed to help entrepreneurs reason clearly without hype or fabricated news.',
    },
    guides: {
      title: 'Business Guides',
      seoTitle: 'Business Guides — Practical Foundations | VEPARI AI',
      description: 'Read foundational VEPARI AI guides on idea validation, entity selection questions, cash versus profit, double-entry bookkeeping, and capital readiness.',
      path: '/resources/business-guides',
      kicker: 'Resources · Guides',
      intro: 'Structured checklists covering early validation, financial discipline, paperwork hygiene, and funding preparation.',
    },
    knowledge: {
      title: 'Knowledge Centre',
      seoTitle: 'Knowledge Centre — VEPARI AI',
      description: 'Explore core business, accounting, compliance, and ecosystem concepts explained simply for Indian entrepreneurs.',
      path: '/resources/knowledge-centre',
      kicker: 'Resources · Knowledge Centre',
      intro: 'A central reading room linking foundational platform capabilities, lifecycle guides, and statutory terminology in one place.',
    },
    faq: {
      title: 'Frequently Asked Questions',
      seoTitle: 'Frequently Asked Questions — VEPARI AI',
      description: 'Clear answers about what VEPARI AI is, its public website boundary, Business Growth Network sections, readiness status, and privacy.',
      path: '/resources/frequently-asked-questions',
      kicker: 'Resources · FAQs',
      intro: 'Straightforward answers on platform scope, public website boundaries, readiness transparency, and how VEPARI AI approaches privacy.',
    },
    glossary: {
      title: 'Business & Platform Glossary',
      seoTitle: 'Glossary — Business & Accounting Terms | VEPARI AI',
      description: 'Plain-language glossary explaining double-entry bookkeeping, working capital, MSME, GSTIN, Business Memory, and related terms.',
      path: '/resources/glossary',
      kicker: 'Resources · Glossary',
      intro: 'Concise definitions for everyday financial, statutory, and VEPARI AI architectural terms.',
    },
  };

  const meta = metaByView[view];

  const guideCategories = ['All', 'Getting Started', 'Financial Discipline', 'Compliance', 'Growth Readiness'];
  const glossaryCategories = ['All', 'Finance & Tax', 'Business Structure', 'Operations', 'Growth & Ecosystem'];

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BUSINESS_GUIDES.filter((guide) => {
      const catMatch = category === 'All' || guide.category === category;
      const textMatch =
        !q ||
        guide.title.toLowerCase().includes(q) ||
        guide.summary.toLowerCase().includes(q) ||
        guide.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [category, query]);

  const filteredGlossary = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY_TERMS.filter((item) => {
      const catMatch = category === 'All' || item.category === category;
      const textMatch =
        !q ||
        item.term.toLowerCase().includes(q) ||
        item.definition.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [category, query]);

  const breadcrumbs =
    view === 'overview'
      ? [{ label: 'Home', path: '/' }, { label: meta.title }]
      : [
          { label: 'Home', path: '/' },
          { label: 'Resources', path: '/resources' },
          { label: meta.title },
        ];

  return (
    <div className="space-y-14">
      <SeoHead
        title={meta.seoTitle}
        description={meta.description}
        path={meta.path}
        breadcrumbs={breadcrumbs}
        faqs={view === 'faq' ? GENERAL_FAQS : undefined}
      />

      {/* Editorial Reading-Room Masthead */}
      <header className="rounded-[14px] spatial-glass-panel p-7 sm:p-11 lg:p-12 space-y-5">
        <Breadcrumbs items={breadcrumbs} />
        <div className="grid gap-6 lg:grid-cols-12 items-end">
          <div className="lg:col-span-9 space-y-3">
            <p className="neo-eyebrow">{meta.kicker}</p>
            <h1 className="text-3xl sm:text-[46px] font-semibold leading-[1.08] tracking-[-0.02em] text-[#3B2F2A] dark:text-[#FAF7F2]">
              {meta.title}
            </h1>
            <p className="text-base sm:text-lg leading-[1.72] text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 max-w-[62ch]">
              {meta.intro}
            </p>
          </div>
          <div className="lg:col-span-3 lg:text-right font-mono-tabular text-[10.5px] uppercase tracking-[0.1em] text-[#7D622D] dark:text-[#C8A96B]">
            Reading Room
          </div>
        </div>
      </header>

      {view === 'overview' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-12 items-stretch">
          <Link
            to="/resources/business-guides"
            className="group lg:col-span-7 rounded-[12px] spatial-monolith spatial-depth-warm p-8 sm:p-10 flex flex-col justify-between min-h-[240px] transition-transform duration-200 hover:-translate-y-1"
          >
            <div className="space-y-3">
              <span className="font-mono-tabular text-[10.5px] tracking-[0.12em] uppercase text-[#C8A96B]">
                01 · Flagship Collection
              </span>
              <h2 className="text-3xl font-semibold text-[#FAF7F2]">Business Guides</h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#F2E8D6]/84 max-w-md">
                Foundational checklists from idea validation and entity choice to cash visibility and capital readiness.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8A96B] pt-8">
              Open guides <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
            </span>
          </Link>

          <Link
            to="/resources/knowledge-centre"
            className="group lg:col-span-5 rounded-[12px] spatial-parchment spatial-interactive p-8 flex flex-col justify-between min-h-[240px]"
          >
            <div className="space-y-3">
              <span className="font-mono-tabular text-[10.5px] tracking-[0.12em] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                02 · Tracks
              </span>
              <h2 className="text-2xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                Knowledge Centre
              </h2>
              <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
                Structured reading paths linking operations, finance, compliance, and the Business Growth Network.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] pt-6">
              Open centre <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>

          <div className="lg:col-span-12 border-y border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 divide-y divide-[#3B2F2A]/12 dark:divide-[#C8A96B]/14">
            {[
              { idx: '03', label: 'Entrepreneurship Library', path: '/resources/entrepreneurship', summary: 'Idea validation, legal structure questions, and official MSME portals.' },
              { idx: '04', label: 'Finance & Accounting', path: '/resources/finance-and-accounting', summary: 'Double-entry discipline, cash flow clarity, and tax filing portals.' },
              { idx: '05', label: 'Banking & Credit', path: '/resources/banking-and-credit', summary: 'Banking hygiene, capital readiness, and institutional finance references.' },
              { idx: '06', label: 'Government Schemes', path: '/resources/government-schemes', summary: 'Direct links to official government portals for independent verification.' },
              { idx: '07', label: 'Compliance & Statutory Portals', path: '/resources/compliance', summary: 'Authoritative GST, Income Tax, MCA, EPFO, and ESIC portal directory.' },
              { idx: '08', label: 'Templates & Checklists', path: '/resources/templates', summary: 'Forthcoming worksheet catalogue awaiting editorial review.' },
              { idx: '09', label: 'Frequently Asked Questions', path: '/resources/frequently-asked-questions', summary: 'Direct answers on scope, ecosystem pillars, privacy, and readiness.' },
              { idx: '10', label: 'Glossary', path: '/resources/glossary', summary: 'Plain-language financial, structural, and platform definitions.' },
              { idx: '11', label: 'News & Updates', path: '/updates', summary: 'Verified engineering and brand-asset milestones without hype.' },
            ].map((row) => (
              <Link
                key={row.path}
                to={row.path}
                className="group grid gap-2 sm:grid-cols-12 items-baseline py-5 px-3 -mx-3 rounded-[6px] hover:bg-[#FAF7F2]/55 dark:hover:bg-[#3B2F2A]/35 transition-colors"
              >
                <span className="sm:col-span-1 font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                  {row.idx}
                </span>
                <span className="sm:col-span-4 text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2] group-hover:text-[#7D622D] dark:group-hover:text-[#C8A96B] transition-colors">
                  {row.label}
                </span>
                <span className="sm:col-span-6 text-sm text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                  {row.summary}
                </span>
                <span className="sm:col-span-1 sm:text-right text-[#7D622D] dark:text-[#C8A96B]">
                  <ArrowUpRight className="inline h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {view === 'guides' && (
        <div className="space-y-8">
          <div className="sticky top-[74px] z-20 flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-[10px] neo-glass-bar p-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter guides by category">
              {guideCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-[6px] px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    category === cat
                      ? 'neo-nav-active'
                      : 'text-[#3B2F2A]/80 hover:bg-[#F2E8D6]/70 dark:text-[#F2E8D6]/80 dark:hover:bg-[#3B2F2A]/50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter guides…"
              aria-label="Filter business guides"
              className="w-full md:w-60 rounded-[6px] neo-inset-well px-3.5 py-2 text-sm text-[#3B2F2A] dark:text-[#F2E8D6]"
            />
          </div>

          {filteredGuides.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-12">
              {filteredGuides.map((guide, idx) => (
                <article
                  key={guide.id}
                  className={`${
                    idx === 0
                      ? 'md:col-span-12 spatial-monolith p-8 sm:p-10'
                      : idx % 2 === 1
                        ? 'md:col-span-7 spatial-glass-panel p-7'
                        : 'md:col-span-5 spatial-parchment p-7'
                  } rounded-[12px] flex flex-col justify-between gap-6`}
                >
                  <div className="space-y-3">
                    <p className={`font-mono-tabular text-[10.5px] uppercase tracking-[0.1em] ${idx === 0 ? 'text-[#C8A96B]' : 'text-[#7D622D] dark:text-[#C8A96B]'}`}>
                      {guide.category}
                    </p>
                    <h2 className={`text-2xl font-semibold ${idx === 0 ? 'text-[#FAF7F2]' : 'text-[#3B2F2A] dark:text-[#FAF7F2]'}`}>
                      {guide.title}
                    </h2>
                    <p className={`text-sm leading-relaxed max-w-2xl ${idx === 0 ? 'text-[#F2E8D6]/84' : 'text-[#3B2F2A]/84 dark:text-[#F2E8D6]/84'}`}>
                      {guide.summary}
                    </p>
                    <ul className={`list-disc pl-5 space-y-1.5 text-sm pt-1 ${idx === 0 ? 'text-[#F2E8D6]/80' : 'text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80'}`}>
                      {guide.keyPoints.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    to={guide.relatedPath}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:underline underline-offset-4 ${idx === 0 ? 'text-[#C8A96B]' : 'text-[#7D622D] dark:text-[#C8A96B]'}`}
                  >
                    Related: {guide.relatedLabel} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <EmptySearchState
              query={query}
              onReset={() => {
                setQuery('');
                setCategory('All');
              }}
            />
          )}
        </div>
      )}

      {view === 'knowledge' && (
        <div className="space-y-6">
          {[
            {
              index: '01',
              heading: 'Starting With Clarity',
              body: 'Before registering a company or buying stock, separate assumptions from verified facts. Use the Explore stage guide and Entity Selection checklist alongside qualified advice.',
              links: [
                { label: 'Explore Stage', path: '/business-journey/explore' },
                { label: 'Establish Stage', path: '/business-journey/establish' },
              ],
              surface: 'spatial-glass-panel',
            },
            {
              index: '02',
              heading: 'Keeping Trustworthy Books',
              body: 'Double-entry discipline, exact decimal arithmetic, clear cash-versus-profit reading, and immutable audit trails protect small businesses when scaling or facing statutory reviews.',
              links: [
                { label: 'Accounting Foundation', path: '/platform/accounting' },
                { label: 'Financial Intelligence', path: '/platform/financial-intelligence' },
              ],
              surface: 'spatial-monolith',
              dark: true,
            },
            {
              index: '03',
              heading: 'Understanding the Business Growth Network',
              body: 'Connect, Guidance, Funding, and Business Services complement internal operations—bringing external relationships, advisory, capital readiness, and statutory checklists into one coordinated framework.',
              links: [
                { label: 'Business Growth Network', path: '/business-growth-network' },
                { label: 'Glossary', path: '/resources/glossary' },
              ],
              surface: 'spatial-parchment',
            },
          ].map((track) => (
            <section
              key={track.heading}
              className={`rounded-[12px] ${track.surface} p-7 sm:p-10 grid gap-6 lg:grid-cols-12 items-start`}
            >
              <div className="lg:col-span-3 space-y-1">
                <span className={`font-wordmark text-3xl font-semibold ${track.dark ? 'text-[#C8A96B]' : 'text-[#7D622D] dark:text-[#C8A96B]'}`}>
                  {track.index}
                </span>
                <p className={`font-mono-tabular text-[10px] uppercase tracking-[0.12em] ${track.dark ? 'text-[#F2E8D6]/75' : 'text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75'}`}>
                  Reading Track
                </p>
              </div>
              <div className="lg:col-span-9 space-y-4">
                <h2 className={`text-2xl sm:text-3xl font-semibold ${track.dark ? 'text-[#FAF7F2]' : 'text-[#3B2F2A] dark:text-[#FAF7F2]'}`}>
                  {track.heading}
                </h2>
                <p className={`text-[15px] leading-[1.78] max-w-3xl ${track.dark ? 'text-[#F2E8D6]/85' : 'text-[#3B2F2A]/84 dark:text-[#F2E8D6]/84'}`}>
                  {track.body}
                </p>
                <div className="flex flex-wrap gap-6 pt-2">
                  {track.links.map((link) => (
                    <Link
                      key={link.path}
                      to={link.path}
                      className={`inline-flex items-center gap-1.5 text-sm font-semibold hover:underline underline-offset-4 ${track.dark ? 'text-[#C8A96B]' : 'text-[#7D622D] dark:text-[#C8A96B]'}`}
                    >
                      {link.label} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

      {view === 'faq' && <FaqAccordion items={GENERAL_FAQS} heading="All Frequently Asked Questions" splitLayout />}

      {view === 'glossary' && (
        <div className="space-y-8">
          <div className="sticky top-[74px] z-20 flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-[10px] neo-glass-bar p-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter glossary by category">
              {glossaryCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-[6px] px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    category === cat
                      ? 'neo-nav-active'
                      : 'text-[#3B2F2A]/80 hover:bg-[#F2E8D6]/70 dark:text-[#F2E8D6]/80 dark:hover:bg-[#3B2F2A]/50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search terms…"
              aria-label="Search glossary terms"
              className="w-full md:w-60 rounded-[6px] neo-inset-well px-3.5 py-2 text-sm text-[#3B2F2A] dark:text-[#F2E8D6]"
            />
          </div>

          {filteredGlossary.length > 0 ? (
            <dl className="divide-y divide-[#3B2F2A]/12 dark:divide-[#C8A96B]/14 border-y border-[#3B2F2A]/12 dark:border-[#C8A96B]/16">
              {filteredGlossary.map((entry) => (
                <div key={entry.term} className="grid gap-2 sm:grid-cols-12 py-5 px-2">
                  <dt className="sm:col-span-4 space-y-0.5">
                    <div className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                      {entry.term}
                    </div>
                    <div className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[#7D622D] dark:text-[#C8A96B]">
                      {entry.category}
                    </div>
                  </dt>
                  <dd className="sm:col-span-8 text-sm leading-[1.72] text-[#3B2F2A]/84 dark:text-[#F2E8D6]/84">
                    {entry.definition}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <EmptySearchState
              query={query}
              onReset={() => {
                setQuery('');
                setCategory('All');
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
