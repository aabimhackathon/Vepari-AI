import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { SeoHead } from '../components/SeoHead.tsx';
import { PROJECT_UPDATES } from '../data/pages/resources.ts';
import {
  fetchPublishedArticle,
  fetchPublishedUpdates,
  type PublicCmsArticleDetail,
  type PublicCmsArticleSummary,
} from '../services/cms/cmsService.ts';
import type { UpdateCategory } from '../types/site.ts';

type UpdatesView = 'all' | UpdateCategory;

interface UpdatesPageProps {
  readonly view?: UpdatesView;
  readonly isArticle?: boolean;
}

const UPDATE_TABS: readonly { id: UpdatesView; label: string; path: string }[] = [
  { id: 'all', label: 'All Updates', path: '/updates' },
  { id: 'announcements', label: 'Announcements', path: '/updates/announcements' },
  { id: 'product-updates', label: 'Product Updates', path: '/updates/product-updates' },
  { id: 'events', label: 'Events', path: '/updates/events' },
  { id: 'media', label: 'Media', path: '/updates/media' },
];

const CATEGORY_LABELS: Record<PublicCmsArticleSummary['category'], string> = {
  ANNOUNCEMENTS: 'Announcements',
  PRODUCT_UPDATES: 'Product Updates',
  EVENTS: 'Events',
  MEDIA: 'Media',
};

const VIEW_META: Record<
  UpdatesView,
  {
    title: string;
    seoTitle: string;
    description: string;
    path: string;
    kicker: string;
    intro: string;
    emptyTitle: string;
    emptyBody: string;
  }
> = {
  all: {
    title: 'News & Updates',
    seoTitle: 'News & Updates — Verified Milestones | VEPARI AI',
    description:
      'Factual development and documentation milestones for VEPARI AI—with zero fabricated announcements, events, or press coverage.',
    path: '/updates',
    kicker: 'Updates · Factual Log',
    intro:
      'Verified milestones and published CMS entries for VEPARI AI. Announcements, events, and media coverage appear here only after real approval and publication.',
    emptyTitle: 'No entries published yet.',
    emptyBody: 'Verified records will appear here once approved for public release.',
  },
  announcements: {
    title: 'Announcements',
    seoTitle: 'Announcements — VEPARI AI',
    description: 'Official announcements from VEPARI AI will be published here once approved.',
    path: '/updates/announcements',
    kicker: 'Updates · Announcements',
    intro: 'Official launch notices, organisational updates, and public disclosures from VEPARI AI.',
    emptyTitle: 'No official announcements published yet.',
    emptyBody:
      'VEPARI AI is currently in its public foundation phase. Commercial launch dates, partnerships, and corporate announcements will be published here only after formal owner verification.',
  },
  'product-updates': {
    title: 'Product Updates',
    seoTitle: 'Product Updates — Engineering & Foundation Milestones | VEPARI AI',
    description: 'Verified architecture, brand-asset, and public website foundation updates for VEPARI AI.',
    path: '/updates/product-updates',
    kicker: 'Updates · Product Updates',
    intro: 'Factual engineering, brand preservation, and public documentation milestones recorded in this repository.',
    emptyTitle: 'No product updates recorded yet.',
    emptyBody: 'Verified product milestones will appear here as they are completed.',
  },
  events: {
    title: 'Events',
    seoTitle: 'Events — VEPARI AI',
    description: 'Upcoming and past VEPARI AI workshops, briefings, and public events once scheduled.',
    path: '/updates/events',
    kicker: 'Updates · Events',
    intro: 'Information on verified public workshops, founder briefings, and community sessions.',
    emptyTitle: 'No events scheduled or recorded yet.',
    emptyBody:
      'No public workshops, webinars, or conferences have been confirmed at this time. Verified dates and registration details will be listed here when scheduled.',
  },
  media: {
    title: 'Media & Press',
    seoTitle: 'Media & Press — VEPARI AI',
    description: 'Verified press mentions, official media releases, and media enquiry guidance for VEPARI AI.',
    path: '/updates/media',
    kicker: 'Updates · Media',
    intro: 'Verified press coverage and official media information. For press enquiries, visit the Media contact channel.',
    emptyTitle: 'No press coverage or media releases published yet.',
    emptyBody:
      'External press mentions and downloadable media kits will be listed here only after verification. Journalists and editors may reach out via the Media contact page.',
  },
};

