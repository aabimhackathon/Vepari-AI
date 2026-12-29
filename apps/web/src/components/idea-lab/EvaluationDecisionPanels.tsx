import { useState, type FormEvent } from 'react';
import { Download } from 'lucide-react';
import {
  addIdeaLocationComparison,
  compareSavedIdeas,
  formatMinorUnits,
  generateIdeaValidationReport,
  recordIdeaDecision,
  safeIdeaLabExternalLink,
  type BusinessIdeaDto,
  type DecisionOutcomeDto,
  type DecisionRecordDto,
  type FeasibilityRiskDto,
  type IdeaComparisonRowDto,
  type IdeaLabCatalogDto,
  type LocationComparisonDto,
  type ValidationReportDto,
} from '../../services/ideaLab/ideaLabApiClient.ts';
import {
  BreakdownBars,
  DataTable,
  PrintableSheet,
  StatusBadge,
} from '../workspace/WorkspacePrimitives.tsx';

export function FeasibilityRiskPanel({
  assessment,
}: {
  readonly assessment: FeasibilityRiskDto;
}) {
  return (
    <div className="space-y-5">
      <div className="rounded-[8px] border border-[#C8A96B]/30 bg-[#F2E8D6]/40 dark:bg-[#2B221E]/60 px-4 py-3 text-xs leading-relaxed">
        {assessment.falsePrecisionGuardNote}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="neo-surface-card rounded-[8px] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">7-Dimension Feasibility Audit</h3>
            <StatusBadge label={assessment.overallStatus} />
          </div>
          <BreakdownBars
            items={assessment.dimensions.map((d) => ({
              label: `${d.label} (${d.level.replace(/_/g, ' ')})`,
              value: d.numericIndicator,
              display: `${d.numericIndicator}/100`,
              tone: d.level === 'strong' ? 'olive' : d.level === 'weak' ? 'terracotta' : 'bronze',
            }))}
          />
        </div>

        <div className="neo-surface-card rounded-[8px] p-5 space-y-3">
          <h3 className="text-sm font-semibold">Next Validation Steps & Research Gaps</h3>
          {assessment.keyResearchGaps.length === 0 ? (
            <p className="text-xs opacity-75">No critical research gaps detected in current logs.</p>
          ) : (
            <ul className="list-disc pl-4 text-xs space-y-1.5 opacity-85">
              {assessment.keyResearchGaps.map((g) => <li key={g}>{g}</li>)}
            </ul>
          )}

          {assessment.regulatoryPortalsReferenced.length > 0 && (
            <div className="pt-3 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 space-y-1.5">
              <p className="text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B]">
                Official Regulatory Awareness Portals (Phase 03)
              </p>
              <ul className="space-y-1 text-xs">
                {assessment.regulatoryPortalsReferenced.map((p) => {
                  const safeUrl = safeIdeaLabExternalLink(p.url);
                  return (
                    <li key={p.url}>
                      {safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="underline text-[#7D622D] dark:text-[#C8A96B]">
                          {p.title}
                        </a>
                      ) : (
                        <span>{p.title}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>

      <DataTable
        rows={assessment.risks}
        rowKey={(r) => r.category}
        columns={[
          { key: 'label', header: 'Risk Dimension', render: (r) => <span className="text-xs font-medium">{r.label}</span> },
          { key: 'lvl', header: 'Level', render: (r) => <StatusBadge label={r.riskLevel} /> },
          { key: 'rat', header: 'Rationale & Mitigation', render: (r) => <div className="text-xs space-y-0.5 max-w-lg"><p>{r.rationale}</p><p className="opacity-75">Mitigation: {r.mitigationSteps[0]}</p></div> },
        ]}
      />
    </div>
  );
}

export function LocationComparisonPanel({
  ideaId,
  catalog,
  locations,
  onUpdated,
}: {
  readonly ideaId: string;
  readonly catalog: IdeaLabCatalogDto;
  readonly locations: readonly LocationComparisonDto[];
  readonly onUpdated: () => Promise<void>;
}) {
  const [label, setLabel] = useState('');
  const [scopeLevel, setScopeLevel] = useState<'city' | 'district' | 'state' | 'country' | 'region' | 'export_market'>('city');
  const [countryCode, setCountryCode] = useState('IN');
  const [rent, setRent] = useState('');
  const [demandNote, setDemandNote] = useState('');
  const [supplyNote, setSupplyNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await addIdeaLocationComparison({
      ideaId,
      label,
      scopeLevel,
      countryCode,
      estimatedMonthlyRentMinor: rent.trim() ? Math.round(Number(rent) * 100) : null,
      localDemandSignalNote: demandNote,
      supplyAccessNote: supplyNote,
    });
    if (!res.ok) {
      setError(res.error?.message ?? 'Could not add location candidate.');
      return;
    }
    setLabel('');
    setRent('');
    setDemandNote('');
    setSupplyNote('');
    await onUpdated();
  }

  return (
    <div className="space-y-5">
      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}
      <form onSubmit={(e) => void handleAdd(e)} className="neo-surface-card rounded-[8px] p-5 space-y-3 text-xs">
        <h3 className="text-sm font-semibold">Compare Locations & Target Markets (Phase 01 Registry)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="City, district, state or export hub" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <select value={scopeLevel} onChange={(e) => setScopeLevel(e.target.value as typeof scopeLevel)} className="neo-inset-well px-3 py-2 rounded-[4px]">
            <option value="city">City</option>
            <option value="district">District</option>
            <option value="state">State / Province</option>
            <option value="country">Country</option>
            <option value="region">Region</option>
            <option value="export_market">Export Market</option>
          </select>
          <select value={countryCode} onChange={(e) => setCountryCode(e.target.value)} className="neo-inset-well px-3 py-2 rounded-[4px]">
            {catalog.featuredCountries.map((c) => <option key={c.alpha2} value={c.alpha2}>{c.name} ({c.primaryCurrency ?? '—'})</option>)}
          </select>
          <input value={rent} onChange={(e) => setRent(e.target.value)} placeholder="Est. monthly rent (optional)" className="neo-inset-well px-3 py-2 rounded-[4px] font-mono-tabular" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input value={demandNote} onChange={(e) => setDemandNote(e.target.value)} placeholder="Grounded local demand note (do not divide national figures)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <input value={supplyNote} onChange={(e) => setSupplyNote(e.target.value)} placeholder="Supplier & talent ecosystem access note" className="neo-inset-well px-3 py-2 rounded-[4px]" />
        </div>
        <button type="submit" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
          Add Location Candidate
        </button>
      </form>

      <DataTable
        rows={locations}
        rowKey={(l) => l.id}
        emptyTitle="No location candidates added"
        emptyDescription="Add cities, states, countries, or export markets to compare operating costs, supply chain access, and unavailable data gaps side by side."
        columns={[
          { key: 'loc', header: 'Location & Currency', render: (l) => <div className="text-xs"><p className="font-semibold">{l.label}</p><p className="opacity-75">{l.countryName} · {l.currencyCode ?? 'N/A'} · {l.scopeLevel}</p></div> },
          { key: 'rent', header: 'Monthly Rent Est.', align: 'right', render: (l) => formatMinorUnits(l.estimatedMonthlyRentMinor, l.currencyCode ?? 'INR') },
          { key: 'notes', header: 'Local Evidence & Gaps', render: (l) => <div className="text-xs space-y-0.5 max-w-md"><p>{l.localDemandSignalNote}</p>{l.unavailableMetrics.length > 0 && <p className="opacity-70">{l.unavailableMetrics[0]}</p>}</div> },
        ]}
      />
    </div>
  );
}

export function IdeaComparisonAndDecisionPanel({
  ideas,
  selectedIdea,
  decisions,
  onUpdated,
}: {
  readonly ideas: readonly BusinessIdeaDto[];
  readonly selectedIdea: BusinessIdeaDto;
  readonly decisions: readonly DecisionRecordDto[];
  readonly onUpdated: () => Promise<void>;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([selectedIdea.id]);
  const [rows, setRows] = useState<readonly IdeaComparisonRowDto[]>([]);
  const [guidance, setGuidance] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<DecisionOutcomeDto>('research_more');
  const [rationale, setRationale] = useState('');
  const [assumptionsLeft, setAssumptionsLeft] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleCompare() {
    setError(null);
    const ids = selectedIds.length ? selectedIds : [selectedIdea.id];
    const res = await compareSavedIdeas(ids);
    if (!res.ok || !res.data) {
      setError(res.error?.message ?? 'Could not run comparison matrix.');
      return;
    }
    setRows(res.data.rows);
    setGuidance(res.data.guidanceNote);
  }

  async function handleDecision(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await recordIdeaDecision({
      ideaId: selectedIdea.id,
      outcome,
      rationale,
      keyAssumptionsRemaining: assumptionsLeft.split(',').map((s) => s.trim()).filter(Boolean),
    });
    if (!res.ok) {
      setError(res.error?.message ?? 'Could not record founder decision.');
      return;
    }
    setRationale('');
    setAssumptionsLeft('');
    await onUpdated();
  }

  function toggleIdea(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <div className="space-y-5">
      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}

      <div className="neo-surface-card rounded-[8px] p-5 space-y-4">
        <h3 className="text-sm font-semibold">Side-by-Side 12-Factor Idea Comparison (No Auto-Winner)</h3>
        <div className="flex flex-wrap gap-2">
          {ideas.map((idea) => {
            const checked = selectedIds.includes(idea.id);
            return (
              <button
                key={idea.id}
                type="button"
                onClick={() => toggleIdea(idea.id)}
                className={`px-3 py-1.5 text-xs rounded-[4px] border cursor-pointer ${
                  checked
                    ? 'border-[#7D622D] bg-[#F2E8D6]/85 dark:bg-[#3B221E] font-semibold'
                    : 'border-[#3B2F2A]/14 dark:border-[#C8A96B]/18 opacity-75'
                }`}
              >
                {idea.name}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => void handleCompare()} className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
          Compare Selected Ideas ({selectedIds.length})
        </button>

        {guidance && <p className="text-xs opacity-80">{guidance}</p>}

        {rows.length > 0 && (
          <DataTable
            rows={rows}
            rowKey={(r) => r.ideaId}
            columns={[
              { key: 'name', header: 'Idea', render: (r) => <span className="font-medium text-xs">{r.ideaName}</span> },
              { key: 'comp', header: 'Data Completeness', align: 'right', render: (r) => `${r.dataCompletenessPct}%` },
              { key: 'idx', header: 'Explainable Index', align: 'right', render: (r) => `${r.compositeExplainableIndex}/100` },
              { key: 'q', header: 'Open Questions', align: 'right', render: (r) => String(r.unresolvedQuestionsCount) },
              { key: 'dec', header: 'Latest Decision', render: (r) => (r.latestDecision ? <StatusBadge label={r.latestDecision} /> : <span className="text-xs opacity-60">Undecided</span>) },
            ]}
          />
        )}
      </div>

      <form onSubmit={(e) => void handleDecision(e)} className="neo-surface-card rounded-[8px] p-5 space-y-3 text-xs">
        <h3 className="text-sm font-semibold">Record Explicit Decision for &ldquo;{selectedIdea.name}&rdquo;</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={outcome} onChange={(e) => setOutcome(e.target.value as DecisionOutcomeDto)} className="neo-inset-well px-3 py-2 rounded-[4px]">
            <option value="proceed">Proceed to Detailed Preparation</option>
            <option value="modify">Modify Model / Customer Segment</option>
            <option value="research_more">Research More Before Deciding</option>
            <option value="defer">Defer for Later Timing</option>
            <option value="reject">Reject Based on Evidence</option>
          </select>
          <input required value={rationale} onChange={(e) => setRationale(e.target.value)} placeholder="Decision rationale grounded in evidence reviewed" className="neo-inset-well px-3 py-2 rounded-[4px] sm:col-span-2" />
        </div>
        <input value={assumptionsLeft} onChange={(e) => setAssumptionsLeft(e.target.value)} placeholder="Key unresolved assumptions remaining (comma-separated)" className="neo-inset-well w-full px-3 py-2 rounded-[4px]" />
        <button type="submit" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
          Log Decision to Audit Trail
        </button>

        {decisions.length > 0 && (
          <div className="pt-3 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 space-y-2">
            <h4 className="font-semibold">Decision History ({decisions.length})</h4>
            {decisions.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-[#3B2F2A]/8 dark:border-[#C8A96B]/10 last:border-0">
                <div>
                  <span className="font-semibold">{d.outcome.replace(/_/g, ' ').toUpperCase()}</span> — {d.rationale}
                </div>
                <span className="font-mono-tabular opacity-70">{d.decidedAt.slice(0, 10)}</span>
              </div>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}

export function ValidationReportPanel({
  ideaId,
}: {
  readonly ideaId: string;
}) {
  const [report, setReport] = useState<ValidationReportDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    const res = await generateIdeaValidationReport(ideaId);
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error?.message ?? 'Could not generate validation report.');
      return;
    }
    setReport(res.data.report);
  }

  function handleDownloadMarkdown() {
    if (!report) return;
    const blob = new Blob([report.markdownExport], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vepari-validation-${report.idea.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGenerate()}
          className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer"
        >
          {loading ? 'Generating Validation Report…' : 'Compile Full Validation Report'}
        </button>
        {report && (
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="neo-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Export Markdown (.md)
          </button>
        )}
      </div>

      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}

      {report && (
        <PrintableSheet title={`Validation Dossier — ${report.idea.name}`}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-tabular">
            <div><span className="opacity-70 block">Version</span>v{report.idea.version}</div>
            <div><span className="opacity-70 block">Country / Currency</span>{report.idea.countryCode} / {report.idea.currencyCode}</div>
            <div><span className="opacity-70 block">Cited Records</span>{report.evidenceSummary.citedCount}</div>
            <div><span className="opacity-70 block">Assumptions / Unverified</span>{report.evidenceSummary.unverifiedOrAssumedCount}</div>
          </div>
          <pre className="whitespace-pre-wrap text-xs leading-relaxed font-sans bg-white/50 dark:bg-[#1F1815]/50 p-4 rounded-[6px] border border-[#3B2F2A]/12">
            {report.markdownExport}
          </pre>
          <p className="text-[11px] opacity-75">{report.disclaimer}</p>
        </PrintableSheet>
      )}
    </div>
  );
}
