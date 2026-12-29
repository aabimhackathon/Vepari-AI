import { useCallback, useEffect, useState } from 'react';
import { Package, Wrench } from 'lucide-react';
import {
  fetchProductsAndServices,
  type ProductOrServiceCategoryDto,
} from '../../services/taxonomy/taxonomyApiClient.ts';
import { EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

export function ProductServiceDirectoryPanel({
  onSelectActivityId,
}: {
  readonly onSelectActivityId: (activityId: string) => void;
}) {
  const [kindFilter, setKindFilter] = useState<'all' | 'product' | 'service'>('all');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<readonly ProductOrServiceCategoryDto[]>([]);
  const [policyNote, setPolicyNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchProductsAndServices({
      kind: kindFilter === 'all' ? undefined : kindFilter,
      q: query.trim() || undefined,
    });
    setLoading(false);
    if (!res.ok || !res.data) {
      setItems([]);
      setError(res.error?.message ?? 'Unable to load product and service categories.');
      return;
    }
    setItems(res.data.items);
    setPolicyNote(res.data.separationPolicyNote);
  }, [kindFilter, query]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  return (
    <div className="space-y-4">
      <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/85 dark:bg-[#241C18]/85 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(['all', 'product', 'service'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold border transition-colors cursor-pointer ${
                  kindFilter === k
                    ? 'neo-nav-active border-transparent'
                    : 'border-[#3B2F2A]/15 dark:border-[#F2E8D6]/15 hover:border-[#C8A96B]'
                }`}
              >
                {k === 'all' ? 'All Goods & Services' : k === 'product' ? 'Products Only' : 'Services Only'}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter goods or services (e.g. milk, fabric, repair, seo)…"
            className="neo-inset-well sm:w-80 px-3 py-1.5 text-xs rounded-[4px]"
          />
        </div>

        {policyNote && (
          <p className="text-xs text-[#7D622D] dark:text-[#C8A96B] leading-relaxed">
            {policyNote}
          </p>
        )}
      </div>

      {loading ? (
        <div className="neo-inset-well rounded-[8px] p-8 text-center text-sm text-[#7D622D] dark:text-[#C8A96B]">
          Loading Product & Service Directory…
        </div>
      ) : error ? (
        <EmptyStateCard title="Product & Service Directory Unavailable" description={error} />
      ) : items.length === 0 ? (
        <EmptyStateCard
          icon={<Package className="h-5 w-5" />}
          title="No matching products or services"
          description="Try clearing the search query or switching between Products and Services."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/80 dark:bg-[#241C18]/80 p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B]">
                      {item.code}
                    </span>
                    <StatusBadge
                      label={item.kind}
                      tone={item.kind === 'product' ? 'bronze' : 'olive'}
                    />
                    <StatusBadge label={item.family} tone="neutral" />
                  </div>
                  <h3 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2] flex items-center gap-1.5">
                    {item.kind === 'product' ? (
                      <Package className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B] shrink-0" />
                    ) : (
                      <Wrench className="h-4 w-4 text-[#5A6B4F] dark:text-[#9CB08E] shrink-0" />
                    )}
                    <span>{item.name}</span>
                  </h3>
                </div>
              </div>

              <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                {item.description}
              </p>

              {item.externalStandardRefs.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 text-[11px]">
                  {item.externalStandardRefs.map((ref, idx) => (
                    <p key={`${item.id}-ref-${idx}`} className="text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                      <span className="font-mono-tabular font-semibold text-[#7D622D] dark:text-[#C8A96B]">
                        {ref.standard}
                        {ref.sectionOrChapterCode ? ` · Ch/Sec ${ref.sectionOrChapterCode}` : ''}:
                      </span>{' '}
                      {ref.referenceNote}
                    </p>
                  ))}
                </div>
              )}

              {item.relatedActivityIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                    Produced / Delivered by:
                  </span>
                  {item.relatedActivityIds.map((actId) => (
                    <button
                      key={actId}
                      type="button"
                      onClick={() => onSelectActivityId(actId)}
                      className="text-[11px] font-medium underline text-[#3B2F2A] dark:text-[#FAF7F2] hover:text-[#7D622D] cursor-pointer"
                    >
                      {actId.replace('vep.act.', '').replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
