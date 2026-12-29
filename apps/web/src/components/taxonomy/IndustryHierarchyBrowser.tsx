import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, FolderTree, RefreshCw } from 'lucide-react';
import {
  fetchTaxonomyNodes,
  type EnterpriseOperationModeDto,
  type TaxonomyLevelDto,
  type TaxonomyNodeListItemDto,
} from '../../services/taxonomy/taxonomyApiClient.ts';
import { EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

const LEVEL_OPTIONS: readonly { readonly value: '' | `${TaxonomyLevelDto}`; readonly label: string }[] = [
  { value: '', label: 'All Levels (1–7)' },
  { value: '1', label: 'Level 1 · Economic Sector' },
  { value: '2', label: 'Level 2 · Industry Group' },
  { value: '3', label: 'Level 3 · Industry' },
  { value: '4', label: 'Level 4 · Sub-Industry' },
  { value: '5', label: 'Level 5 · Business Activity' },
  { value: '6', label: 'Level 6 · Product/Service Category' },
  { value: '7', label: 'Level 7 · Specific Offering' },
];

const MODE_OPTIONS: readonly { readonly value: '' | EnterpriseOperationModeDto; readonly label: string }[] = [
  { value: '', label: 'All Enterprise Modes' },
  { value: 'home_based', label: 'Home-Based' },
  { value: 'small_shop', label: 'Small Shop / Kirana' },
  { value: 'trader', label: 'Trader / Wholesaler' },
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'service_provider', label: 'Service Provider' },
  { value: 'artisan', label: 'Artisan / Weaver' },
  { value: 'freelancer', label: 'Freelancer' },
  { value: 'digital_entrepreneur', label: 'Digital / D2C' },
  { value: 'family_enterprise', label: 'Family Enterprise' },
  { value: 'formal_enterprise', label: 'Formal Enterprise' },
];