export default function UpdatesPage({ view = 'all', isArticle = false }: UpdatesPageProps) {
  const { slug } = useParams<{ slug?: string }>();
  const [liveItems, setLiveItems] = useState<PublicCmsArticleSummary[] | null>(null);
  const [liveArticle, setLiveArticle] = useState<PublicCmsArticleDetail | null>(null);
  const [cmsLoading, setCmsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (isArticle && slug) {
      setLiveArticle(null);
      setCmsLoading(true);
      void fetchPublishedArticle(slug)
        .then((data) => {
          if (active && data) setLiveArticle(data);
        })
        .finally(() => {
          if (active) setCmsLoading(false);
        });
    } else if (!isArticle) {
      setLiveItems(null);
      setCmsLoading(true);
      void fetchPublishedUpdates(view)
        .then((items) => {
          if (active && items) setLiveItems(items);
        })
        .finally(() => {
          if (active) setCmsLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [isArticle, slug, view]);

  if (isArticle) {
    if (liveArticle) {
      const breadcrumbs = [
        { label: 'Home', path: '/' },
        { label: 'Updates', path: '/updates' },
        { label: CATEGORY_LABELS[liveArticle.category], path: `/updates/${liveArticle.category.toLowerCase().replace('_', '-')}` },
        { label: liveArticle.title },
      ];
      return (
        <article className="space-y-12 max-w-3xl">
          <SeoHead
            title={liveArticle.seoTitle}
            description={liveArticle.seoDescription}
            path={`/updates/${liveArticle.slug}`}
            breadcrumbs={breadcrumbs}
          />

          <header className="rounded-[14px] spatial-glass-panel p-7 sm:p-11 space-y-5">
            <Breadcrumbs items={breadcrumbs} />
            <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-[10.5px] uppercase tracking-[0.1em] text-[#7D622D] dark:text-[#C8A96B]">
              <span>
                {liveArticle.publishedAt
                  ? new Date(liveArticle.publishedAt).toISOString().slice(0, 10)
                  : 'Published'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_LABELS[liveArticle.category]}</span>
              {liveArticle.authorAttribution && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{liveArticle.authorAttribution}</span>
                </>
              )}
            </div>
            <h1 className="text-3xl sm:text-[40px] font-semibold leading-[1.12] tracking-[-0.015em] text-[#3B2F2A] dark:text-[#FAF7F2]">
              {liveArticle.title}
            </h1>
            <p className="text-base sm:text-lg leading-[1.72] text-[#3B2F2A]/84 dark:text-[#F2E8D6]/84">
              {liveArticle.summary}
            </p>
          </header>

          {liveArticle.coverImageUrl && (
            <img
              src={liveArticle.coverImageUrl}
              alt={liveArticle.coverImageAlt ?? liveArticle.title}
              loading="lazy"
              decoding="async"
              className="w-full rounded-[12px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/18 object-cover max-h-[420px]"
            />
          )}

          <section className="space-y-4 text-[15.5px] leading-[1.82] text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85 whitespace-pre-line">
            {liveArticle.body}
          </section>

          <div className="border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-8 flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/updates"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline underline-offset-4"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              All Updates
            </Link>
            <Link
              to="/contact/general"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2] hover:text-[#7D622D] dark:hover:text-[#C8A96B]"
            >
              Send enquiry <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </article>
      );
    }

    const article = PROJECT_UPDATES.find((entry) => entry.slug === slug);

    if (!article) {
      return (
        <article className="rounded-[14px] spatial-glass-panel p-8 sm:p-12 space-y-6 max-w-3xl">
          <SeoHead
            title="Update Not Found | VEPARI AI"
            description="The requested update article could not be found."
            path={slug ? `/updates/${slug}` : '/updates'}
            noIndex
          />
          <Breadcrumbs
            items={[
              { label: 'Home', path: '/' },
              { label: 'Updates', path: '/updates' },
              { label: 'Not Found' },
            ]}
          />
          <h1 className="text-3xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            This update entry could not be found.
          </h1>
          <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
            The requested article address may have changed, remain in private draft status, or was never published. Browse all verified updates below.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/updates"
              className="inline-flex items-center gap-2 rounded-[7px] neo-btn-primary px-5 py-2.5 text-sm font-semibold"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Updates
            </Link>
            <Link
              to="/updates/product-updates"
              className="inline-flex items-center gap-2 rounded-[7px] neo-btn-secondary px-5 py-2.5 text-sm font-semibold"
            >
              Product Updates
            </Link>
          </div>
        </article>
      );
    }

    const breadcrumbs = [
      { label: 'Home', path: '/' },
      { label: 'Updates', path: '/updates' },
      { label: 'Product Updates', path: '/updates/product-updates' },
      { label: article.title },
    ];

    return (
      <article className="space-y-12 max-w-3xl">
        <SeoHead
          title={`${article.title} | VEPARI AI`}
          description={article.summary}
          path={`/updates/${article.slug}`}
          breadcrumbs={breadcrumbs}
        />

        <header className="rounded-[14px] spatial-glass-panel p-7 sm:p-11 space-y-5">
          <Breadcrumbs items={breadcrumbs} />
          <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-[10.5px] uppercase tracking-[0.1em] text-[#7D622D] dark:text-[#C8A96B]">
            <span>{article.dateLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{article.area}</span>
          </div>
          <h1 className="text-3xl sm:text-[40px] font-semibold leading-[1.12] tracking-[-0.015em] text-[#3B2F2A] dark:text-[#FAF7F2]">
            {article.title}
          </h1>
          <p className="text-base sm:text-lg leading-[1.72] text-[#3B2F2A]/84 dark:text-[#F2E8D6]/84">
            {article.summary}
          </p>
        </header>

        <section className="space-y-5">
          <h2 className="text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Recorded Scope &amp; Details
          </h2>
          <ul className="space-y-3 text-[15px] leading-[1.78] text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
            {article.details.map((detail, idx) => (
              <li
                key={detail}
                className="flex items-baseline gap-3.5 py-2.5 border-b border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 last:border-b-0"
              >
                <span className="font-mono-tabular text-[10.5px] text-[#7D622D] dark:text-[#C8A96B] shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{detail}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[10px] border border-[#5A6B4F]/35 bg-[#5A6B4F]/[0.06] dark:bg-[#23261F]/80 p-5 sm:p-6">
          <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] font-semibold text-[#5A6B4F] dark:text-[#A8BC9B] mb-1">
            Current Status
          </p>
          <p className="text-sm leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
            {article.statusNote}
          </p>
        </section>

        <div className="border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-8 flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/updates"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline underline-offset-4"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All Updates
          </Link>
          <Link
            to="/contact/general"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2] hover:text-[#7D622D] dark:hover:text-[#C8A96B]"
          >
            Send enquiry <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </article>
    );
  }

  const meta = VIEW_META[view];
  const staticEntries =
    view === 'all'
      ? PROJECT_UPDATES
      : PROJECT_UPDATES.filter((item) => item.category === view);

  const hasLiveResults = liveItems !== null;
  const breadcrumbs =
    view === 'all'
      ? [{ label: 'Home', path: '/' }, { label: 'News & Updates' }]
      : [
          { label: 'Home', path: '/' },
          { label: 'News & Updates', path: '/updates' },
          { label: meta.title },
        ];

  return (
    <div className="space-y-12">
      <SeoHead
        title={meta.seoTitle}
        description={meta.description}
        path={meta.path}
        breadcrumbs={breadcrumbs}
      />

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
            {cmsLoading
              ? 'Checking CMS…'
              : hasLiveResults
                ? 'Live CMS Feed'
                : 'Verified Static Log'}
          </div>
        </div>

        <nav
          aria-label="Updates categories"
          className="flex flex-wrap gap-2 pt-4 border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/18"
        >
          {UPDATE_TABS.map((tab) => {
            const active = view === tab.id;
            return (
              <Link
                key={tab.path}
                to={tab.path}
                className={`rounded-[6px] px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'neo-nav-active'
                    : 'neo-btn-secondary hover:border-[#7D622D] dark:hover:border-[#C8A96B]'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {hasLiveResults && liveItems.length > 0 ? (
        <div className="space-y-5 max-w-4xl">
          {liveItems.map((entry, idx) => (
            <article
              key={entry.slug}
              className={`rounded-[12px] ${
                idx === 0 ? 'spatial-glass-panel border-t-2 border-t-[#C8A96B]' : 'spatial-parchment'
              } p-7 sm:p-8 grid gap-4 sm:grid-cols-12`}
            >
              <div className="sm:col-span-3 space-y-1">
                <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[#7D622D] dark:text-[#C8A96B]">
                  {entry.publishedAt ? new Date(entry.publishedAt).toISOString().slice(0, 10) : 'Published'}
                </p>
                <p className="text-xs font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {CATEGORY_LABELS[entry.category]}
                </p>
              </div>
              <div className="sm:col-span-9 space-y-3">
                <h2 className="text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  <Link
                    to={`/updates/${entry.slug}`}
                    className="hover:text-[#7D622D] dark:hover:text-[#C8A96B] transition-colors"
                  >
                    {entry.title}
                  </Link>
                </h2>
                <p className="text-sm leading-relaxed text-[#3B2F2A]/84 dark:text-[#F2E8D6]/84">
                  {entry.summary}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {entry.authorAttribution && (
                    <p className="text-xs text-[#5A6B4F] dark:text-[#A8BC9B]">
                      {entry.authorAttribution}
                    </p>
                  )}
                  <Link
                    to={`/updates/${entry.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline underline-offset-4 whitespace-nowrap"
                  >
                    Read article
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : !hasLiveResults && staticEntries.length > 0 ? (
        <div className="space-y-5 max-w-4xl">
          {staticEntries.map((entry, idx) => (
            <article
              key={entry.slug}
              className={`rounded-[12px] ${
                idx === 0 ? 'spatial-glass-panel border-t-2 border-t-[#C8A96B]' : 'spatial-parchment'
              } p-7 sm:p-8 grid gap-4 sm:grid-cols-12`}
            >
              <div className="sm:col-span-3 space-y-1">
                <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[#7D622D] dark:text-[#C8A96B]">
                  {entry.dateLabel}
                </p>
                <p className="text-xs font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {entry.area}
                </p>
              </div>
              <div className="sm:col-span-9 space-y-3">
                <h2 className="text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  <Link
                    to={`/updates/${entry.slug}`}
                    className="hover:text-[#7D622D] dark:hover:text-[#C8A96B] transition-colors"
                  >
                    {entry.title}
                  </Link>
                </h2>
                <p className="text-sm leading-relaxed text-[#3B2F2A]/84 dark:text-[#F2E8D6]/84">
                  {entry.summary}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-[#5A6B4F] dark:text-[#A8BC9B]">
                    {entry.statusNote}
                  </p>
                  <Link
                    to={`/updates/${entry.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline underline-offset-4 whitespace-nowrap"
                  >
                    Read milestone
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="rounded-[12px] spatial-parchment p-8 sm:p-11 space-y-4 max-w-3xl">
          <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#7D622D] dark:text-[#C8A96B]">
            Honest Empty State
          </p>
          <h2 className="text-2xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            {meta.emptyTitle}
          </h2>
          <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
            {meta.emptyBody}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/updates/product-updates"
              className="inline-flex items-center gap-2 rounded-[7px] neo-btn-primary px-5 py-2.5 text-sm font-semibold"
            >
              View Product Updates
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {view === 'media' && (
              <Link
                to="/contact/media"
                className="inline-flex items-center gap-2 rounded-[7px] neo-btn-secondary px-5 py-2.5 text-sm font-semibold"
              >
                Media Enquiries
              </Link>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
