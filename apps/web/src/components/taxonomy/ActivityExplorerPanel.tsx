import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import {
  searchTaxonomyNodes,
  type TaxonomySearchHitDto,
} from '../../services/taxonomy/taxonomyApiClient.ts';
import { EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

const QUICK_EXAMPLES = [
  'bakery',
  'mobile phone repair',
  'cotton textile manufacturing',
  'wholesale grocery',
  'software development',
  'online clothing store',
  'dairy farming',
  'digital marketing agency',
  'kirana',
  'handloom',
  'tiffin',
] as const;

export function ActivityExplorerPanel({
  country,
  languageCode,
  onSelectNode,
  onAssignToBusiness,
}: {
  readonly country: string;
  readonly languageCode: string;
  readonly onSelectNode: (nodeId: string) => void;
  readonly onAssignToBusiness: (nodeId: string) => void;
}) {
  const [query, setQuery] = useState('bakery');
  const [hits, setHits] = useState<readonly TaxonomySearchHitDto[]>([]);
  const [searchNote, setSearchNote] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(
    async (term: string) => {
      setLoading(true);
      setError(null);
      const res = await searchTaxonomyNodes({
        q: term,
        country: country || undefined,
        lang: languageCode,
      });
      setLoading(false);
      if (!res.ok || !res.data) {
        setHits([]);
        setError(res.error?.message ?? 'Taxonomy search service unavailable.');
        return;
      }
      setHits(res.data.hits);
      setSearchNote(res.data.semanticSearchNote);
    },
    [country, languageCode],
  );

  useEffect(() => {
    void runSearch(query);
  }, [country, languageCode]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void runSearch(query);
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/85 dark:bg-[#241C18]/85 p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7D622D] dark:text-[#C8A96B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search business activity, local term (e.g. kirana, handloom, tiffin), or NIC/ISIC code…"
              className="neo-inset-well w-full pl-9 pr-3 py-2 text-sm rounded-[4px]"
            />
          </div>
          <button
            type="submit"
            className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer"
          >
            Search Activities
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mr-1">
            Quick examples:
          </span>
          {QUICK_EXAMPLES.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => {
                setQuery(term);
                void runSearch(term);
              }}
              className={`px-2 py-0.5 rounded-[4px] border transition-colors cursor-pointer ${
                query.toLowerCase() === term
                  ? 'border-[#C8A96B] bg-[#F2E8D6] dark:bg-[#3B221E] font-semibold'
                  : 'border-[#3B2F2A]/14 dark:border-[#F2E8D6]/14 hover:border-[#C8A96B]'
              }`}
            >
              {term}
            </button>
          ))}
        </div>

        {searchNote && (
          <p className="text-[11px] text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
            {searchNote}
          </p>
        )}
      </form>

      {loading ? (
        <div className="neo-inset-well rounded-[8px] p-8 text-center text-sm text-[#7D622D] dark:text-[#C8A96B]">
          Matching activities, keywords, synonyms, and codes…
        </div>
      ) : error ? (
        <EmptyStateCard title="Activity Explorer Unavailable" description={error} />
      ) : hits.length === 0 ? (
        <EmptyStateCard
          icon={<Search className="h-5 w-5" />}
          title="No matching business activities"
          description="Try broader keywords (for example dairy, retail, garment, repair, solar, or software) or inspect the Industry Directory tab."
        />
      ) : (
        <div className="space-y-3">
          {hits.map((hit) => (
            <div
              key={hit.node.id}
              className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/80 dark:bg-[#241C18]/80 p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B]">
                      {hit.node.code}
                    </span>
                    <StatusBadge label={`L${hit.node.level} · ${hit.node.macroSectorTier}`} tone="bronze" />
                    <span className="font-mono-tabular text-[11px] text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65">
                      Match score: {hit.score}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                    {hit.node.canonicalName}
                  </h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectNode(hit.node.id)}
                    className="neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                  >
                    Inspect Details
                  </button>
                  <button
                    type="button"
                    onClick={() => onAssignToBusiness(hit.node.id)}
                    className="neo-btn-primary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                  >
                    Use Activity
                  </button>
                </div>
              </div>

              <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                {hit.node.description}
              </p>

              <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                Why matched: {hit.matchExplanation.join(' · ')}
              </p>

              <p className="text-[11px] text-[#3B2F2A]/68 dark:text-[#F2E8D6]/68">
                Lineage:{' '}
                {hit.hierarchyPath.map((h) => h.canonicalName).join(' › ')}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
