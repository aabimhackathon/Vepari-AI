import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  fetchBusinessClassifications,
  fetchPhase04CompatibilityBridge,
  fetchTaxonomyNodes,
  saveBusinessClassifications,
  suggestBusinessClassifications,
  type BusinessActivityAssociationDto,
  type BusinessActivityRoleDto,
  type EnterpriseOperationModeDto,
  type ExternalStandardIdDto,
  type Phase04BridgeDto,
  type TaxonomyNodeListItemDto,
  type TaxonomySearchHitDto,
} from '../../services/taxonomy/taxonomyApiClient.ts';
import { EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

interface DraftAssociation {
  readonly localKey: string;
  readonly id?: string;
  readonly classificationNodeId: string;
  readonly isPrimary: boolean;
  readonly activityRole: BusinessActivityRoleDto;
  readonly enterpriseMode: EnterpriseOperationModeDto;
  readonly countryCode: string;
  readonly locationLabel: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly status: 'active' | 'inactive';
  readonly externalStandard: '' | ExternalStandardIdDto;
  readonly externalCode: string;
}

const ROLE_OPTIONS: readonly { readonly value: BusinessActivityRoleDto; readonly label: string }[] = [
  { value: 'manufacturing', label: 'Manufacturing' },
  { value: 'trading_wholesale', label: 'Wholesale Trade' },
  { value: 'trading_retail', label: 'Retail Trade / Shop' },
  { value: 'services', label: 'Services' },
  { value: 'digital_platform', label: 'Digital / Online Platform' },
  { value: 'export_import', label: 'Export / Import Trade' },
  { value: 'artisan_home_based', label: 'Home-Based / Artisan' },
  { value: 'freelance_consulting', label: 'Freelance / Independent Practice' },
  { value: 'research_development', label: 'R&D / Engineering Lab' },
];

const MODE_OPTIONS: readonly { readonly value: EnterpriseOperationModeDto; readonly label: string }[] = [
  { value: 'home_based', label: 'Home-Based' },
  { value: 'small_shop', label: 'Small Shop / Kirana' },
  { value: 'trader', label: 'Trader / Wholesaler' },
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'service_provider', label: 'Service Provider' },
  { value: 'artisan', label: 'Artisan / Weaver' },
  { value: 'freelancer', label: 'Freelancer' },
  { value: 'independent_professional', label: 'Independent Professional' },
  { value: 'family_enterprise', label: 'Family Enterprise' },
  { value: 'digital_entrepreneur', label: 'Digital / D2C' },
  { value: 'formal_enterprise', label: 'Formal Enterprise' },
];

