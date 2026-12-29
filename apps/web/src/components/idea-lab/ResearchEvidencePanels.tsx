import { useState, type FormEvent } from 'react';
import {
  addIdeaCompetitor,
  addIdeaCustomerValidation,
  formatMinorUnits,
  safeIdeaLabExternalLink,
  saveIdeaMarketResearch,
  type CompetitorDto,
  type CustomerValidationDto,
  type IdeaLabCatalogDto,
  type MarketResearchDto,
} from '../../services/ideaLab/ideaLabApiClient.ts';
import { DataTable, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

export function MarketResearchPanel({
  ideaId,
  countryCode,
  currencyCode,
  catalog,
  initialResearch,
  onUpdated,
}: {
  readonly ideaId: string;
  readonly countryCode: string;
  readonly currencyCode: string;
  readonly catalog: IdeaLabCatalogDto;
  readonly initialResearch: MarketResearchDto | null;
  readonly onUpdated: () => Promise<void>;
}) {
  const [overviewSummary, setOverviewSummary] = useState(initialResearch?.overviewSummary ?? '');
  const [drivers, setDrivers] = useState(initialResearch?.demandDrivers.join(', ') ?? '');
  const [constraints, setConstraints] = useState(initialResearch?.demandConstraints.join(', ') ?? '');
  const [boundary, setBoundary] = useState(initialResearch?.tamSamSom?.targetCustomerBoundary ?? '');
  const [timePeriod, setTimePeriod] = useState(initialResearch?.tamSamSom?.timePeriod ?? 'FY 2026-27');
  const [methodology, setMethodology] = useState<'bottom_up' | 'top_down' | 'value_theory' | 'unspecified'>('bottom_up');
  const [units, setUnits] = useState('');
  const [arpu, setArpu] = useState('');
  const [samPct, setSamPct] = useState('25');
  const [somPct, setSomPct] = useState('5');
  const [sourceCitation, setSourceCitation] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [assumptions, setAssumptions] = useState('');
  const [limitations, setLimitations] = useState('');
  const [fetchTrends, setFetchTrends] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const parsedUnits = units.trim() ? Number(units) : null;
    const parsedArpuMinor = arpu.trim() ? Math.round(Number(arpu) * 100) : null;

    const res = await saveIdeaMarketResearch({
      ideaId,
      overviewSummary,
      demandDrivers: drivers.split(',').map((s) => s.trim()).filter(Boolean),
      demandConstraints: constraints.split(',').map((s) => s.trim()).filter(Boolean),
      demandEvidenceCategory: 'secondary_reporting',
      fetchTrends,
      tamSamSomInput: {
        targetCustomerBoundary: boundary,
        geographyCode: countryCode,
        geographyLabel: catalog.featuredCountries.find((c) => c.alpha2 === countryCode)?.name ?? countryCode,
        timePeriod,
        currencyCode,
        totalAddressableUnits: parsedUnits,
        averageAnnualRevenuePerUnitMinor: parsedArpuMinor,
        serviceableSharePct: samPct ? Number(samPct) : null,
        obtainableSharePct: somPct ? Number(somPct) : null,
        sourceCitation,
        sourceUrl: sourceUrl || null,
        sourceCategory: 'secondary_reporting',
        methodology,
        explicitAssumptions: assumptions.split(';').map((s) => s.trim()).filter(Boolean),
        limitations: limitations.split(';').map((s) => s.trim()).filter(Boolean),
      },
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error?.message ?? 'Could not save market research.');
      return;
    }
    await onUpdated();
  }

  return (
    <div className="space-y-5">
      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}

      <form onSubmit={(e) => void handleSave(e)} className="neo-surface-card rounded-[8px] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Market Overview & Grounded TAM / SAM / SOM</h3>
          {initialResearch?.tamSamSom && (
            <StatusBadge label={initialResearch.tamSamSom.completenessStatus} />
          )}
        </div>
        <textarea
          rows={2}
          value={overviewSummary}
          onChange={(e) => setOverviewSummary(e.target.value)}
          placeholder="Document structural demand drivers, seasonality, and buyer purchasing cycle..."
          className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <input value={drivers} onChange={(e) => setDrivers(e.target.value)} placeholder="Demand drivers (comma-separated)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <input value={constraints} onChange={(e) => setConstraints(e.target.value)} placeholder="Demand friction / constraints (comma-separated)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
        </div>

        <div className="pt-3 border-t border-[#3B2F2A]/10 dark:border-[#C8A96B]/14 space-y-3">
          <p className="text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B]">
            TAM / SAM / SOM Calculator (Incomplete inputs return honest Incomplete Research state — zero invented numbers)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input value={boundary} onChange={(e) => setBoundary(e.target.value)} placeholder="Target customer boundary" className="neo-inset-well px-3 py-2 rounded-[4px]" />
            <input value={timePeriod} onChange={(e) => setTimePeriod(e.target.value)} placeholder="Time period (e.g. FY 2026-27)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
            <select value={methodology} onChange={(e) => setMethodology(e.target.value as typeof methodology)} className="neo-inset-well px-3 py-2 rounded-[4px]">
              <option value="bottom_up">Methodology: Bottom-Up</option>
              <option value="top_down">Methodology: Top-Down</option>
              <option value="value_theory">Methodology: Value Theory</option>
              <option value="unspecified">Unspecified</option>
            </select>
            <input value={units} onChange={(e) => setUnits(e.target.value)} placeholder="Addressable units/buyers" className="neo-inset-well px-3 py-2 rounded-[4px] font-mono-tabular" />
            <input value={arpu} onChange={(e) => setArpu(e.target.value)} placeholder={`Annual spend/unit (${currencyCode})`} className="neo-inset-well px-3 py-2 rounded-[4px] font-mono-tabular" />
            <div className="grid grid-cols-2 gap-2">
              <input value={samPct} onChange={(e) => setSamPct(e.target.value)} placeholder="SAM %" className="neo-inset-well px-3 py-2 rounded-[4px] font-mono-tabular" />
              <input value={somPct} onChange={(e) => setSomPct(e.target.value)} placeholder="SOM % of SAM" className="neo-inset-well px-3 py-2 rounded-[4px] font-mono-tabular" />
            </div>
            <input value={sourceCitation} onChange={(e) => setSourceCitation(e.target.value)} placeholder="Primary/secondary source citation" className="neo-inset-well px-3 py-2 rounded-[4px] sm:col-span-2" />
            <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="HTTPS source URL (optional)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
            <input value={assumptions} onChange={(e) => setAssumptions(e.target.value)} placeholder="Assumptions (semicolon-separated)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
            <input value={limitations} onChange={(e) => setLimitations(e.target.value)} placeholder="Limitations / gaps (semicolon-separated)" className="neo-inset-well px-3 py-2 rounded-[4px] sm:col-span-2" />
          </div>
          <label className="inline-flex items-center gap-2 text-xs">
            <input type="checkbox" checked={fetchTrends} onChange={(e) => setFetchTrends(e.target.checked)} />
            Attach relevant live Phase 03 macro & policy trends for {countryCode}
          </label>
        </div>

        <button type="submit" disabled={saving} className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
          {saving ? 'Computing…' : 'Save & Audit Market Research'}
        </button>
      </form>

      {initialResearch?.tamSamSom && (
        <div className="neo-surface-card rounded-[8px] p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono-tabular">
            <div>
              <p className="text-xs opacity-70">TAM (Total Addressable)</p>
              <p className="text-lg font-semibold">{formatMinorUnits(initialResearch.tamSamSom.tamMinor, initialResearch.tamSamSom.currencyCode)}</p>
            </div>
            <div>
              <p className="text-xs opacity-70">SAM (Serviceable)</p>
              <p className="text-lg font-semibold">{formatMinorUnits(initialResearch.tamSamSom.samMinor, initialResearch.tamSamSom.currencyCode)}</p>
            </div>
            <div>
              <p className="text-xs opacity-70">SOM (Obtainable)</p>
              <p className="text-lg font-semibold">{formatMinorUnits(initialResearch.tamSamSom.somMinor, initialResearch.tamSamSom.currencyCode)}</p>
            </div>
          </div>
          {initialResearch.tamSamSom.missingRequirements.length > 0 && (
            <ul className="list-disc pl-4 text-xs text-[#8C3F31] dark:text-[#F0ADA0] space-y-0.5">
              {initialResearch.tamSamSom.missingRequirements.map((req) => <li key={req}>{req}</li>)}
            </ul>
          )}
          <div className="text-xs opacity-80 space-y-1">
            {initialResearch.tamSamSom.calculationTrace.map((line) => <p key={line}>{line}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}

export function CustomerValidationPanel({
  ideaId,
  validations,
  onUpdated,
}: {
  readonly ideaId: string;
  readonly validations: readonly CustomerValidationDto[];
  readonly onUpdated: () => Promise<void>;
}) {
  const [entryType, setEntryType] = useState<CustomerValidationDto['entryType']>('interview');
  const [classification, setClassification] = useState<CustomerValidationDto['evidenceClassification']>('customer_opinion');
  const [segmentLabel, setSegmentLabel] = useState('');
  const [participantCount, setParticipantCount] = useState('5');
  const [painPoint, setPainPoint] = useState('');
  const [severity, setSeverity] = useState('high');
  const [frequency, setFrequency] = useState('frequent');
  const [currentSpend, setCurrentSpend] = useState('');
  const [wtp, setWtp] = useState('');
  const [observed, setObserved] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await addIdeaCustomerValidation({
      ideaId,
      entryType,
      evidenceClassification: classification,
      segmentLabel,
      participantCount: Number(participantCount),
      painPoint,
      severity,
      frequency,
      currentSpendingNote: currentSpend,
      willingnessToPayEvidence: wtp,
      observedBehaviourNote: observed,
    });
    if (!res.ok) {
      setError(res.error?.message ?? 'Could not record customer validation log.');
      return;
    }
    setSegmentLabel('');
    setPainPoint('');
    setCurrentSpend('');
    setWtp('');
    setObserved('');
    await onUpdated();
  }

  return (
    <div className="space-y-5">
      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}
      <form onSubmit={(e) => void handleSubmit(e)} className="neo-surface-card rounded-[8px] p-5 space-y-3 text-xs">
        <h3 className="text-sm font-semibold">Log Customer & Problem Validation (Opinion ≠ Proof)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select value={entryType} onChange={(e) => setEntryType(e.target.value as CustomerValidationDto['entryType'])} className="neo-inset-well px-3 py-2 rounded-[4px]">
            <option value="interview">Customer Interview</option>
            <option value="survey">Structured Survey</option>
            <option value="field_observation">Field Observation</option>
            <option value="pilot_result">Paid Pilot / Pre-Order</option>
          </select>
          <select value={classification} onChange={(e) => setClassification(e.target.value as CustomerValidationDto['evidenceClassification'])} className="neo-inset-well px-3 py-2 rounded-[4px]">
            <option value="founder_assumption">Founder Assumption</option>
            <option value="customer_opinion">Customer Opinion (Not Purchase Proof)</option>
            <option value="observed_behaviour">Observed Behaviour</option>
            <option value="verified_evidence">Verified Spend / Commitment</option>
          </select>
          <input required value={segmentLabel} onChange={(e) => setSegmentLabel(e.target.value)} placeholder="Customer segment" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <input required type="number" min={1} value={participantCount} onChange={(e) => setParticipantCount(e.target.value)} placeholder="Participants" className="neo-inset-well px-3 py-2 rounded-[4px] font-mono-tabular" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input required value={painPoint} onChange={(e) => setPainPoint(e.target.value)} placeholder="Specific pain point observed" className="neo-inset-well px-3 py-2 rounded-[4px] sm:col-span-2" />
          <div className="grid grid-cols-2 gap-2">
            <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="neo-inset-well px-2 py-2 rounded-[4px]">
              <option value="low">Severity: Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <select value={frequency} onChange={(e) => setFrequency(e.target.value)} className="neo-inset-well px-2 py-2 rounded-[4px]">
              <option value="rare">Rare</option>
              <option value="occasional">Occasional</option>
              <option value="frequent">Frequent</option>
              <option value="daily_critical">Daily Critical</option>
            </select>
          </div>
          <input value={currentSpend} onChange={(e) => setCurrentSpend(e.target.value)} placeholder="Current spend on workaround" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <input value={wtp} onChange={(e) => setWtp(e.target.value)} placeholder="Willingness-to-pay evidence" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <input value={observed} onChange={(e) => setObserved(e.target.value)} placeholder="Observed behaviour / pilot proof" className="neo-inset-well px-3 py-2 rounded-[4px]" />
        </div>
        <button type="submit" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
          Record Customer Validation
        </button>
      </form>

      <DataTable
        rows={validations}
        rowKey={(r) => r.id}
        emptyTitle="No customer validation entries logged"
        emptyDescription="Record interviews, surveys, field observations, or pilot orders while keeping opinions separate from verified purchase behaviour."
        columns={[
          { key: 'type', header: 'Type & Evidence', render: (r) => <div className="space-y-1"><StatusBadge label={r.evidenceClassification} /><div className="text-xs opacity-75">{r.entryType.replace(/_/g, ' ')} · n={r.participantCount}</div></div> },
          { key: 'segment', header: 'Segment & Pain', render: (r) => <div className="space-y-0.5"><p className="font-medium text-xs">{r.segmentLabel}</p><p className="text-xs opacity-80">{r.painPoint}</p></div> },
          { key: 'warning', header: 'Proof Guardrail', render: (r) => <p className="text-xs opacity-80 max-w-sm">{r.proofOfPurchaseWarning}</p> },
        ]}
      />
    </div>
  );
}

export function CompetitorAnalysisPanel({
  ideaId,
  countryCode,
  competitors,
  onUpdated,
}: {
  readonly ideaId: string;
  readonly countryCode: string;
  readonly competitors: readonly CompetitorDto[];
  readonly onUpdated: () => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CompetitorDto['competitorKind']>('direct');
  const [scope, setScope] = useState<CompetitorDto['scope']>('local');
  const [url, setUrl] = useState('');
  const [facts, setFacts] = useState('');
  const [observations, setObservations] = useState('');
  const [pricing, setPricing] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await addIdeaCompetitor({
      ideaId,
      name,
      competitorKind: kind,
      scope,
      countryCode,
      publicWebsiteUrl: url || null,
      verifiedFacts: facts.split(';').map((s) => s.trim()).filter(Boolean),
      researcherObservations: observations.split(';').map((s) => s.trim()).filter(Boolean),
      pricingObservation: pricing,
    });
    if (!res.ok) {
      setError(res.error?.message ?? 'Could not add competitor.');
      return;
    }
    setName('');
    setUrl('');
    setFacts('');
    setObservations('');
    setPricing('');
    await onUpdated();
  }

  return (
    <div className="space-y-5">
      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}
      <form onSubmit={(e) => void handleSubmit(e)} className="neo-surface-card rounded-[8px] p-5 space-y-3 text-xs">
        <h3 className="text-sm font-semibold">Add Competitor / Substitute Profile</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Competitor or substitute name" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <select value={kind} onChange={(e) => setKind(e.target.value as CompetitorDto['competitorKind'])} className="neo-inset-well px-3 py-2 rounded-[4px]">
            <option value="direct">Direct Competitor</option>
            <option value="indirect">Indirect Competitor</option>
            <option value="substitute">Substitute / Workaround</option>
          </select>
          <select value={scope} onChange={(e) => setScope(e.target.value as CompetitorDto['scope'])} className="neo-inset-well px-3 py-2 rounded-[4px]">
            <option value="local">Local</option>
            <option value="regional">Regional</option>
            <option value="national">National</option>
            <option value="international">International</option>
          </select>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Public HTTPS URL (validated)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input value={facts} onChange={(e) => setFacts(e.target.value)} placeholder="Verified public facts (; separated)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <input value={observations} onChange={(e) => setObservations(e.target.value)} placeholder="Researcher observations (; separated)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
          <input value={pricing} onChange={(e) => setPricing(e.target.value)} placeholder="Observed pricing (never guessed)" className="neo-inset-well px-3 py-2 rounded-[4px]" />
        </div>
        <button type="submit" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
          Save Competitor Record
        </button>
      </form>

      <DataTable
        rows={competitors}
        rowKey={(r) => r.id}
        emptyTitle="No competitors logged yet"
        emptyDescription="Add direct, indirect, or substitute offerings with verified public links and explicit separation from field observations."
        columns={[
          {
            key: 'name',
            header: 'Competitor',
            render: (r) => {
              const safeUrl = safeIdeaLabExternalLink(r.publicWebsiteUrl);
              return (
                <div className="space-y-0.5 text-xs">
                  <p className="font-semibold">{r.name}</p>
                  <p className="opacity-75">{r.competitorKind} · {r.scope} · {r.researchDate}</p>
                  {safeUrl && (
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="underline text-[#7D622D] dark:text-[#C8A96B]">
                      {safeUrl}
                    </a>
                  )}
                </div>
              );
            },
          },
          { key: 'status', header: 'Verification', render: (r) => <StatusBadge label={r.verificationStatus} /> },
          {
            key: 'pricing',
            header: 'Facts vs Observations & Pricing',
            render: (r) => (
              <div className="text-xs space-y-1 max-w-md">
                <p><span className="font-medium">Pricing:</span> {r.pricingObservation}</p>
                {r.verifiedFacts.length > 0 && <p className="opacity-85">Verified: {r.verifiedFacts.join('; ')}</p>}
                {r.researcherObservations.length > 0 && <p className="opacity-75">Observed: {r.researcherObservations.join('; ')}</p>}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
