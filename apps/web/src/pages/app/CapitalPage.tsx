import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Landmark, Scale } from 'lucide-react';
import { IndianEntityType } from '@vepari/statutory-rules';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  getBusinessMemoryProfile,
  hasBusinessPermission,
  type BusinessDocumentMetadata,
} from '../../services/businesses/businessService.ts';
import {
  listCreditRecordsBounded,
  listLedgerAccounts,
  listLedgerEntriesBounded,
  type CreditRecordItem,
  type LedgerAccountRecord,
  type LedgerEntryRecord,
} from '../../services/accounting/accountingService.ts';
import { listVaultDocuments } from '../../services/paperwork/paperworkService.ts';
import {
  computeCapitalReadiness,
  computeDscrRatio,
  computeEmiPaise,
  computeWorkingCapitalGapPaise,
  evaluateOpportunityEligibility,
  listFundingApplications,
  listPublishedFundingOpportunities,
  updateFundingApplicationStage,
  upsertFundingApplication,
  type ApplicationStage,
  type FundingApplicationRecord,
  type FundingOpportunityRecord,
  type FundingType,
} from '../../services/pillars/capitalService.ts';
import {
  BreakdownBars,
  DataTable,
  EmptyStateCard,
  PrintableSheet,
  RupeeInput,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
  formatInrFromPaise,
  parseRupeeStringToPaise,
} from '../../components/workspace/WorkspacePrimitives.tsx';

type CapitalTab =
  | 'readiness'
  | 'opportunities'
  | 'eligibility'
  | 'calculators'
  | 'dpr'
  | 'applications'
  | 'compare';

const STAGES: readonly ApplicationStage[] = [
  'DRAFT',
  'READY_TO_SUBMIT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
];

