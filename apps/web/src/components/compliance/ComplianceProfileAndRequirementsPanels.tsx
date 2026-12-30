import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Edit3,
  ExternalLink,
  Globe2,
  History,
  Info,
  Landmark,
  Search,
  Sparkles,
} from 'lucide-react';
import { EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';
import {
  complianceApiClient,
  type ApplicabilityMatchDto,
  type ComplianceJurisdictionDirectoryDto,
  type CompliancePortalDto,
  type ComplianceProfileDto,
  type ComplianceProfileVersionDto,
  type ComplianceRequirementDto,
} from '../../services/compliance/complianceApiClient.ts';
import {
  ENTITY_OPTIONS,
  TRIGGER_FLAG_OPTIONS,
  formatEnumLabel,
  parseCsvList,
  statusTone,
} from './complianceUiHelpers.ts';

interface BusinessProfilePanelProps {
  readonly activeBusinessId: string | null;
  readonly defaultLegalName: string;
  readonly countryFilter: string;
  readonly jurisdictionDir: ComplianceJurisdictionDirectoryDto | null;
  readonly profiles: readonly ComplianceProfileDto[];
  readonly busy: boolean;
  readonly onSaved: (
    saved: ComplianceProfileDto,
    assessment: {
      readonly summary: string;
      readonly matches: readonly ApplicabilityMatchDto[];
      readonly notApplicableMatches: readonly ApplicabilityMatchDto[];
      readonly missingInformation: readonly string[];
    },
  ) => Promise<void>;
  readonly onRunAssessment: (profileId: string) => Promise<void>;
  readonly onError: (msg: string) => void;
  readonly onNotice: (msg: string) => void;
  readonly onLoadJurisdictionCountry: (countryCode: string) => Promise<void>;
}

export function BusinessProfilePanel({
  activeBusinessId,
  defaultLegalName,
  countryFilter,
  jurisdictionDir,
  profiles,
  busy,
  onSaved,
  onRunAssessment,
  onError,
  onNotice,
  onLoadJurisdictionCountry,
}: BusinessProfilePanelProps) {
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [businessName, setBusinessName] = useState(defaultLegalName);
  const [countryCode, setCountryCode] = useState(countryFilter === 'ALL' ? 'IN' : countryFilter);
  const [subdivisionCode, setSubdivisionCode] = useState('');
  const [jurisdiction, setJurisdiction] = useState('India — National');
  const [localJurisdiction, setLocalJurisdiction] = useState('');
  const [operatingJurisdictionsCsv, setOperatingJurisdictionsCsv] = useState('');
  const [entityType, setEntityType] = useState<string>('PRIVATE_LIMITED');
  const [lifecycleStage, setLifecycleStage] = useState<string>('EARLY_OPERATION');
  const [businessActivity, setBusinessActivity] = useState('');
  const [industryLabelsCsv, setIndustryLabelsCsv] = useState('');
  const [employeeBand, setEmployeeBand] = useState<string>('MICRO_1_9');
  const [turnoverBand, setTurnoverBand] = useState<string>('UNDER_20L');
  const [selectedFlags, setSelectedFlags] = useState<string[]>(['MSME_ELIGIBILITY']);
  const [existingRegsCsv, setExistingRegsCsv] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [historyProfileId, setHistoryProfileId] = useState<string | null>(null);
  const [profileVersions, setProfileVersions] = useState<ComplianceProfileVersionDto[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);

  useEffect(() => {
    if (!editingProfileId && countryFilter !== 'ALL' && countryFilter !== countryCode) {
      setCountryCode(countryFilter);
    }
  }, [countryFilter, countryCode, editingProfileId]);

  const selectedCountryInfo = useMemo(
    () => jurisdictionDir?.countries.find((c) => c.alpha2 === countryCode),
    [jurisdictionDir, countryCode],
  );

  const toggleFlag = (flag: string) => {
    setSelectedFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag],
    );
  };

  const handleCountryChange = async (nextCode: string) => {
    setCountryCode(nextCode);
    setSubdivisionCode('');
    const found = jurisdictionDir?.countries.find((c) => c.alpha2 === nextCode);
    setJurisdiction(found ? `${found.name} — National` : `${nextCode} — National`);
    await onLoadJurisdictionCountry(nextCode);
  };

  const handleLoadForEdit = async (p: ComplianceProfileDto) => {
    setEditingProfileId(p.profileId);
    setBusinessName(p.businessName);
    setCountryCode(p.countryCode);
    setSubdivisionCode(p.subdivisionCode ?? '');
    setJurisdiction(p.jurisdiction);
    setLocalJurisdiction(p.localJurisdiction ?? '');
    setOperatingJurisdictionsCsv((p.operatingJurisdictions ?? []).join(', '));
    setEntityType(p.entityType);
    setLifecycleStage(p.lifecycleStage);
    setBusinessActivity(p.businessActivity ?? '');
    setIndustryLabelsCsv((p.industryLabels ?? []).join(', '));
    setEmployeeBand(p.employeeBand);
    setTurnoverBand(p.annualTurnoverBand);
    setSelectedFlags([...p.flags]);
    setExistingRegsCsv((p.existingRegistrations ?? []).join(', '));
    await onLoadJurisdictionCountry(p.countryCode);
    onNotice(`Loaded "${p.businessName}" (v${p.versionNumber ?? 1}) for editing. Saving creates a new immutable profile version.`);
  };

  const handleResetNew = () => {
    setEditingProfileId(null);
    setBusinessName(defaultLegalName);
    setSubdivisionCode('');
    setLocalJurisdiction('');
    setOperatingJurisdictionsCsv('');
    setBusinessActivity('');
    setIndustryLabelsCsv('');
    setExistingRegsCsv('');
    setSelectedFlags(['MSME_ELIGIBILITY']);
  };

  const handleViewVersions = async (profileId: string) => {
    setHistoryProfileId(profileId);
    setLoadingVersions(true);
    try {
      const vers = await complianceApiClient.listProfileVersions(profileId);
      setProfileVersions(vers);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load profile version history.');
    } finally {
      setLoadingVersions(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const currency =
        selectedCountryInfo?.defaultCurrencyCode ??
        (countryCode === 'US' ? 'USD' : countryCode === 'GB' ? 'GBP' : countryCode === 'SG' ? 'SGD' : 'INR');
      const saved = await complianceApiClient.saveProfile({
        ...(editingProfileId ? { profileId: editingProfileId } : {}),
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        businessName: businessName.trim() || 'My Business Venture',
        countryCode,
        jurisdiction: jurisdiction.trim() || 'National',
        ...(subdivisionCode ? { subdivisionCode } : {}),
        ...(localJurisdiction.trim() ? { localJurisdiction: localJurisdiction.trim() } : {}),
        ...(operatingJurisdictionsCsv.trim()
          ? { operatingJurisdictions: parseCsvList(operatingJurisdictionsCsv) }
          : {}),
        entityType,
        lifecycleStage,
        ...(businessActivity.trim() ? { businessActivity: businessActivity.trim() } : {}),
        industryLabels: parseCsvList(industryLabelsCsv),
        employeeBand,
        annualTurnoverBand: turnoverBand,
        currencyCode: currency,
        flags: selectedFlags,
        existingRegistrations: parseCsvList(existingRegsCsv),
      });
      const assessed = await complianceApiClient.runAssessment(saved.profileId);
      setEditingProfileId(saved.profileId);
      await onSaved(saved, {
        summary: assessed.assessment.summary,
        matches: assessed.matches,
        notApplicableMatches: assessed.notApplicableMatches ?? [],
        missingInformation: assessed.missingInformation ?? [],
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save compliance profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {jurisdictionDir && (
        <div className="rounded-[6px] border border-[#C8A96B]/40 bg-[#F2E8D6]/45 dark:bg-[#2B221E]/70 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-semibold flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5 text-[#7D622D] dark:text-[#C8A96B]" />
              Global Jurisdiction Registry ({jurisdictionDir.totalCountriesSupported} ISO 3166-1 Countries)
            </p>
            <p className="text-[11px] text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              {jurisdictionDir.expansionNote}
            </p>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
            v{jurisdictionDir.registryVersion} · Verified {jurisdictionDir.registryVerifiedDate}
          </span>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">
              {editingProfileId ? 'Update Business Compliance Profile' : 'Create Business Compliance Profile'}
            </h2>
            {editingProfileId && (
              <button
                type="button"
                onClick={handleResetNew}
                className="text-xs underline text-[#7D622D] dark:text-[#C8A96B] cursor-pointer"
              >
                + New Profile
              </button>
            )}
          </div>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Declared inputs are tagged <strong>USER_DECLARATION</strong> and drive deterministic applicability checks. Entity structure is used solely for compliance classification (entity incorporation workflows belong to Phase 12).
          </p>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium">Business / Venture Name</span>
              <input
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g., Sahyadri Foods Pvt Ltd"
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-sm"
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium">Country (Phase 01 Registry)</span>
                <select
                  aria-label="Profile Country"
                  value={countryCode}
                  onChange={(e) => void handleCountryChange(e.target.value)}
                  className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                >
                  {(jurisdictionDir?.countries ?? [
                    { alpha2: 'IN', name: 'India', defaultCurrencyCode: 'INR', hasLoadedSubdivisions: true, subdivisionCount: 36, subdivisionStandard: 'ISO 3166-2:IN' },
                    { alpha2: 'US', name: 'United States', defaultCurrencyCode: 'USD', hasLoadedSubdivisions: false, subdivisionCount: 0, subdivisionStandard: null },
                    { alpha2: 'GB', name: 'United Kingdom', defaultCurrencyCode: 'GBP', hasLoadedSubdivisions: false, subdivisionCount: 0, subdivisionStandard: null },
                    { alpha2: 'SG', name: 'Singapore', defaultCurrencyCode: 'SGD', hasLoadedSubdivisions: false, subdivisionCount: 0, subdivisionStandard: null },
                  ]).map((c) => (
                    <option key={c.alpha2} value={c.alpha2}>
                      {c.name} ({c.alpha2}){c.hasLoadedSubdivisions ? ` · ${c.subdivisionCount} subdivisions` : ''}
                    </option>
                  ))}
                </select>
              </label>

              {jurisdictionDir && jurisdictionDir.selectedCountryCode === countryCode && jurisdictionDir.subdivisions.length > 0 ? (
                <label className="block space-y-1">
                  <span className="text-xs font-medium">State / Union Territory ({jurisdictionDir.subdivisions.length})</span>
                  <select
                    aria-label="State or Union Territory"
                    value={subdivisionCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      setSubdivisionCode(code);
                      const sub = jurisdictionDir.subdivisions.find((s) => s.code === code);
                      if (sub) setJurisdiction(`${sub.name}, ${selectedCountryInfo?.name ?? countryCode}`);
                    }}
                    className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                  >
                    <option value="">National / Select State or UT</option>
                    {jurisdictionDir.subdivisions.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="block space-y-1">
                  <span className="text-xs font-medium">State / Province / Jurisdiction</span>
                  <input
                    required
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                    placeholder="e.g., Delaware, US or London, UK"
                    className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                  />
                </label>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium">Local Jurisdiction / City / Municipality</span>
                <input
                  value={localJurisdiction}
                  onChange={(e) => setLocalJurisdiction(e.target.value)}
                  placeholder="e.g., Pune Municipal Corporation"
                  className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">Additional Operating Jurisdictions</span>
                <input
                  value={operatingJurisdictionsCsv}
                  onChange={(e) => setOperatingJurisdictionsCsv(e.target.value)}
                  placeholder="Comma-separated (e.g., Gujarat, Karnataka)"
                  className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                />
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium">Existing / Planned Entity Classification</span>
                <select
                  value={entityType}
                  onChange={(e) => setEntityType(e.target.value)}
                  className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                >
                  {ENTITY_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {formatEnumLabel(t)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">Lifecycle Stage</span>
                <select
                  value={lifecycleStage}
                  onChange={(e) => setLifecycleStage(e.target.value)}
                  className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                >
                  <option value="PRE_REGISTRATION">Pre-registration</option>
                  <option value="EARLY_OPERATION">Early operation</option>
                  <option value="GROWTH">Growth</option>
                  <option value="ESTABLISHED">Established</option>
                  <option value="WINDING_DOWN">Winding down</option>
                </select>
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium">Primary Business Activity</span>
                <input
                  value={businessActivity}
                  onChange={(e) => setBusinessActivity(e.target.value)}
                  placeholder="e.g., Packaged food manufacturing & B2B supply"
                  className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">Industry / Sector Tags</span>
                <input
                  value={industryLabelsCsv}
                  onChange={(e) => setIndustryLabelsCsv(e.target.value)}
                  placeholder="e.g., Food Processing, Manufacturing, SaaS"
                  className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                />
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium">Team Size Band</span>
                <select
                  value={employeeBand}
                  onChange={(e) => setEmployeeBand(e.target.value)}
                  className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                >
                  <option value="SOLO">Solo founder</option>
                  <option value="MICRO_1_9">1–9 staff</option>
                  <option value="SMALL_10_49">10–49 staff</option>
                  <option value="MEDIUM_50_249">50–249 staff</option>
                  <option value="LARGE_250_PLUS">250+ staff</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">Annual Turnover Band</span>
                <select
                  value={turnoverBand}
                  onChange={(e) => setTurnoverBand(e.target.value)}
                  className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                >
                  <option value="PRE_REVENUE">Pre-revenue</option>
                  <option value="UNDER_20L">Under ₹20L</option>
                  <option value="BETWEEN_20L_40L">₹20L–₹40L</option>
                  <option value="BETWEEN_40L_1CR">₹40L–₹1Cr</option>
                  <option value="BETWEEN_1CR_5CR">₹1Cr–₹5Cr</option>
                  <option value="BETWEEN_5CR_25CR">₹5Cr–₹25Cr</option>
                  <option value="OVER_25CR">Over ₹25Cr</option>
                  <option value="OTHER_CURRENCY">Non-INR currency</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium">Existing Registrations Held (Optional)</span>
              <input
                value={existingRegsCsv}
                onChange={(e) => setExistingRegsCsv(e.target.value)}
                placeholder="Comma-separated (e.g., PAN, Udyam, GSTIN, IEC)"
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs font-medium">Activity &amp; Regulatory Trigger Flags</span>
              <div className="flex flex-wrap gap-1.5">
                {TRIGGER_FLAG_OPTIONS.map((flag) => {
                  const active = selectedFlags.includes(flag);
                  return (
                    <button
                      key={flag}
                      type="button"
                      onClick={() => toggleFlag(flag)}
                      className={`rounded-[4px] border px-2 py-1 text-[11px] font-mono-tabular cursor-pointer ${
                        active
                          ? 'bg-[#3B2F2A] text-[#FAF7F2] border-[#3B2F2A] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                          : 'border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20'
                      }`}
                    >
                      {formatEnumLabel(flag)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy || submitting}
            className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {editingProfileId ? 'Save New Profile Version & Recalculate' : 'Save Profile & Run Applicability Check'}
          </button>
        </form>

        <div className="space-y-4">
          <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3">
            <h2 className="text-base font-semibold">Saved Compliance Profiles ({profiles.length})</h2>
            {profiles.length === 0 ? (
              <EmptyStateCard
                icon={<Landmark className="h-5 w-5" />}
                title="No Profiles Yet"
                description="Save your business compliance profile to generate deterministic applicability results and checklists."
              />
            ) : (
              profiles.map((p) => (
                <div
                  key={p.profileId}
                  className="rounded-[4px] border border-[#C8A96B]/30 p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold">{p.businessName}</p>
                        <StatusBadge label={`v${p.versionNumber ?? 1}`} tone="neutral" />
                      </div>
                      <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">
                        {p.countryCode} · {p.jurisdiction}
                        {p.localJurisdiction ? ` (${p.localJurisdiction})` : ''} · {formatEnumLabel(p.entityType)}
                      </p>
                      <p className="text-[11px] text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                        {formatEnumLabel(p.employeeBand)} · {formatEnumLabel(p.annualTurnoverBand)}
                        {p.existingRegistrations && p.existingRegistrations.length > 0
                          ? ` · Existing: ${p.existingRegistrations.join(', ')}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => void onRunAssessment(p.profileId)}
                      disabled={busy}
                      className="rounded-[4px] border border-[#C8A96B]/55 px-2.5 py-1 text-[11px] font-medium cursor-pointer hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E]"
                    >
                      Recalculate Applicability
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLoadForEdit(p)}
                      className="inline-flex items-center gap-1 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 px-2.5 py-1 text-[11px] cursor-pointer hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E]"
                    >
                      <Edit3 className="h-3 w-3" /> Edit Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleViewVersions(p.profileId)}
                      className="inline-flex items-center gap-1 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 px-2.5 py-1 text-[11px] cursor-pointer hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E]"
                    >
                      <History className="h-3 w-3" /> Version History
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {historyProfileId && (
            <div className="rounded-[6px] border border-[#C8A96B]/45 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Profile Version History</h3>
                <button
                  type="button"
                  onClick={() => setHistoryProfileId(null)}
                  className="text-xs underline cursor-pointer"
                >
                  Close
                </button>
              </div>
              {loadingVersions ? (
                <p className="text-xs opacity-70">Loading immutable version snapshots...</p>
              ) : profileVersions.length === 0 ? (
                <p className="text-xs opacity-70">No version snapshots recorded for this profile yet. Saving an update will capture one.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {profileVersions.map((v) => (
                    <div
                      key={v.versionId}
                      className="rounded-[4px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/15 p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-mono-tabular">
                        <span className="font-semibold">v{v.versionNumber}</span>
                        <span className="text-[10px] opacity-70">{v.createdAt.slice(0, 19).replace('T', ' ')} UTC</span>
                      </div>
                      <p className="text-[11px]">{v.changeSummary}</p>
                      <p className="text-[10px] opacity-70">
                        Flags: {v.snapshot.flags.length > 0 ? v.snapshot.flags.join(', ') : 'None'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface ApplicableRequirementsPanelProps {
  readonly profiles: readonly ComplianceProfileDto[];
  readonly requirements: readonly ComplianceRequirementDto[];
  readonly assessmentSummary: string | null;
  readonly assessmentMatches: readonly ApplicabilityMatchDto[];
  readonly notApplicableMatches: readonly ApplicabilityMatchDto[];
  readonly missingInformation: readonly string[];
  readonly busy: boolean;
  readonly onRunAssessment: (profileId: string) => Promise<void>;
}

export function ApplicableRequirementsPanel({
  profiles,
  requirements,
  assessmentSummary,
  assessmentMatches,
  notApplicableMatches,
  missingInformation,
  busy,
  onRunAssessment,
}: ApplicableRequirementsPanelProps) {
  const [selectedProfileId, setSelectedProfileId] = useState<string>(profiles[0]?.profileId ?? '');
  const [applicabilityFilter, setApplicabilityFilter] = useState<'ALL' | 'LIKELY' | 'CONDITIONAL' | 'NOT_APPLICABLE'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [expandedReqId, setExpandedReqId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedProfileId && profiles.length > 0) {
      setSelectedProfileId(profiles[0].profileId);
    }
  }, [profiles, selectedProfileId]);

  const combinedMatches = useMemo(() => {
    const all = [...assessmentMatches, ...notApplicableMatches];
    if (applicabilityFilter === 'LIKELY') return all.filter((m) => m.applicability === 'LIKELY_APPLICABLE');
    if (applicabilityFilter === 'CONDITIONAL') return all.filter((m) => m.applicability === 'CONDITIONAL_CHECK_REQUIRED');
    if (applicabilityFilter === 'NOT_APPLICABLE') return all.filter((m) => m.applicability === 'NOT_APPLICABLE');
    return all;
  }, [assessmentMatches, notApplicableMatches, applicabilityFilter]);

  const categories = useMemo(
    () => Array.from(new Set(requirements.map((r) => r.category))),
    [requirements],
  );

  const filteredRegistry = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requirements.filter((r) => {
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (!q) return true;
      return `${r.title} ${r.authorityName} ${r.summary} ${r.category}`.toLowerCase().includes(q);
    });
  }, [requirements, searchQuery, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Deterministic Applicability Engine Card */}
      <div className="rounded-[6px] border border-[#C8A96B]/40 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Deterministic Applicability Evaluation</h2>
            <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
              Evaluates your saved business profile against official registry rules — distinguishing Likely Applicable, Conditional Verification, and Not Applicable requirements.
            </p>
          </div>
          {profiles.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select profile for applicability check"
                value={selectedProfileId}
                onChange={(e) => setSelectedProfileId(e.target.value)}
                className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-1.5 text-xs"
              >
                {profiles.map((p) => (
                  <option key={p.profileId} value={p.profileId}>
                    {p.businessName} ({p.countryCode})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy || !selectedProfileId}
                onClick={() => void onRunAssessment(selectedProfileId)}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" /> Run Applicability Check
              </button>
            </div>
          )}
        </div>

        {missingInformation.length > 0 && (
          <div className="rounded-[4px] border border-[#C8A96B]/50 bg-[#F2E8D6]/60 dark:bg-[#3B221E]/60 p-3 space-y-1">
            <p className="text-xs font-semibold flex items-center gap-1.5 text-[#7D622D] dark:text-[#C8A96B]">
              <AlertTriangle className="h-3.5 w-3.5" /> Missing Profile Details Needed for Higher Precision
            </p>
            <ul className="list-disc pl-4 text-[11px] space-y-0.5">
              {missingInformation.map((info, i) => (
                <li key={i}>{info}</li>
              ))}
            </ul>
          </div>
        )}

        {assessmentSummary ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium">{assessmentSummary}</p>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {(['ALL', 'LIKELY', 'CONDITIONAL', 'NOT_APPLICABLE'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setApplicabilityFilter(f)}
                    className={`rounded-[4px] border px-2 py-1 cursor-pointer ${
                      applicabilityFilter === f
                        ? 'bg-[#3B2F2A] text-[#FAF7F2] border-[#3B2F2A] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                        : 'border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20'
                    }`}
                  >
                    {f === 'ALL'
                      ? `All (${assessmentMatches.length + notApplicableMatches.length})`
                      : f === 'LIKELY'
                        ? `Likely (${assessmentMatches.filter((m) => m.applicability === 'LIKELY_APPLICABLE').length})`
                        : f === 'CONDITIONAL'
                          ? `Conditional (${assessmentMatches.filter((m) => m.applicability === 'CONDITIONAL_CHECK_REQUIRED').length})`
                          : `Not Applicable (${notApplicableMatches.length})`}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-3">
              {combinedMatches.map((m) => (
                <div
                  key={m.requirementId}
                  className="rounded-[4px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/15 p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold">{m.title}</p>
                      <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">{m.authorityName}</p>
                    </div>
                    <StatusBadge label={m.applicability} tone={statusTone(m.applicability)} />
                  </div>
                  {m.triggeredByInputs && m.triggeredByInputs.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {m.triggeredByInputs.map((inp, idx) => (
                        <span
                          key={idx}
                          className="rounded bg-[#C8A96B]/18 px-1.5 py-0.5 text-[10px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]"
                        >
                          {inp}
                        </span>
                      ))}
                    </div>
                  )}
                  <ul className="list-disc pl-4 text-[11px] text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 space-y-0.5">
                    {m.rationale.map((r, idx) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                  {m.deadlineRule && (
                    <p className="text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                      <strong>Deadline / Filing Rule:</strong> {m.deadlineRule}
                    </p>
                  )}
                  <a
                    href={m.officialSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                  >
                    Verify on Official Portal <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
            {profiles.length === 0
              ? 'Save a Business Profile first to run deterministic applicability evaluation.'
              : 'Click "Run Applicability Check" to inspect likely, conditional, and non-applicable requirements for your profile.'}
          </p>
        )}
      </div>

      {/* Canonical Compliance Requirement Registry */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Canonical Requirement Registry ({filteredRegistry.length})</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 opacity-60" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search requirements..."
                className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <select
              aria-label="Filter requirement category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {formatEnumLabel(cat)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredRegistry.length === 0 ? (
          <EmptyStateCard
            icon={<Globe2 className="h-5 w-5" />}
            title="No Requirements Match Filter"
            description="Adjust the search text, category, or country filter to inspect curated canonical requirements."
          />
        ) : (
          <div className="grid lg:grid-cols-2 gap-4">
            {filteredRegistry.map((req) => {
              const expanded = expandedReqId === req.requirementId;
              return (
                <div
                  key={req.requirementId}
                  className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{req.title}</p>
                      <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                        {req.countryCode} · {req.jurisdictionScope} · {req.authorityName}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge label={req.frequency} tone="neutral" />
                      <StatusBadge label={req.verificationStatus} tone={statusTone(req.verificationStatus)} />
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
                    {req.summary}
                  </p>
                  <div className="text-[11px] space-y-1 text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
                    {req.deadlineRule && (
                      <p><strong>Filing / Deadline Rule:</strong> {req.deadlineRule}</p>
                    )}
                    {req.renewalRule && (
                      <p><strong>Renewal Rule:</strong> {req.renewalRule}</p>
                    )}
                    {req.penaltyGuidance && (
                      <p className="flex items-start gap-1">
                        <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#7D622D] dark:text-[#C8A96B]" />
                        <span>
                          <strong>Penalties ({req.penaltyProvenance ?? 'UNAVAILABLE'}):</strong> {req.penaltyGuidance}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
                    <span className="font-mono-tabular opacity-75">
                      Effective: {req.effectiveDate ?? 'See official portal'} · Verified: {req.lastVerifiedDate} · v{req.versionNumber ?? 1}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setExpandedReqId(expanded ? null : req.requirementId)}
                        className="underline cursor-pointer"
                      >
                        {expanded ? 'Hide Details' : 'Docs & History'}
                      </button>
                      <a
                        href={req.officialSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                      >
                        Official Source <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                  {expanded && (
                    <div className="rounded-[4px] bg-[#F2E8D6]/45 dark:bg-[#2B221E] p-3 text-[11px] space-y-2">
                      <div>
                        <p className="font-semibold mb-1">Required Document Hints:</p>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {req.requiredDocumentHints.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      </div>
                      {req.versionHistory && req.versionHistory.length > 0 && (
                        <div>
                          <p className="font-semibold mb-1">Registry Version History:</p>
                          {req.versionHistory.map((vh) => (
                            <p key={vh.versionNumber} className="font-mono-tabular">
                              v{vh.versionNumber} (Verified {vh.verifiedDate}): {vh.summary}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface GovernmentPortalsPanelProps {
  readonly portals: readonly CompliancePortalDto[];
}

export function GovernmentPortalsPanel({ portals }: GovernmentPortalsPanelProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const categories = useMemo(
    () => Array.from(new Set(portals.map((p) => p.category))),
    [portals],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return portals.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.authorityName} ${p.description} ${p.purpose ?? ''} ${p.jurisdictionScope}`
        .toLowerCase()
        .includes(q);
    });
  }, [portals, search, categoryFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Official Government Portal Directory ({filtered.length})</h2>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Verified HTTPS government portals. VEPARI AI opens portals for manual user filing and never submits applications on your behalf.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 opacity-60" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search MCA, GST, Udyam, GeM..."
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
          <select
            aria-label="Filter portal category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {formatEnumLabel(cat)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyStateCard
          icon={<Landmark className="h-5 w-5" />}
          title="No Official Portals Match Filter"
          description="Try clearing your search or switching the jurisdiction filter to India (IN) or All Jurisdictions."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((prt) => (
            <div
              key={prt.portalId}
              className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{prt.name}</p>
                  <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                    {prt.countryCode} · {prt.jurisdictionScope} · {prt.authorityName}
                  </p>
                </div>
                <StatusBadge label={formatEnumLabel(prt.category)} tone="neutral" />
              </div>
              <p className="text-xs text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
                {prt.purpose ?? prt.description}
              </p>
              {prt.prerequisites && prt.prerequisites.length > 0 && (
                <div className="text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                  <strong>Prerequisites:</strong> {prt.prerequisites.join(' · ')}
                </div>
              )}
              {prt.applicableBusinessCategories && prt.applicableBusinessCategories.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {prt.applicableBusinessCategories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded bg-[#C8A96B]/15 px-1.5 py-0.5 text-[10px] text-[#7D622D] dark:text-[#C8A96B]"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 text-[11px]">
                <span className="font-mono-tabular opacity-75">
                  {prt.verificationStatus ?? 'VERIFIED'} · Checked {prt.lastVerifiedDate}
                </span>
                <a
                  href={prt.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                >
                  Launch Official Portal <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