export function IndustryHierarchyBrowser({
  country,
  languageCode,
  countries,
  onCountryChange,
  onLanguageChange,
  languages,
  onSelectNode,
}: {
  readonly country: string;
  readonly languageCode: string;
  readonly countries: readonly { readonly alpha2Code: string; readonly shortName: string }[];
  readonly languages: readonly { readonly code: string; readonly englishName: string }[];
  readonly onCountryChange: (c: string) => void;
  readonly onLanguageChange: (l: string) => void;
  readonly onSelectNode: (nodeId: string) => void;
}) {
  const [parentStack, setParentStack] = useState<readonly { readonly id: string; readonly label: string }[]>([]);
  const [levelFilter, setLevelFilter] = useState<'' | `${TaxonomyLevelDto}`>('');
  const [modeFilter, setModeFilter] = useState<'' | EnterpriseOperationModeDto>('');
  const [includeDeprecated, setIncludeDeprecated] = useState(false);
  const [nodes, setNodes] = useState<readonly TaxonomyNodeListItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const currentParentId = parentStack.length > 0 ? parentStack[parentStack.length - 1].id : 'root';

  const loadNodes = useCallback(async () => {
    setLoading(true);
    setError(null);
    const useFlatFilter = Boolean(levelFilter || modeFilter);
    const res = await fetchTaxonomyNodes({
      parentId: useFlatFilter ? undefined : currentParentId,
      level: levelFilter ? (Number(levelFilter) as TaxonomyLevelDto) : undefined,
      country: country || undefined,
      mode: modeFilter || undefined,
      includeDeprecated,
      lang: languageCode,
    });
    setLoading(false);
    if (!res.ok || !res.data) {
      setNodes([]);
      setError(res.error?.message ?? 'Unable to load industry hierarchy.');
      return;
    }
    setNodes(res.data.nodes);
  }, [country, currentParentId, includeDeprecated, languageCode, levelFilter, modeFilter]);

  useEffect(() => {
    void loadNodes();
  }, [loadNodes]);

  return (
    <div className="space-y-4">
      {/* Filter Controls */}
      <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/80 dark:bg-[#241C18]/80 p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="space-y-1 text-xs">
          <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Country Scope
          </span>
          <select
            value={country}
            onChange={(e) => onCountryChange(e.target.value)}
            className="neo-inset-well w-full px-3 py-2 text-xs rounded-[4px]"
          >
            <option value="">Global + India</option>
            {countries.map((c) => (
              <option key={c.alpha2Code} value={c.alpha2Code}>
                {c.shortName} ({c.alpha2Code})
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Taxonomy Level
          </span>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as '' | `${TaxonomyLevelDto}`)}
            className="neo-inset-well w-full px-3 py-2 text-xs rounded-[4px]"
          >
            {LEVEL_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Enterprise Mode
          </span>
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as '' | EnterpriseOperationModeDto)}
            className="neo-inset-well w-full px-3 py-2 text-xs rounded-[4px]"
          >
            {MODE_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Display Language
          </span>
          <select
            value={languageCode}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="neo-inset-well w-full px-3 py-2 text-xs rounded-[4px]"
          >
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.englishName} ({l.code})
              </option>
            ))}
          </select>
        </label>

        <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={includeDeprecated}
              onChange={(e) => setIncludeDeprecated(e.target.checked)}
              className="rounded border-[#C8A96B]"
            />
            <span>Show deprecated & retired historical codes</span>
          </label>
          <button
            type="button"
            onClick={() => void loadNodes()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Directory
          </button>
        </div>
      </div>

      {/* Tree Navigation Breadcrumb */}
      {!levelFilter && !modeFilter && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setParentStack([])}
            className={`px-2.5 py-1 rounded-[4px] border cursor-pointer ${
              parentStack.length === 0
                ? 'border-[#C8A96B] bg-[#F2E8D6] dark:bg-[#3B221E] font-semibold'
                : 'border-[#3B2F2A]/14 dark:border-[#F2E8D6]/14'
            }`}
          >
            All Top Economic Sectors (L1)
          </button>
          {parentStack.map((step, i) => (
            <span key={step.id} className="inline-flex items-center gap-1">
              <ChevronRight className="h-3.5 w-3.5 opacity-50" />
              <button
                type="button"
                onClick={() => setParentStack(parentStack.slice(0, i + 1))}
                className="px-2.5 py-1 rounded-[4px] border border-[#3B2F2A]/14 dark:border-[#F2E8D6]/14 hover:border-[#C8A96B] cursor-pointer"
              >
                {step.label}
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="neo-inset-well rounded-[8px] p-8 text-center text-sm text-[#7D622D] dark:text-[#C8A96B]">
          Loading canonical VEPARI taxonomy nodes…
        </div>
      ) : error ? (
        <EmptyStateCard title="Taxonomy Directory Unavailable" description={error} />
      ) : nodes.length === 0 ? (
        <EmptyStateCard
          icon={<FolderTree className="h-5 w-5" />}
          title="No taxonomy nodes match current filters"
          description="Clear the level or enterprise-mode filter to explore all 7 canonical VEPARI taxonomy tiers."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {nodes.map(({ node, localizedLabel, childCount }) => (
            <div
              key={node.id}
              className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/18 bg-[#FAF7F2]/80 dark:bg-[#241C18]/80 p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B]">
                    {node.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge label={`L${node.level} · ${node.macroSectorTier}`} tone="neutral" />
                    {node.status !== 'active' && <StatusBadge label={node.status} tone="terracotta" />}
                  </div>
                </div>
                <h3 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {node.canonicalName}
                </h3>
                {localizedLabel.languageCode !== 'en-IN' && (
                  <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">
                    {localizedLabel.label} ({localizedLabel.status.replace(/_/g, ' ')})
                  </p>
                )}
                <p className="text-xs text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78 leading-relaxed">
                  {node.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 text-xs">
                <button
                  type="button"
                  onClick={() => onSelectNode(node.id)}
                  className="font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline cursor-pointer"
                >
                  View Details & Mappings
                </button>
                {childCount > 0 && !levelFilter && !modeFilter && (
                  <button
                    type="button"
                    onClick={() =>
                      setParentStack((prev) => [...prev, { id: node.id, label: node.canonicalName }])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] border border-[#C8A96B]/45 hover:bg-[#F2E8D6]/70 dark:hover:bg-[#3B221E] font-medium cursor-pointer"
                  >
                    Drill into {childCount} child node{childCount === 1 ? '' : 's'}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
