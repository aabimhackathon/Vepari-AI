import { useMemo, useState } from 'react';
import { SUPPORTED_LANGUAGES } from '@vepari/i18n-heritage';
import { ContentPage } from './ContentPage.tsx';
import { PLATFORM_PAGES } from '../data/pages/platform.ts';

export default function MultilingualPage() {
  const [dirFilter, setDirFilter] = useState<'all' | 'ltr' | 'rtl'>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SUPPORTED_LANGUAGES.filter((lang) => {
      const dirOk = dirFilter === 'all' || lang.direction === dirFilter;
      const textOk =
        !q ||
        lang.englishName.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q);
      return dirOk && textOk;
    });
  }, [dirFilter, search]);

  return (
    <div className="space-y-16">
      <ContentPage content={PLATFORM_PAGES['/platform/multilingual']} archetype="platform" />

      <section aria-label="23-language foundation registry" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="neo-eyebrow">Live Shared Package Registry</p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              23-Language Foundation Registry
            </h2>
            <p className="text-sm text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Imported directly from `@vepari/i18n-heritage`. Translations expand progressively across verification tiers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-[8px] spatial-glass-panel p-2">
            {(['all', 'ltr', 'rtl'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDirFilter(dir)}
                className={`rounded-[5px] px-3 py-1.5 font-mono-tabular text-[10.5px] uppercase font-semibold transition-all cursor-pointer ${
                  dirFilter === dir
                    ? 'neo-nav-active'
                    : 'text-[#3B2F2A]/78 hover:bg-[#F2E8D6]/70 dark:text-[#F2E8D6]/78 dark:hover:bg-[#3B2F2A]/50'
                }`}
              >
                {dir === 'all' ? 'All Scripts' : dir}
              </button>
            ))}
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search language…"
              aria-label="Filter languages"
              className="w-40 sm:w-44 rounded-[5px] neo-inset-well px-3 py-1.5 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-[12px] spatial-glass-panel">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#3B2F2A]/6 dark:bg-[#16110E]/60 font-mono-tabular text-[10.5px] uppercase tracking-[0.09em] text-[#7D622D] dark:text-[#C8A96B]">
              <tr>
                <th className="px-5 py-3.5">Code</th>
                <th className="px-5 py-3.5">Language</th>
                <th className="px-5 py-3.5">Native Script</th>
                <th className="px-5 py-3.5">Direction</th>
                <th className="px-5 py-3.5">Verification Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3B2F2A]/10 dark:divide-[#C8A96B]/12">
              {filtered.map((lang) => (
                <tr key={lang.code} className="hover:bg-[#F2E8D6]/40 dark:hover:bg-[#3B2F2A]/35 transition-colors">
                  <td className="px-5 py-3 font-mono-tabular text-xs">{lang.code}</td>
                  <td className="px-5 py-3 font-medium">{lang.englishName}</td>
                  <td className="px-5 py-3" dir={lang.direction}>
                    {lang.nativeName}
                  </td>
                  <td className="px-5 py-3 font-mono-tabular text-xs uppercase">
                    {lang.direction}
                  </td>
                  <td className="px-5 py-3 font-mono-tabular text-xs">
                    Tier {lang.verificationTier}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