export default function CapitalPage() {
  const { activeBusinessId, activeMembership, activeRole } = useAuth();
  const [tab, setTab] = useState<CapitalTab>('readiness');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [accounts, setAccounts] = useState<LedgerAccountRecord[]>([]);
  const [entries, setEntries] = useState<LedgerEntryRecord[]>([]);
  const [documents, setDocuments] = useState<BusinessDocumentMetadata[]>([]);
  const [creditRecords, setCreditRecords] = useState<CreditRecordItem[]>([]);
  const [udyamStatus, setUdyamStatus] = useState<Awaited<ReturnType<typeof getBusinessMemoryProfile>>>(null);
  const [opportunities, setOpportunities] = useState<FundingOpportunityRecord[]>([]);
  const [applications, setApplications] = useState<FundingApplicationRecord[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Calculators
  const [loanRupees, setLoanRupees] = useState('1000000');
  const [ratePct, setRatePct] = useState('10.5');
  const [tenureMonths, setTenureMonths] = useState('36');
  const [arDays, setArDays] = useState('45');
  const [invDays, setInvDays] = useState('30');
  const [apDays, setApDays] = useState('25');

  // Application tracker form
  const [appTitle, setAppTitle] = useState('');
  const [appProvider, setAppProvider] = useState('');
  const [appType, setAppType] = useState<FundingType>('BANK_LOAN');
  const [appAmount, setAppAmount] = useState('');
  const [appNotes, setAppNotes] = useState('');

  // DPR narrative inputs
  const [dprPurpose, setDprPurpose] = useState('');
  const [dprMarket, setDprMarket] = useState('');

  const canWrite = activeRole ? hasBusinessPermission(activeRole, 'CAPITAL_WRITE') : false;
  const entityType = activeMembership?.entityType ?? IndianEntityType.SOLE_PROPRIETORSHIP;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const oppsPromise = listPublishedFundingOpportunities().catch(() => []);
      if (!activeBusinessId) {
        setOpportunities(await oppsPromise);
        setAccounts([]);
        setEntries([]);
        setDocuments([]);
        setCreditRecords([]);
        setApplications([]);
        return;
      }
      const [opps, accs, ents, docs, creds, mem, apps] = await Promise.all([
        oppsPromise,
        listLedgerAccounts(activeBusinessId).catch(() => []),
        listLedgerEntriesBounded(activeBusinessId, undefined, 200).then((r) => r.items).catch(() => []),
        listVaultDocuments(activeBusinessId, 60, activeRole ?? undefined).catch(() => []),
        listCreditRecordsBounded(activeBusinessId, undefined, 50).then((r) => r.items).catch(() => []),
        getBusinessMemoryProfile(activeBusinessId).catch(() => null),
        listFundingApplications(activeBusinessId).catch(() => []),
      ]);
      setOpportunities(opps);
      setAccounts(accs);
      setEntries(ents);
      setDocuments(docs);
      setCreditRecords(creds);
      setUdyamStatus(mem);
      setApplications(apps);
    } catch {
      setError('Unable to load Capital pillar records right now.');
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId, activeRole]);

  useEffect(() => {
    void load();
  }, [load]);

  const readiness = useMemo(
    () =>
      computeCapitalReadiness({
        accounts,
        entries,
        documents,
        creditRecords,
        udyamStatus: udyamStatus?.udyamStatus,
        entityType,
      }),
    [accounts, creditRecords, documents, entityType, entries, udyamStatus],
  );

  const hasUdyamDoc = documents.some((d) => d.checklistKey === 'udyam_cert' && d.status !== 'ARCHIVED');

  const emiResult = useMemo(() => {
    const p = parseRupeeStringToPaise(loanRupees) ?? 0;
    const r = Number(ratePct) || 0;
    const m = Math.max(1, Math.floor(Number(tenureMonths) || 0));
    return computeEmiPaise(p, r, m);
  }, [loanRupees, ratePct, tenureMonths]);

  const wcResult = useMemo(
    () =>
      computeWorkingCapitalGapPaise(
        readiness.revenuePaise > 0 ? readiness.revenuePaise : (parseRupeeStringToPaise(loanRupees) ?? 0),
        Number(arDays) || 0,
        Number(invDays) || 0,
        Number(apDays) || 0,
      ),
    [apDays, arDays, invDays, loanRupees, readiness.revenuePaise],
  );

  const dscr = useMemo(
    () => computeDscrRatio(readiness.netProfitPaise, emiResult.monthlyEmiPaise * 12),
    [emiResult.monthlyEmiPaise, readiness.netProfitPaise],
  );

  async function handleSaveApplication(e: FormEvent) {
    e.preventDefault();
    if (!activeBusinessId || !canWrite) return;
    const amt = parseRupeeStringToPaise(appAmount);
    if (!amt || amt <= 0) {
      setError('Enter a valid positive requested amount.');
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      await upsertFundingApplication(activeBusinessId, {
        id: `fapp_${Date.now().toString(36)}`,
        title: appTitle.trim(),
        provider: appProvider.trim(),
        type: appType,
        requestedAmountPaise: amt,
        stage: 'DRAFT',
        notes: appNotes.trim(),
      });
      setAppTitle('');
      setAppProvider('');
      setAppAmount('');
      setAppNotes('');
      setFeedback('Funding application saved.');
      await load();
    } catch {
      setError('Could not save funding application.');
    }
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev,
    );
  }

  if (!activeBusinessId) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader
          eyebrow="Four Pillars · Capital"
          title="Capital Readiness & Funding"
          subtitle="Deterministic readiness scoring from your real books, calculators, DPR builder, and funding tracker."
        />
        <EmptyStateCard
          icon={<Landmark className="h-5 w-5" />}
          title="Select or create a business first"
          description="Capital readiness scores and funding applications are calculated exclusively from an active company's real records."
          action={
            <Link to="/app/onboarding" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px]">
              Start Onboarding
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Four Pillars · Capital"
        title="Capital Readiness & Funding"
        subtitle="Scores derive strictly from your active business's Firestore ledger, credit records, and Paperwork Vault. External scheme rates and eligibility are indicative."
        actions={<StatusBadge label={`READINESS ${readiness.score}/100`} tone={readiness.score >= 75 ? 'olive' : readiness.score >= 45 ? 'bronze' : 'terracotta'} />}
      />

      {error && (
        <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#8C3F31] dark:text-[#F0ADA0]">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#C5D8B7]">
          {feedback}
        </div>
      )}

      <TabStrip<CapitalTab>
        ariaLabel="Capital pillar sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'readiness', label: 'Readiness' },
          { id: 'opportunities', label: `Opportunities (${opportunities.length})` },
          { id: 'eligibility', label: 'Eligibility Check' },
          { id: 'calculators', label: 'EMI / WC / DSCR' },
          { id: 'dpr', label: 'DPR Builder' },
          { id: 'applications', label: `Applications (${applications.length})` },
          { id: 'compare', label: `Compare (${compareIds.length})` },
        ]}
      />

      {tab === 'readiness' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 neo-surface-card rounded-[8px] p-6 space-y-4">
            <p className="neo-eyebrow">Calculated From Real Records</p>
            <div className="text-4xl font-mono-tabular font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
              {readiness.score} <span className="text-lg opacity-55">/ {readiness.maxScore}</span>
            </div>
            <StatusBadge label={readiness.band} tone={readiness.score >= 75 ? 'olive' : readiness.score >= 45 ? 'bronze' : 'terracotta'} />
            <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
              <div className="neo-inset-well rounded-[6px] p-3">
                <div className="opacity-70">Recorded Revenue</div>
                <div className="font-mono-tabular font-semibold mt-0.5">{formatInrFromPaise(readiness.revenuePaise)}</div>
              </div>
              <div className="neo-inset-well rounded-[6px] p-3">
                <div className="opacity-70">Net Profit</div>
                <div className="font-mono-tabular font-semibold mt-0.5">{formatInrFromPaise(readiness.netProfitPaise)}</div>
              </div>
              <div className="neo-inset-well rounded-[6px] p-3">
                <div className="opacity-70">Equity / Net Worth</div>
                <div className="font-mono-tabular font-semibold mt-0.5">{formatInrFromPaise(readiness.netWorthPaise)}</div>
              </div>
              <div className="neo-inset-well rounded-[6px] p-3">
                <div className="opacity-70">Overdue Credit</div>
                <div className="font-mono-tabular font-semibold mt-0.5">{readiness.overdueCreditCount}</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 neo-surface-card rounded-[8px] p-6 space-y-4">
            <h2 className="text-sm font-semibold">Factor Breakdown</h2>
            <BreakdownBars
              items={readiness.items.map((item) => ({
                label: `${item.label} — ${item.evidence}`,
                value: item.points,
                display: `${item.points}/${item.maxPoints}`,
                tone: item.status === 'MET' ? 'olive' : item.status === 'PARTIAL' ? 'bronze' : 'terracotta',
              }))}
            />
          </div>
        </div>
      )}

      {tab === 'opportunities' && (
        <div className="space-y-4">
          {opportunities.length === 0 ? (
            <EmptyStateCard
              icon={<Landmark className="h-5 w-5" />}
              title="No published opportunities yet"
              description="Admins publish verified schemes, bank facilities, and grants via the Admin Console. You can still track external applications in the Applications tab."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {opportunities.map((opp) => {
                const selected = compareIds.includes(opp.id);
                return (
                  <div key={opp.id} className="neo-surface-card rounded-[8px] p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold">{opp.title}</h3>
                        <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">{opp.provider}</p>
                      </div>
                      <StatusBadge label={opp.type} tone="neutral" />
                    </div>
                    <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 leading-relaxed">{opp.summary}</p>
                    <div className="flex flex-wrap gap-3 text-xs font-mono-tabular">
                      <span>{formatInrFromPaise(opp.minAmountPaise)} – {formatInrFromPaise(opp.maxAmountPaise)}</span>
                      {opp.indicativeRateText && <span className="opacity-75">{opp.indicativeRateText}</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => toggleCompare(opp.id)}
                        className="neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                      >
                        {selected ? 'Remove from Compare' : 'Add to Compare'}
                      </button>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => {
                            setAppTitle(opp.title);
                            setAppProvider(opp.provider);
                            setAppType(opp.type);
                            setTab('applications');
                          }}
                          className="neo-btn-primary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                        >
                          Track Application
                        </button>
                      )}
                      {opp.officialUrl && opp.officialUrl.startsWith('https://') && (
                        <a
                          href={opp.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline ml-auto"
                        >
                          Official Source <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'eligibility' && (
        <DataTable
          loading={loading}
          rows={opportunities}
          rowKey={(o) => o.id}
          emptyTitle="No published opportunities to evaluate"
          emptyDescription="Once opportunities are published in the directory, deterministic entity and readiness checks run here."
          columns={[
            { key: 'title', header: 'Opportunity', render: (o) => <span className="font-medium">{o.title}</span> },
            { key: 'prov', header: 'Provider', render: (o) => <span className="text-xs">{o.provider}</span> },
            {
              key: 'match',
              header: 'Deterministic Check',
              render: (o) => {
                const res = evaluateOpportunityEligibility(o, entityType, hasUdyamDoc, readiness.netProfitPaise);
                return (
                  <StatusBadge
                    label={res.eligible}
                    tone={res.eligible === 'LIKELY' ? 'olive' : res.eligible === 'CONDITIONAL' ? 'bronze' : 'terracotta'}
                  />
                );
              },
            },
            {
              key: 'reasons',
              header: 'Reasoning',
              render: (o) => {
                const res = evaluateOpportunityEligibility(o, entityType, hasUdyamDoc, readiness.netProfitPaise);
                return <span className="text-xs opacity-80">{res.reasons.join(' ')}</span>;
              },
            },
          ]}
        />
      )}

      {tab === 'calculators' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="neo-surface-card rounded-[8px] p-5 space-y-4">
            <h2 className="text-sm font-semibold">Term Loan EMI & DSCR</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-medium">Loan Principal</span>
                <RupeeInput value={loanRupees} onChange={setLoanRupees} />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium">Annual Rate (%)</span>
                <input type="number" step="0.1" value={ratePct} onChange={(e) => setRatePct(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium">Tenure (Months)</span>
                <input type="number" min="1" max="360" value={tenureMonths} onChange={(e) => setTenureMonths(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="neo-inset-well rounded-[6px] p-3">
                <div className="opacity-70">Monthly EMI</div>
                <div className="text-base font-mono-tabular font-semibold mt-0.5">{formatInrFromPaise(emiResult.monthlyEmiPaise)}</div>
              </div>
              <div className="neo-inset-well rounded-[6px] p-3">
                <div className="opacity-70">Total Interest</div>
                <div className="text-base font-mono-tabular font-semibold mt-0.5">{formatInrFromPaise(emiResult.totalInterestPaise)}</div>
              </div>
              <div className="neo-inset-well rounded-[6px] p-3">
                <div className="opacity-70">Total Repayment</div>
                <div className="text-base font-mono-tabular font-semibold mt-0.5">{formatInrFromPaise(emiResult.totalRepaymentPaise)}</div>
              </div>
              <div className="neo-inset-well rounded-[6px] p-3">
                <div className="opacity-70">Indicative DSCR (from ledger profit)</div>
                <div className="text-base font-mono-tabular font-semibold mt-0.5">{dscr !== null ? `${dscr}x` : 'N/A'}</div>
              </div>
            </div>
          </div>

          <div className="neo-surface-card rounded-[8px] p-5 space-y-4">
            <h2 className="text-sm font-semibold">Working Capital Cycle Estimator</h2>
            <p className="text-xs opacity-75">
              Uses recorded annual revenue ({formatInrFromPaise(readiness.revenuePaise)}) when available; otherwise uses the loan amount field as a planning base.
            </p>
            <div className="grid grid-cols-3 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-medium">Receivable Days</span>
                <input type="number" min="0" value={arDays} onChange={(e) => setArDays(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium">Inventory Days</span>
                <input type="number" min="0" value={invDays} onChange={(e) => setInvDays(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium">Payable Days</span>
                <input type="number" min="0" value={apDays} onChange={(e) => setApDays(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="neo-inset-well rounded-[6px] p-3">
                <div className="opacity-70">Cash Conversion Cycle</div>
                <div className="text-base font-mono-tabular font-semibold mt-0.5">{wcResult.cycleDays} days</div>
              </div>
              <div className="neo-inset-well rounded-[6px] p-3">
                <div className="opacity-70">Estimated WC Need</div>
                <div className="text-base font-mono-tabular font-semibold mt-0.5">{formatInrFromPaise(wcResult.estimatedNeedPaise)}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'dpr' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-medium">Purpose of Funding / Expansion Plan</span>
              <textarea
                rows={3}
                value={dprPurpose}
                onChange={(e) => setDprPurpose(e.target.value)}
                placeholder="Describe equipment, inventory, or working capital use."
                className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium">Target Market & Customers</span>
              <textarea
                rows={3}
                value={dprMarket}
                onChange={(e) => setDprMarket(e.target.value)}
                placeholder="Outline customer segments, geography, and channels."
                className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
              />
            </label>
          </div>
          <PrintableSheet title={`Detailed Project Report — ${activeMembership?.legalName ?? activeBusinessId}`}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div><div className="opacity-65">Entity Type</div><div className="font-semibold">{entityType.replace(/_/g, ' ')}</div></div>
              <div><div className="opacity-65">Stage</div><div className="font-semibold">{activeMembership?.lifecycleStage ?? '—'}</div></div>
              <div><div className="opacity-65">Readiness Score</div><div className="font-mono-tabular font-semibold">{readiness.score}/100</div></div>
              <div><div className="opacity-65">Vault Documents</div><div className="font-mono-tabular font-semibold">{documents.length}</div></div>
            </div>
            <div className="space-y-2 text-sm">
              <h3 className="font-semibold">Financial Snapshot (Verified Ledger Figures)</h3>
              <p className="font-mono-tabular text-xs">
                Recorded Income: {formatInrFromPaise(readiness.revenuePaise)} · Net Profit: {formatInrFromPaise(readiness.netProfitPaise)} · Equity: {formatInrFromPaise(readiness.netWorthPaise)}
              </p>
            </div>
            <div className="space-y-1 text-sm">
              <h3 className="font-semibold">Use of Funds</h3>
              <p className="text-xs leading-relaxed whitespace-pre-wrap">{dprPurpose || '[Enter funding purpose above]'}</p>
            </div>
            <div className="space-y-1 text-sm">
              <h3 className="font-semibold">Market Summary</h3>
              <p className="text-xs leading-relaxed whitespace-pre-wrap">{dprMarket || '[Enter target market summary above]'}</p>
            </div>
            <p className="text-[11px] opacity-65 pt-2 border-t border-[#3B2F2A]/12">
              Generated strictly from recorded Vepari AI business data. Review figures and projections with a Chartered Accountant prior to lender submission.
            </p>
          </PrintableSheet>
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-5">
          {canWrite && (
            <form onSubmit={(e) => void handleSaveApplication(e)} className="neo-surface-card rounded-[8px] p-5 space-y-3">
              <h2 className="text-sm font-semibold">Track Funding Application</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input required value={appTitle} onChange={(e) => setAppTitle(e.target.value)} placeholder="Facility / Scheme Title" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
                <input required value={appProvider} onChange={(e) => setAppProvider(e.target.value)} placeholder="Bank / Institution" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
                <select value={appType} onChange={(e) => setAppType(e.target.value as FundingType)} className="neo-inset-well px-3 py-2 text-sm rounded-[4px]">
                  <option value="BANK_LOAN">Bank Loan</option>
                  <option value="GOVT_SCHEME">Govt Scheme</option>
                  <option value="NBFC_CREDIT">NBFC Credit</option>
                  <option value="GRANT">Grant</option>
                  <option value="EQUITY">Equity</option>
                </select>
                <RupeeInput value={appAmount} onChange={setAppAmount} placeholder="Requested INR" />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input value={appNotes} onChange={(e) => setAppNotes(e.target.value)} placeholder="Branch contact, reference number, or next step" className="neo-inset-well flex-1 min-w-[200px] px-3 py-2 text-sm rounded-[4px]" />
                <button type="submit" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
                  Save Application
                </button>
              </div>
            </form>
          )}

          <DataTable
            loading={loading}
            rows={applications}
            rowKey={(a) => a.id}
            emptyTitle="No applications tracked"
            emptyDescription="Track bank loans, MUDRA/CGTMSE requests, grants, or investor discussions here."
            columns={[
              { key: 'title', header: 'Facility', render: (a) => <div><div className="font-medium">{a.title}</div><div className="text-xs opacity-70">{a.provider}</div></div> },
              { key: 'type', header: 'Type', render: (a) => <StatusBadge label={a.type} tone="neutral" /> },
              { key: 'amt', header: 'Requested', align: 'right', render: (a) => formatInrFromPaise(a.requestedAmountPaise) },
              {
                key: 'stage',
                header: 'Stage',
                render: (a) =>
                  canWrite ? (
                    <select
                      value={a.stage}
                      onChange={(e) => {
                        if (!activeBusinessId) return;
                        void updateFundingApplicationStage(activeBusinessId, a.id, e.target.value as ApplicationStage)
                          .then(load)
                          .catch(() => setError('Could not update application stage. Please try again.'));
                      }}
                      className="neo-inset-well px-2 py-1 text-xs rounded-[4px]"
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  ) : (
                    <StatusBadge label={a.stage} />
                  ),
              },
            ]}
          />
        </div>
      )}

      {tab === 'compare' && (
        <div className="space-y-4">
          {compareIds.length === 0 ? (
            <EmptyStateCard
              icon={<Scale className="h-5 w-5" />}
              title="Select up to 3 opportunities"
              description="Use 'Add to Compare' in the Opportunities tab to review funding options side by side."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {opportunities
                .filter((o) => compareIds.includes(o.id))
                .map((o) => (
                  <div key={o.id} className="neo-surface-card rounded-[8px] p-5 space-y-2.5">
                    <h3 className="text-base font-semibold">{o.title}</h3>
                    <StatusBadge label={o.type} tone="neutral" />
                    <div className="text-xs space-y-1.5 pt-1">
                      <div><strong>Provider:</strong> {o.provider}</div>
                      <div><strong>Ticket:</strong> {formatInrFromPaise(o.minAmountPaise)} – {formatInrFromPaise(o.maxAmountPaise)}</div>
                      <div><strong>Indicative Rate:</strong> {o.indicativeRateText || 'As per lender'}</div>
                      <div><strong>Udyam Needed:</strong> {o.requiresUdyam ? 'Yes' : 'No'}</div>
                      <div><strong>Profit Needed:</strong> {o.requiresPositiveProfit ? 'Yes' : 'No'}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleCompare(o.id)}
                      className="neo-btn-secondary w-full py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