export function BusinessClassificationSelector({
  businessId,
  preselectedNodeId,
  onClearPreselect,
  onInspectNode,
}: {
  readonly businessId: string;
  readonly preselectedNodeId: string | null;
  readonly onClearPreselect: () => void;
  readonly onInspectNode: (nodeId: string) => void;
}) {
  const [activityCatalog, setActivityCatalog] = useState<readonly TaxonomyNodeListItemDto[]>([]);
  const [saved, setSaved] = useState<readonly BusinessActivityAssociationDto[]>([]);
  const [drafts, setDrafts] = useState<readonly DraftAssociation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmAccuracy, setConfirmAccuracy] = useState(false);

  // Suggest & Phase 04 bridge helpers
  const [descPrompt, setDescPrompt] = useState('');
  const [suggestions, setSuggestions] = useState<readonly TaxonomySearchHitDto[]>([]);
  const [suggestDisclaimer, setSuggestDisclaimer] = useState<string>('');
  const [suggestBusy, setSuggestBusy] = useState(false);

  const [phase04Input, setPhase04Input] = useState('retail_wholesale');
  const [bridgeResult, setBridgeResult] = useState<Phase04BridgeDto | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [nodesRes, savedRes, bridgeRes] = await Promise.all([
      fetchTaxonomyNodes({ level: 5 }),
      fetchBusinessClassifications(businessId),
      fetchPhase04CompatibilityBridge(phase04Input),
    ]);
    setLoading(false);

    if (nodesRes.ok && nodesRes.data) {
      setActivityCatalog(nodesRes.data.nodes);
    }
    if (bridgeRes.ok && bridgeRes.data?.resolved) {
      setBridgeResult(bridgeRes.data.resolved);
    }
    if (!savedRes.ok || !savedRes.data) {
      setSaved([]);
      setError(savedRes.error?.message ?? 'Unable to load saved business classifications.');
      return;
    }
    setSaved(savedRes.data.associations);
    if (savedRes.data.associations.length > 0) {
      setDrafts(
        savedRes.data.associations.map((a, idx) => ({
          localKey: a.id || `saved-${idx}`,
          id: a.id,
          classificationNodeId: a.classificationNodeId,
          isPrimary: a.isPrimary,
          activityRole: a.activityRole,
          enterpriseMode: a.enterpriseMode,
          countryCode: a.countryCode,
          locationLabel: a.locationLabel ?? '',
          startDate: a.startDate ?? '',
          endDate: a.endDate ?? '',
          status: a.status,
          externalStandard: a.externalCountryCodes[0]?.standard ?? '',
          externalCode: a.externalCountryCodes[0]?.code ?? '',
        })),
      );
    } else {
      setDrafts([]);
    }
  }, [businessId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Honor incoming "Assign to Active Business" click from Views A/B/D
  useEffect(() => {
    if (!preselectedNodeId) return;
    setDrafts((prev) => {
      if (prev.some((d) => d.classificationNodeId === preselectedNodeId)) return prev;
      return [
        ...prev,
        {
          localKey: `draft-${Date.now()}`,
          classificationNodeId: preselectedNodeId,
          isPrimary: prev.filter((p) => p.status === 'active').length === 0,
          activityRole: 'services',
          enterpriseMode: 'formal_enterprise',
          countryCode: 'IN',
          locationLabel: '',
          startDate: '',
          endDate: '',
          status: 'active',
          externalStandard: '',
          externalCode: '',
        },
      ];
    });
    setConfirmAccuracy(false);
    onClearPreselect();
  }, [onClearPreselect, preselectedNodeId]);

  function addActivityRow(nodeId?: string) {
    const defaultId = nodeId ?? activityCatalog[0]?.node.id ?? 'vep.act.retail_grocery_kirana';
    setDrafts((prev) => {
      if (prev.some((d) => d.classificationNodeId === defaultId)) return prev;
      const hasPrimary = prev.some((d) => d.status === 'active' && d.isPrimary);
      return [
        ...prev,
        {
          localKey: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          classificationNodeId: defaultId,
          isPrimary: !hasPrimary,
          activityRole: 'services',
          enterpriseMode: 'formal_enterprise',
          countryCode: 'IN',
          locationLabel: '',
          startDate: '',
          endDate: '',
          status: 'active',
          externalStandard: '',
          externalCode: '',
        },
      ];
    });
    setConfirmAccuracy(false);
  }

  function setPrimaryRow(localKey: string) {
    setDrafts((prev) =>
      prev.map((d) => ({
        ...d,
        isPrimary: d.localKey === localKey,
        status: d.localKey === localKey ? 'active' : d.status,
      })),
    );
  }

  async function handleSuggest() {
    if (descPrompt.trim().length < 2) return;
    setSuggestBusy(true);
    setSaveMessage(null);
    const res = await suggestBusinessClassifications({
      businessId,
      description: descPrompt.trim(),
      countryCode: 'IN',
    });
    setSuggestBusy(false);
    if (res.ok && res.data) {
      setSuggestions(res.data.suggestions);
      setSuggestDisclaimer(res.data.disclaimer);
    } else {
      setSuggestions([]);
      setSuggestDisclaimer(res.error?.message ?? 'Suggestion lookup unavailable.');
    }
  }

  async function handleBridgeCheck(sectorInput: string) {
    setPhase04Input(sectorInput);
    const res = await fetchPhase04CompatibilityBridge(sectorInput);
    if (res.ok && res.data?.resolved) {
      setBridgeResult(res.data.resolved);
    }
  }

  async function handleSave() {
    setSaving(true);
    setSaveMessage(null);
    const payload = drafts.map((d) => ({
      id: d.id,
      classificationNodeId: d.classificationNodeId,
      isPrimary: d.isPrimary,
      activityRole: d.activityRole,
      productServiceIds: [],
      countryCode: d.countryCode || 'IN',
      locationLabel: d.locationLabel.trim() || null,
      enterpriseMode: d.enterpriseMode,
      externalCountryCodes:
        d.externalStandard && d.externalCode.trim()
          ? [{ standard: d.externalStandard, code: d.externalCode.trim() }]
          : [],
      startDate: d.startDate.trim() || null,
      endDate: d.endDate.trim() || null,
      status: d.status,
    }));

    const res = await saveBusinessClassifications({
      businessId,
      associations: payload,
      userConfirmed: confirmAccuracy,
    });
    setSaving(false);
    if (!res.ok || !res.data) {
      setSaveMessage(res.error?.message ?? 'Could not save business classifications.');
      return;
    }
    setSaved(res.data.associations);
    setSaveMessage(
      `Saved ${res.data.associations.length} business classification record(s) with user confirmation.`,
    );
  }

  return (
    <div className="space-y-6">
      {/* Deterministic Description Suggester */}
      <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/85 dark:bg-[#241C18]/85 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
          <h3 className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Find Classifications From Plain-Text Business Description
          </h3>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={descPrompt}
            onChange={(e) => setDescPrompt(e.target.value)}
            placeholder="Describe what your business does (e.g. wholesale grocery + retail kirana shop, or home bakery & cloud kitchen)…"
            className="neo-inset-well flex-1 px-3 py-2 text-xs rounded-[4px]"
          />
          <button
            type="button"
            disabled={suggestBusy || descPrompt.trim().length < 2}
            onClick={() => void handleSuggest()}
            className="neo-btn-secondary px-4 py-2 text-xs font-semibold rounded-[4px] disabled:opacity-50 cursor-pointer"
          >
            {suggestBusy ? 'Matching…' : 'Suggest Activities'}
          </button>
        </div>

        {suggestDisclaimer && (
          <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">{suggestDisclaimer}</p>
        )}

        {suggestions.length > 0 && (
          <div className="grid md:grid-cols-2 gap-2.5 pt-1">
            {suggestions.map((sug) => (
              <div
                key={sug.node.id}
                className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/14 p-3 flex items-start justify-between gap-2 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                      {sug.node.code}
                    </span>
                    <StatusBadge label="unverified_suggestion" tone="bronze" />
                  </div>
                  <p className="font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                    {sug.node.canonicalName}
                  </p>
                  <p className="text-[11px] opacity-75">{sug.matchExplanation.join(' · ')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => addActivityRow(sug.node.id)}
                  className="neo-btn-primary px-2.5 py-1 text-[11px] font-semibold rounded-[4px] shrink-0 cursor-pointer"
                >
                  Confirm & Add
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Phase 04 Legacy Sector Bridge Helper */}
      <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2]/80 dark:bg-[#241C18]/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              Phase 04 Sector Compatibility Bridge
            </h3>
            <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
              Preview how existing Phase 04 broad sectors or legacy profile descriptions map cleanly without breaking Sector Monitoring rules.
            </p>
          </div>
          <select
            value={phase04Input}
            onChange={(e) => void handleBridgeCheck(e.target.value)}
            className="neo-inset-well px-3 py-1.5 text-xs rounded-[4px]"
          >
            <option value="agriculture_allied">agriculture_allied</option>
            <option value="manufacturing">manufacturing</option>
            <option value="retail_wholesale">retail_wholesale</option>
            <option value="food_beverages">food_beverages</option>
            <option value="textiles_apparel">textiles_apparel</option>
            <option value="information_technology">information_technology</option>
            <option value="hospitality_tourism">hospitality_tourism</option>
            <option value="professional_services">professional_services</option>
            <option value="ecommerce_digital">ecommerce_digital</option>
            <option value="export_import_trade">export_import_trade</option>
            <option value="energy_sustainability">energy_sustainability</option>
            <option value="other_general">other_general</option>
          </select>
        </div>

        {bridgeResult && (
          <div className="text-xs space-y-2 pt-1 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                label={bridgeResult.isAmbiguous ? 'Multiple matches — confirm activity' : 'Direct canonical match'}
                tone={bridgeResult.isAmbiguous ? 'bronze' : 'olive'}
              />
              <span className="text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                {bridgeResult.migrationNote}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {bridgeResult.candidateCanonicalNodes.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => addActivityRow(cand.id)}
                  className="px-2.5 py-1 rounded-[4px] border border-[#C8A96B]/45 hover:bg-[#F2E8D6]/70 dark:hover:bg-[#3B221E] text-xs font-medium cursor-pointer"
                >
                  + Add {cand.canonicalName} ({cand.code})
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Multi-Activity Business Assignment Editor */}
      {loading ? (
        <div className="neo-inset-well rounded-[8px] p-8 text-center text-sm text-[#7D622D] dark:text-[#C8A96B]">
          Loading saved business classifications…
        </div>
      ) : error ? (
        <EmptyStateCard title="Business Classification Access" description={error} />
      ) : (
        <div className="rounded-[8px] border border-[#3B2F2A]/14 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#241C18] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                Assigned Business Activities ({drafts.length})
              </h3>
              <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                Assign 1 primary activity plus any secondary lines of business (for example manufacturing + retail shop, or wholesale + export).
              </p>
            </div>
            <button
              type="button"
              onClick={() => addActivityRow()}
              className="inline-flex items-center gap-1.5 neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Activity Row
            </button>
          </div>

          {drafts.length === 0 ? (
            <EmptyStateCard
              title="No activities assigned yet"
              description="Add an activity manually or confirm one of the suggestions above to classify this business across VEPARI."
              action={
                <button
                  type="button"
                  onClick={() => addActivityRow()}
                  className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer"
                >
                  Add Primary Activity
                </button>
              }
            />
          ) : (
            <div className="space-y-3">
              {drafts.map((row) => (
                <div
                  key={row.localKey}
                  className="rounded-[6px] border border-[#3B2F2A]/14 dark:border-[#F2E8D6]/16 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPrimaryRow(row.localKey)}
                        className={`px-2.5 py-1 rounded-[4px] text-[11px] font-semibold border cursor-pointer ${
                          row.isPrimary
                            ? 'border-[#5A6B4F] bg-[#5A6B4F]/15 text-[#3F4D36] dark:text-[#C5D8B7]'
                            : 'border-[#3B2F2A]/15 dark:border-[#F2E8D6]/15'
                        }`}
                      >
                        {row.isPrimary ? 'Primary Activity' : 'Set as Primary'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspectNode(row.classificationNodeId)}
                        className="text-[11px] font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline cursor-pointer"
                      >
                        View Lineage
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrafts((prev) => prev.filter((d) => d.localKey !== row.localKey))}
                      aria-label="Remove activity row"
                      className="p-1 text-[#9E4C3C] hover:opacity-80 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    <label className="space-y-1 sm:col-span-2 lg:col-span-1">
                      <span className="font-mono-tabular text-[10px] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                        Canonical Business Activity
                      </span>
                      <select
                        value={row.classificationNodeId}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((d) =>
                              d.localKey === row.localKey
                                ? { ...d, classificationNodeId: e.target.value }
                                : d,
                            ),
                          )
                        }
                        className="neo-inset-well w-full px-2.5 py-2 rounded-[4px]"
                      >
                        {activityCatalog.map((item) => (
                          <option key={item.node.id} value={item.node.id}>
                            {item.node.canonicalName} ({item.node.code})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="font-mono-tabular text-[10px] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                        Activity Role
                      </span>
                      <select
                        value={row.activityRole}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((d) =>
                              d.localKey === row.localKey
                                ? { ...d, activityRole: e.target.value as BusinessActivityRoleDto }
                                : d,
                            ),
                          )
                        }
                        className="neo-inset-well w-full px-2.5 py-2 rounded-[4px]"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="font-mono-tabular text-[10px] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                        Enterprise Operating Mode
                      </span>
                      <select
                        value={row.enterpriseMode}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((d) =>
                              d.localKey === row.localKey
                                ? { ...d, enterpriseMode: e.target.value as EnterpriseOperationModeDto }
                                : d,
                            ),
                          )
                        }
                        className="neo-inset-well w-full px-2.5 py-2 rounded-[4px]"
                      >
                        {MODE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="font-mono-tabular text-[10px] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                        Country Code (ISO)
                      </span>
                      <input
                        type="text"
                        maxLength={2}
                        value={row.countryCode}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((d) =>
                              d.localKey === row.localKey
                                ? { ...d, countryCode: e.target.value.toUpperCase() }
                                : d,
                            ),
                          )
                        }
                        className="neo-inset-well w-full px-2.5 py-2 rounded-[4px] font-mono-tabular"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="font-mono-tabular text-[10px] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                        Optional External Standard Code (User Provided)
                      </span>
                      <div className="flex gap-1.5">
                        <select
                          value={row.externalStandard}
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d) =>
                                d.localKey === row.localKey
                                  ? { ...d, externalStandard: e.target.value as '' | ExternalStandardIdDto }
                                  : d,
                              ),
                            )
                          }
                          className="neo-inset-well w-28 px-2 py-2 rounded-[4px]"
                        >
                          <option value="">None</option>
                          <option value="NIC_2008">NIC-2008</option>
                          <option value="ISIC_REV4">ISIC Rev.4</option>
                          <option value="NAICS_2022">NAICS</option>
                          <option value="NACE_REV2">NACE</option>
                        </select>
                        <input
                          type="text"
                          value={row.externalCode}
                          disabled={!row.externalStandard}
                          placeholder="e.g. 47 or 62"
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d) =>
                                d.localKey === row.localKey
                                  ? { ...d, externalCode: e.target.value }
                                  : d,
                              ),
                            )
                          }
                          className="neo-inset-well flex-1 px-2.5 py-2 rounded-[4px] font-mono-tabular disabled:opacity-50"
                        />
                      </div>
                    </label>

                    <label className="space-y-1">
                      <span className="font-mono-tabular text-[10px] uppercase text-[#7D622D] dark:text-[#C8A96B]">
                        Location / Unit Label
                      </span>
                      <input
                        type="text"
                        value={row.locationLabel}
                        placeholder="e.g. Pune Main Factory"
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((d) =>
                              d.localKey === row.localKey
                                ? { ...d, locationLabel: e.target.value }
                                : d,
                            ),
                          )
                        }
                        className="neo-inset-well w-full px-2.5 py-2 rounded-[4px]"
                      />
                    </label>
                  </div>
                </div>
              ))}

              {/* Explicit confirmation checkbox + save */}
              <div className="pt-2 border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/18 space-y-3">
                <label className="flex items-start gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmAccuracy}
                    onChange={(e) => setConfirmAccuracy(e.target.checked)}
                    className="mt-0.5 rounded border-[#C8A96B]"
                  />
                  <span>
                    I confirm this primary and secondary classification selection accurately represents our business activities (self-declared external codes remain marked{' '}
                    <span className="font-mono-tabular">user_provided</span> unless officially verified).
                  </span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  {saveMessage ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3F4D36] dark:text-[#C5D8B7]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      {saveMessage}
                    </span>
                  ) : (
                    <span className="text-xs text-[#3B2F2A]/68 dark:text-[#F2E8D6]/68">
                      Saved records: {saved.length}
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={saving || !confirmAccuracy || drafts.length === 0}
                    onClick={() => void handleSave()}
                    className="neo-btn-primary px-5 py-2 text-xs font-semibold rounded-[4px] disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Saving Classifications…' : 'Confirm & Save Business Classifications'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
