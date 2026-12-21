import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { FLAT_NAV_INDEX } from '../data/navigation.ts';

export default function NotFoundPage() {
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return FLAT_NAV_INDEX.filter(
      (entry) =>
        entry.title.toLowerCase().includes(q) ||
        entry.group.toLowerCase().includes(q) ||
        entry.path.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q),
    ).slice(0, 6);
  }, [query]);

  return (
    <section className="relative rounded-[14px] spatial-monolith spatial-depth-warm p-3 my-6 max-w-3xl">
      <div className="rounded-[10px] border border-[#C8A96B]/28 p-8 sm:p-14 space-y-8">
        <SeoHead
          title="Page Not Found (404)"
          description="The requested public page on VEPARI AI could not be found."
          path="/404"
          noIndex
        />

        <div className="space-y-4">
          <p className="font-mono-tabular text-xs font-medium tracking-[0.16em] uppercase text-[#E28A79]">
            Error 404 · Route Unavailable
          </p>
          <h1 className="text-3xl sm:text-5xl font-semibold leading-tight text-[#FAF7F2]">
            This coordinate could not be found.
          </h1>
          <p className="text-base leading-relaxed text-[#F2E8D6]/82 max-w-xl">
            The address you visited may have moved or does not exist on the public VEPARI AI website. Search for a page below or jump to a core section.
          </p>
        </div>

        <div className="space-y-3">
          <label htmlFor="not-found-search" className="sr-only">
            Search public VEPARI AI pages
          </label>
          <div className="flex items-center gap-3 rounded-[7px] border border-[#C8A96B]/35 bg-[#1F1815]/60 px-4 py-3">
            <Search className="h-4 w-4 text-[#C8A96B] shrink-0" aria-hidden="true" />
            <input
              id="not-found-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search accounting, transitions, schemes, contact…"
              className="w-full bg-transparent text-sm text-[#FAF7F2] placeholder:text-[#F2E8D6]/75 focus:outline-none"
            />
          </div>

          {query.trim().length > 0 && (
            <div className="rounded-[7px] border border-[#C8A96B]/22 bg-[#1F1815]/75 divide-y divide-[#F2E8D6]/12">
              {matches.length > 0 ? (
                matches.map((entry) => (
                  <Link
                    key={entry.path}
                    to={entry.path}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-[#FAF7F2] hover:bg-[#C8A96B]/18 transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="block font-mono-tabular text-[10px] uppercase tracking-[0.1em] text-[#C8A96B]">
                        {entry.group}
                      </span>
                      <span className="block truncate font-semibold">{entry.title}</span>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C8A96B]" aria-hidden="true" />
                  </Link>
                ))
              ) : (
                <p className="px-4 py-3 text-xs text-[#F2E8D6]/75">
                  No public pages matched &ldquo;{query}&rdquo;.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-[7px] neo-btn-gold px-6 py-2.5 text-sm font-semibold"
          >
            Return to Homepage
          </Link>
          <Link
            to="/platform"
            className="inline-flex items-center justify-center rounded-[7px] border border-[#F2E8D6]/30 px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] hover:border-[#C8A96B] transition-colors"
          >
            Platform Overview
          </Link>
          <Link
            to="/business-growth-network"
            className="inline-flex items-center justify-center rounded-[7px] border border-[#F2E8D6]/30 px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] hover:border-[#C8A96B] transition-colors"
          >
            Growth Network
          </Link>
          <Link
            to="/resources"
            className="inline-flex items-center justify-center rounded-[7px] border border-[#F2E8D6]/30 px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] hover:border-[#C8A96B] transition-colors"
          >
            Resources
          </Link>
        </div>
      </div>
    </section>
  );
}

