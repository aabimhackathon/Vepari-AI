import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Clock } from 'lucide-react';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { SeoHead } from '../components/SeoHead.tsx';
import { RESOURCE_TOPIC_PAGES } from '../data/pages/resourceLibrary.ts';

export default function ResourceTopicPage() {
  const { pathname } = useLocation();
  const data = RESOURCE_TOPIC_PAGES[pathname];

  if (!data) {
    return <Navigate to="/404" replace />;
  }

  const breadcrumbs = [
    { label: 'Home', path: '/' },
    { label: 'Resources', path: '/resources' },
    { label: data.title },
  ];

  return (
    <article className="space-y-14">
      <SeoHead
        title={data.seoTitle}
        description={data.seoDescription}
        path={data.path}
        breadcrumbs={breadcrumbs}
      />

      <header className="rounded-[14px] spatial-glass-panel p-7 sm:p-11 lg:p-12 space-y-5">
        <Breadcrumbs items={breadcrumbs} />
        <div className="grid gap-6 lg:grid-cols-12 items-end">
          <div className="lg:col-span-9 space-y-3">
            <p className="neo-eyebrow">{data.kicker}</p>
            <h1 className="text-3xl sm:text-[44px] font-semibold leading-[1.09] tracking-[-0.02em] text-[#3B2F2A] dark:text-[#FAF7F2]">
              {data.title}
            </h1>
            <p className="text-base sm:text-lg leading-[1.72] text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 max-w-[64ch]">
              {data.intro}
            </p>
          </div>
          <div className="lg:col-span-3 lg:text-right font-mono-tabular text-[10.5px] uppercase tracking-[0.1em] text-[#7D622D] dark:text-[#C8A96B]">
            {data.templates ? 'Forthcoming Catalogue' : 'Reference Library'}
          </div>
        </div>
      </header>

      <div className="space-y-10 max-w-3xl">
        {data.sections.map((section, idx) => (
          <section
            key={section.heading}
            className={`space-y-4 ${idx > 0 ? 'border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-10' : ''}`}
          >
            <div className="flex items-baseline gap-3">
              <span className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <h2 className="text-2xl sm:text-[27px] font-semibold leading-snug text-[#3B2F2A] dark:text-[#FAF7F2]">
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
              <ul className="space-y-2.5 pt-2 text-[15px] leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                {section.bullets.map((bullet, bulletIdx) => (
                  <li
                    key={bullet}
                    className="flex items-baseline gap-3.5 py-2 border-b border-[#3B2F2A]/8 dark:border-[#C8A96B]/10 last:border-b-0"
                  >
                    <span className="font-mono-tabular text-[10.5px] text-[#7D622D] dark:text-[#C8A96B] shrink-0">
                      {String(bulletIdx + 1).padStart(2, '0')}
                    </span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {data.templates && data.templates.length > 0 && (
        <section aria-label="Forthcoming templates catalogue" className="space-y-6">
          <div className="space-y-1.5">
            <p className="neo-eyebrow">Planned Releases</p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              Forthcoming Templates
            </h2>
            <p className="text-sm text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78 max-w-2xl">
              Download links are intentionally withheld until each worksheet completes editorial and professional verification.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {data.templates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-[12px] spatial-parchment p-7 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10.5px] uppercase tracking-[0.09em] text-[#7D622D] dark:text-[#C8A96B]">
                    <span>{tpl.category}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {tpl.status}
                    </span>
                  </div>
                  <h3 className="text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                    {tpl.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
                    {tpl.purpose}
                  </p>
                </div>
                <div className="border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-3 flex items-center justify-between text-xs text-[#3B2F2A]/72 dark:text-[#F2E8D6]/72">
                  <span>Planned format: {tpl.plannedFormat}</span>
                  <span className="font-mono-tabular text-[10px] uppercase tracking-[0.08em]">
                    Not yet released
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {data.sources && data.sources.length > 0 && (
        <section aria-label="Authoritative official portals" className="space-y-6">
          <div className="space-y-1.5">
            <p className="neo-eyebrow">Authoritative Sources</p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              Official External Portals
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {data.sources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-[12px] spatial-glass-panel spatial-interactive p-6 sm:p-7 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[#5A6B4F] dark:text-[#A8BC9B]">
                      {src.domain}
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#FAF7F2] group-hover:text-[#7D622D] dark:group-hover:text-[#C8A96B] transition-colors">
                    {src.name}
                  </h3>
                  <p className="text-xs font-medium text-[#7D622D] dark:text-[#C8A96B]">
                    {src.authority}
                  </p>
                  <p className="text-sm leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82 pt-1">
                    {src.scope}
                  </p>
                </div>
                <p className="border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 pt-3 font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                  Link reviewed: {src.reviewedDate} · Opens official site
                </p>
              </a>
            ))}
          </div>

          {data.sourceDisclaimer && (
            <div className="rounded-[10px] border border-[#B45B4A]/35 bg-[#B45B4A]/[0.06] dark:bg-[#281F1B]/80 backdrop-blur-[10px] p-5 sm:p-6 max-w-3xl">
              <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] font-semibold text-[#9E4C3C] dark:text-[#E28A79] mb-1.5">
                Verification Notice
              </p>
              <p className="text-sm leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
                {data.sourceDisclaimer}
              </p>
            </div>
          )}
        </section>
      )}

      {data.relatedLinks.length > 0 && (
        <section className="border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/16 pt-12 space-y-5">
          <h2 className="text-xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Continue Reading
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {data.relatedLinks.map((link) => (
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
    </article>
  );
}
