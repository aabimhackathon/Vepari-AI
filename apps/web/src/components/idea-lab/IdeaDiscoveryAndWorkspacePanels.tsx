import { useState, type FormEvent } from 'react';
import { Copy, FolderKanban, Paperclip, Plus, Search, Archive } from 'lucide-react';
import {
  addIdeaAttachmentMetadata,
  addIdeaCitation,
  archiveSavedIdea,
  convertIdeaToResearchProject,
  createSavedIdea,
  discoverBusinessIdeas,
  duplicateSavedIdea,
  safeIdeaLabExternalLink,
  updateSavedIdea,
  type BusinessIdeaDto,
  type BusinessModelTypeDto,
  type DiscoveryCandidateDto,
  type DiscoveryMethodDto,
  type EvidenceCategoryDto,
  type IdeaLabCatalogDto,
} from '../../services/ideaLab/ideaLabApiClient.ts';
import { EmptyStateCard } from '../workspace/WorkspacePrimitives.tsx';

export function IdeaDiscoveryPanel({
  catalog,
  activeBusinessId,
  onIdeaSaved,
}: {
  readonly catalog: IdeaLabCatalogDto;
  readonly activeBusinessId: string | null;
  readonly onIdeaSaved: (idea: BusinessIdeaDto) => void;
}) {
  const [method, setMethod] = useState<DiscoveryMethodDto>('problem_based');
  const [countryCode, setCountryCode] = useState('IN');
  const [subdivisionCode, setSubdivisionCode] = useState('');
  const [city, setCity] = useState('');
  const [taxonomyNodeId, setTaxonomyNodeId] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [problemInput, setProblemInput] = useState('');
  const [assetsInput, setAssetsInput] = useState('');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<readonly DiscoveryCandidateDto[]>([]);
  const [suggestedQuestions, setSuggestedQuestions] = useState<readonly string[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);

  async function handleDiscover(e: FormEvent) {
    e.preventDefault();
    setRunning(true);
    setError(null);
    const kws = keywordsInput.split(',').map((s) => s.trim()).filter(Boolean);
    const res = await discoverBusinessIdeas({
      method,
      countryCode,
      subdivisionCode: subdivisionCode || undefined,
      cityOrLocality: city || undefined,
      taxonomyNodeId: taxonomyNodeId || undefined,
      interests: method === 'interest_based' ? kws : undefined,
      opportunityKeywords: method === 'market_based' || method === 'opportunity_based' ? kws : undefined,
      existingAssets: method === 'resource_based' ? assetsInput.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
      problemStatement: method === 'problem_based' ? problemInput : undefined,
      includeLiveIntelligenceSignals: method === 'opportunity_based' || method === 'market_based',
    });
    setRunning(false);
    if (!res.ok || !res.data) {
      setError(res.error?.message ?? 'Could not run discovery synthesis.');
      return;
    }
    setCandidates(res.data.candidates);
    setSuggestedQuestions(res.data.aiBrainstorm.suggestedQuestions);
  }

  async function handleSaveCandidate(c: DiscoveryCandidateDto) {
    setSavingId(c.candidateId);
    setError(null);
    const res = await createSavedIdea({
      businessId: activeBusinessId,
      discoveryMethod: c.method,
      name: c.name,
      description: c.description,
      problem: c.problem,
      solution: c.solution,
      targetCustomers: c.targetCustomers,
      customerSegment: c.customerSegment,
      industryTaxonomyId: c.industryTaxonomyId,
      industryTaxonomyName: c.industryTaxonomyName,
      productServiceIds: c.productServiceIds,
      countryCode: c.countryCode,
      locationLabel: c.locationLabel,
      currencyCode: c.currencyCode,
      revenueModel: c.suggestedRevenueModel,
      requiredResources: c.requiredResources,
      indicativeStartupRequirements: c.indicativeStartupRequirements,
      differentiation: c.differentiationAngles.join('; '),
      initialRisks: c.initialRisks,
      assumptions: c.explicitAssumptions,
      unresolvedQuestions: c.unresolvedQuestions,
    });
    setSavingId(null);
    if (!res.ok || !res.data) {
      setError(res.error?.message ?? 'Could not save discovered idea.');
      return;
    }
    onIdeaSaved(res.data.idea);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-[8px] border border-[#C8A96B]/30 bg-[#F2E8D6]/40 dark:bg-[#2B221E]/60 px-4 py-3 text-xs leading-relaxed">
        <span className="font-semibold text-[#7D622D] dark:text-[#C8A96B]">AI Brainstorming Status: </span>
        {catalog.aiCapabilityStatus.unavailabilityNotice}
      </div>

      {error && (
        <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleDiscover(e)} className="neo-surface-card rounded-[8px] p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Discovery Method (6 Modes)</span>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as DiscoveryMethodDto)}
              className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
            >
              {catalog.discoveryMethods.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Target Country (Phase 01 Registry)</span>
            <select
              value={countryCode}
              onChange={(e) => {
                setCountryCode(e.target.value);
                if (e.target.value !== 'IN') setSubdivisionCode('');
              }}
              className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
            >
              {catalog.featuredCountries.map((c) => (
                <option key={c.alpha2} value={c.alpha2}>
                  {c.name} ({c.primaryCurrency ?? 'Multi'})
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Phase 05 Industry Sector (Optional)</span>
            <select
              value={taxonomyNodeId}
              onChange={(e) => setTaxonomyNodeId(e.target.value)}
              className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
            >
              <option value="">Auto-match from description</option>
              {catalog.taxonomySectors.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {countryCode === 'IN' && (
            <label className="block space-y-1 text-xs">
              <span className="font-medium">State / UT (India Subdivisions)</span>
              <select
                value={subdivisionCode}
                onChange={(e) => setSubdivisionCode(e.target.value)}
                className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
              >
                <option value="">All India / Unspecified</option>
                {catalog.indiaSubdivisions.map((s) => (
                  <option key={s.code} value={s.code}>{s.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="block space-y-1 text-xs">
            <span className="font-medium">City or District (Optional)</span>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Pune, Surat, Bengaluru"
              className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
            />
          </label>
          <label className="block space-y-1 text-xs md:col-span-2">
            <span className="font-medium">
              {method === 'problem_based'
                ? 'Customer Pain / Friction Statement'
                : method === 'resource_based'
                  ? 'Existing Assets, Space, Tools or Skills (comma-separated)'
                  : 'Interests, Market Keywords or Opportunity Themes (comma-separated)'}
            </span>
            {method === 'problem_based' ? (
              <input
                value={problemInput}
                onChange={(e) => setProblemInput(e.target.value)}
                placeholder="e.g. Cold-chain spoilage during last-mile dairy deliveries"
                className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
              />
            ) : method === 'resource_based' ? (
              <input
                value={assetsInput}
                onChange={(e) => setAssetsInput(e.target.value)}
                placeholder="e.g. 600 sq ft workshop, two-wheeler delivery van, food packaging experience"
                className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
              />
            ) : (
              <input
                value={keywordsInput}
                onChange={(e) => setKeywordsInput(e.target.value)}
                placeholder="e.g. millet snacks, export compliance, solar maintenance"
                className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
              />
            )}
          </label>
        </div>

        <button
          type="submit"
          disabled={running}
          className="neo-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-[4px] whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          <Search className="h-3.5 w-3.5" />
          {running ? 'Synthesizing Concepts…' : 'Generate Structured Candidates'}
        </button>
      </form>

      {candidates.length > 0 && (
        <div className="space-y-4">
          {candidates.map((cand) => (
            <div key={cand.candidateId} className="neo-surface-card rounded-[8px] p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs opacity-75">
                    <span>{cand.method.replace(/_/g, ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{cand.locationLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{cand.currencyCode}</span>
                    {cand.industryTaxonomyName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{cand.industryTaxonomyName}</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-semibold">{cand.name}</h3>
                </div>
                <button
                  type="button"
                  disabled={savingId === cand.candidateId}
                  onClick={() => void handleSaveCandidate(cand)}
                  className="neo-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-[4px] shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {savingId === cand.candidateId ? 'Saving…' : 'Save to Idea Workspace'}
                </button>
              </div>
              <p className="text-sm opacity-85">{cand.description}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-[#7D622D] dark:text-[#C8A96B]">Problem & Target Buyer</p>
                  <p>{cand.problem}</p>
                  <p className="opacity-75">Target: {cand.targetCustomers}</p>
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-[#7D622D] dark:text-[#C8A96B]">Explicit Assumptions & Open Questions</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {cand.explicitAssumptions.map((a) => <li key={a}>{a}</li>)}
                    {cand.unresolvedQuestions.map((q) => <li key={q} className="opacity-80">{q}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          ))}

          {suggestedQuestions.length > 0 && (
            <div className="neo-surface-card rounded-[8px] p-5 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                Structured Discovery Questions (Verify Before Investing)
              </h4>
              <ul className="list-disc pl-4 text-xs space-y-1 opacity-85">
                {suggestedQuestions.map((q) => <li key={q}>{q}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function IdeaWorkspacePanel({
  catalog,
  ideas,
  selectedIdea,
  activeBusinessId,
  onSelectIdea,
  onRefreshIdeas,
}: {
  readonly catalog: IdeaLabCatalogDto;
  readonly ideas: readonly BusinessIdeaDto[];
  readonly selectedIdea: BusinessIdeaDto | null;
  readonly activeBusinessId: string | null;
  readonly onSelectIdea: (ideaId: string) => void;
  readonly onRefreshIdeas: (selectId?: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const [solution, setSolution] = useState('');
  const [targetCustomers, setTargetCustomers] = useState('');
  const [revenueModel, setRevenueModel] = useState<BusinessModelTypeDto>('b2b');
  const [countryCode, setCountryCode] = useState('IN');
  const [differentiation, setDifferentiation] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Citation & attachment form states
  const [citeClaim, setCiteClaim] = useState('');
  const [citeTitle, setCiteTitle] = useState('');
  const [citeUrl, setCiteUrl] = useState('');
  const [citeCategory, setCiteCategory] = useState<EvidenceCategoryDto>('secondary_reporting');

  const [attFileName, setAttFileName] = useState('');
  const [attMime, setAttMime] = useState('application/pdf');
  const [attSize, setAttSize] = useState('120400');
  const [attDesc, setAttDesc] = useState('');

  async function handleCreateManual(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    const res = await createSavedIdea({
      businessId: activeBusinessId,
      discoveryMethod: 'problem_based',
      name,
      description: `${problem} — ${solution}`,
      problem,
      solution,
      targetCustomers: targetCustomers || 'Regional SME buyers',
      customerSegment: 'Early adopters',
      countryCode,
      revenueModel,
      differentiation,
    });
    setSaving(false);
    if (!res.ok || !res.data) {
      setError(res.error?.message ?? 'Could not save idea.');
      return;
    }
    setName('');
    setProblem('');
    setSolution('');
    setTargetCustomers('');
    setDifferentiation('');
    setFeedback(`Saved "${res.data.idea.name}" to Idea Lab workspace.`);
    await onRefreshIdeas(res.data.idea.id);
  }

  async function handleEditCurrent() {
    if (!selectedIdea) return;
    const res = await updateSavedIdea({
      ideaId: selectedIdea.id,
      name: selectedIdea.name,
      changeSummary: 'Checkpoint snapshot saved from Idea Workspace',
    });
    if (res.ok) {
      setFeedback(`Saved new revision snapshot (v${res.data?.idea.version ?? selectedIdea.version + 1}).`);
      await onRefreshIdeas(selectedIdea.id);
    }
  }

  async function handleAddCitation(e: FormEvent) {
    e.preventDefault();
    if (!selectedIdea) return;
    setError(null);
    const res = await addIdeaCitation({
      ideaId: selectedIdea.id,
      claim: citeClaim,
      sourceTitle: citeTitle,
      sourceUrl: citeUrl || null,
      category: citeCategory,
    });
    if (!res.ok) {
      setError(res.error?.message ?? 'Failed to add citation.');
      return;
    }
    setCiteClaim('');
    setCiteTitle('');
    setCiteUrl('');
    await onRefreshIdeas(selectedIdea.id);
  }

  async function handleAddAttachment(e: FormEvent) {
    e.preventDefault();
    if (!selectedIdea) return;
    setError(null);
    const res = await addIdeaAttachmentMetadata({
      ideaId: selectedIdea.id,
      fileName: attFileName,
      mimeType: attMime,
      sizeBytes: Number(attSize),
      description: attDesc,
    });
    if (!res.ok) {
      setError(res.error?.message ?? 'Invalid attachment metadata.');
      return;
    }
    setAttFileName('');
    setAttDesc('');
    await onRefreshIdeas(selectedIdea.id);
  }

  return (
    <div className="space-y-5">
      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}
      {feedback && <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-xs text-[#3F4D36] dark:text-[#C5D8B7]">{feedback}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 neo-surface-card rounded-[8px] p-5 space-y-4">
          <h3 className="text-sm font-semibold">Saved Ideas ({ideas.length})</h3>
          {ideas.length === 0 ? (
            <EmptyStateCard
              title="No saved ideas yet"
              description="Create a structured idea concept on the right or synthesize candidates inside Idea Discovery."
            />
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {ideas.map((idea) => {
                const active = selectedIdea?.id === idea.id;
                return (
                  <button
                    key={idea.id}
                    type="button"
                    onClick={() => onSelectIdea(idea.id)}
                    className={`w-full text-left rounded-[6px] border px-3.5 py-3 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#7D622D] bg-[#F2E8D6]/85 dark:bg-[#3B221E] dark:border-[#C8A96B]'
                        : 'border-[#3B2F2A]/12 dark:border-[#C8A96B]/14 hover:bg-[#F2E8D6]/40 dark:hover:bg-[#2B221E]/60'
                    }`}
                  >
                    <p className="text-sm font-semibold truncate">{idea.name}</p>
                    <p className="text-xs opacity-75 pt-0.5">
                      v{idea.version} · {idea.countryCode}/{idea.currencyCode} · {idea.evidenceStatus.replace(/_/g, ' ')}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {selectedIdea && (
            <div className="pt-3 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 space-y-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleEditCurrent()}
                  className="neo-btn-secondary px-3 py-1.5 text-xs font-medium rounded-[4px] cursor-pointer"
                >
                  Save Revision (v{selectedIdea.version + 1})
                </button>
                <button
                  type="button"
                  onClick={() => void duplicateSavedIdea(selectedIdea.id).then((r) => { if (r.ok && r.data) void onRefreshIdeas(r.data.idea.id); })}
                  className="neo-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-[4px] cursor-pointer"
                >
                  <Copy className="h-3 w-3" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => void convertIdeaToResearchProject(selectedIdea.id).then((r) => {
                    if (r.ok && r.data) {
                      setFeedback(r.data.researchProject.conversionNote);
                      void onRefreshIdeas(selectedIdea.id);
                    }
                  })}
                  className="neo-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                >
                  <FolderKanban className="h-3 w-3" />
                  {selectedIdea.researchProjectId ? 'Research Project Active' : 'Convert to Research Project'}
                </button>
                <button
                  type="button"
                  onClick={() => void archiveSavedIdea(selectedIdea.id).then(() => onRefreshIdeas())}
                  className="neo-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-[4px] cursor-pointer"
                >
                  <Archive className="h-3 w-3" /> Archive
                </button>
              </div>
              <p className="text-[11px] opacity-75">
                Formal registration safeguard: converting creates a validation research project only — never auto-creates a registered business.
              </p>
            </div>
          )}
        </div>

        <form onSubmit={(e) => void handleCreateManual(e)} className="lg:col-span-7 neo-surface-card rounded-[8px] p-5 space-y-4">
          <h3 className="text-sm font-semibold">Capture Structured Business Idea</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Idea Name</span>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Regional Solar Pump AMC Network" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Primary Revenue Model</span>
              <select value={revenueModel} onChange={(e) => setRevenueModel(e.target.value as BusinessModelTypeDto)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]">
                {catalog.businessModels.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Problem Solved</span>
              <textarea required rows={2} value={problem} onChange={(e) => setProblem(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Proposed Solution</span>
              <textarea required rows={2} value={solution} onChange={(e) => setSolution(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Country</span>
              <select value={countryCode} onChange={(e) => setCountryCode(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]">
                {catalog.featuredCountries.map((c) => (
                  <option key={c.alpha2} value={c.alpha2}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="font-medium">Target Customers & Differentiation</span>
              <input value={targetCustomers} onChange={(e) => setTargetCustomers(e.target.value)} placeholder="Who pays today and why switch?" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Key Differentiation Hypothesis</span>
            <input value={differentiation} onChange={(e) => setDifferentiation(e.target.value)} placeholder="e.g. 24-hour spare-parts SLA with vetted district technicians" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          </label>
          <button type="submit" disabled={saving} className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
            {saving ? 'Saving…' : 'Create & Select Idea'}
          </button>
        </form>
      </div>

      {selectedIdea && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form onSubmit={(e) => void handleAddCitation(e)} className="neo-surface-card rounded-[8px] p-5 space-y-3">
            <h4 className="text-sm font-semibold">Supporting Citations ({selectedIdea.citations.length})</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input required value={citeClaim} onChange={(e) => setCiteClaim(e.target.value)} placeholder="Specific claim backed by source" className="neo-inset-well px-3 py-2 text-xs rounded-[4px]" />
              <select value={citeCategory} onChange={(e) => setCiteCategory(e.target.value as EvidenceCategoryDto)} className="neo-inset-well px-3 py-2 text-xs rounded-[4px]">
                {catalog.evidenceCategories.map((ec) => <option key={ec.id} value={ec.id}>{ec.label}</option>)}
              </select>
              <input required value={citeTitle} onChange={(e) => setCiteTitle(e.target.value)} placeholder="Source title / publisher" className="neo-inset-well px-3 py-2 text-xs rounded-[4px]" />
              <input value={citeUrl} onChange={(e) => setCiteUrl(e.target.value)} placeholder="HTTPS reference URL (optional)" className="neo-inset-well px-3 py-2 text-xs rounded-[4px]" />
            </div>
            <button type="submit" className="neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer">
              Add Source Citation
            </button>
            {selectedIdea.citations.length > 0 && (
              <ul className="space-y-1.5 pt-2 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 text-xs">
                {selectedIdea.citations.map((c) => {
                  const safeUrl = safeIdeaLabExternalLink(c.sourceUrl);
                  return (
                    <li key={c.id} className="leading-relaxed">
                      <span className="font-medium">{c.claim}</span> · {c.category.replace(/_/g, ' ')} ·{' '}
                      {safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="underline text-[#7D622D] dark:text-[#C8A96B]">
                          {c.sourceTitle}
                        </a>
                      ) : (
                        <span>{c.sourceTitle}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </form>

          <form onSubmit={(e) => void handleAddAttachment(e)} className="neo-surface-card rounded-[8px] p-5 space-y-3">
            <h4 className="text-sm font-semibold inline-flex items-center gap-1.5">
              <Paperclip className="h-3.5 w-3.5 text-[#7D622D] dark:text-[#C8A96B]" />
              Research Attachment References ({selectedIdea.attachments.length})
            </h4>
            <p className="text-[11px] opacity-75">
              Binary cloud storage is unconfigured; VEPARI validates safe file metadata (extension, MIME type, &le;25 MB) without storing raw uploads.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input required value={attFileName} onChange={(e) => setAttFileName(e.target.value)} placeholder="notes-survey.pdf" className="neo-inset-well px-3 py-2 text-xs rounded-[4px]" />
              <input required value={attMime} onChange={(e) => setAttMime(e.target.value)} placeholder="application/pdf" className="neo-inset-well px-3 py-2 text-xs rounded-[4px]" />
              <input required value={attSize} onChange={(e) => setAttSize(e.target.value)} placeholder="Size bytes" className="neo-inset-well px-3 py-2 text-xs rounded-[4px] font-mono-tabular" />
            </div>
            <input value={attDesc} onChange={(e) => setAttDesc(e.target.value)} placeholder="Brief description of supporting notes or survey export" className="neo-inset-well w-full px-3 py-2 text-xs rounded-[4px]" />
            <button type="submit" className="neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer">
              Register File Metadata
            </button>
            {selectedIdea.attachments.length > 0 && (
              <ul className="space-y-1 pt-2 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 text-xs">
                {selectedIdea.attachments.map((a) => (
                  <li key={a.id} className="font-mono-tabular">
                    {a.fileName} · {a.mimeType} · {(a.sizeBytes / 1024).toFixed(1)} KB
                  </li>
                ))}
              </ul>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
