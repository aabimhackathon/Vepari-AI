import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, CreditCard } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { hasBusinessPermission } from '../../services/businesses/businessService.ts';
import {
  computeAgeingBuckets,
  evaluateCreditExposure,
  listCreditRecordsBounded,
  upsertCreditRecord,
  type CreditRecordItem,
} from '../../services/accounting/accountingService.ts';
import {
  BreakdownBars,
  DataTable,
  EmptyStateCard,
  formatInrFromPaise,
  parseRupeeStringToPaise,
  RupeeInput,
  StatusBadge,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';

export default function CreditPage() {
  const { activeBusinessId, activeMembership, activeRole, workspaceScopeVersion } = useAuth();
  const [records, setRecords] = useState<(CreditRecordItem & { id?: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [limitText, setLimitText] = useState('500000.00');

  const [direction, setDirection] = useState<'RECEIVABLE' | 'PAYABLE'>('RECEIVABLE');
  const [counterparty, setCounterparty] = useState('');
  const [principalText, setPrincipalText] = useState('');
  const [outstandingText, setOutstandingText] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));

  const canWrite = activeRole ? hasBusinessPermission(activeRole, 'CREDIT_WRITE') : false;
  const today = new Date().toISOString().slice(0, 10);

  const loadData = useCallback(async () => {
    if (!activeBusinessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await listCreditRecordsBounded(activeBusinessId, undefined, 100);
      setRecords(res.items as (CreditRecordItem & { id?: string })[]);
    } catch {
      setError('Unable to load credit records.');
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    setRecords([]);
    void loadData();
  }, [loadData, workspaceScopeVersion]);

  if (!activeBusinessId || !activeMembership) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader eyebrow="Credit Intelligence" title="No active company selected" />
        <EmptyStateCard
          icon={<CreditCard className="h-5 w-5" />}
          title="Select or create a business"
          description="Receivable/payable ageing and exposure alerts are isolated per company."
          action={<Link to="/app/onboarding" className="neo-btn-primary px-5 py-2.5 text-sm font-semibold rounded-[4px]">Create Business</Link>}
        />
      </div>
    );
  }

  const limitPaise = parseRupeeStringToPaise(limitText) ?? 0;
  const exposure = evaluateCreditExposure(records, limitPaise, today);
  const recBuckets = computeAgeingBuckets(records, 'RECEIVABLE', today);
  const payBuckets = computeAgeingBuckets(records, 'PAYABLE', today);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const p = parseRupeeStringToPaise(principalText);
    const o = parseRupeeStringToPaise(outstandingText);
    if (p === null || o === null) {
      setError('Enter valid principal and outstanding amounts.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = `crd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await upsertCreditRecord(activeBusinessId, id, {
        direction,
        counterpartyName: counterparty.trim(),
        principalPaise: p,
        outstandingPaise: o,
        dueDate,
        status: o === 0 ? 'SETTLED' : dueDate < today ? 'OVERDUE' : 'OPEN',
      });
      setCounterparty('');
      setPrincipalText('');
      setOutstandingText('');
      setNotice('Credit record saved.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save credit record.');
    } finally {
      setBusy(false);
    }
  };

  const handleSettle = async (rec: CreditRecordItem & { id?: string }) => {
    if (!rec.id) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await upsertCreditRecord(activeBusinessId, rec.id, {
        direction: rec.direction,
        counterpartyName: rec.counterpartyName,
        principalPaise: rec.principalPaise,
        outstandingPaise: 0,
        dueDate: rec.dueDate,
        status: 'SETTLED',
      });
      setNotice('Credit record settled and locked.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to settle credit record.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Credit Intelligence"
        title={activeMembership.legalName}
        subtitle="Receivable/payable exposure, ageing buckets, overdue counts, and credit-limit breach alerts via evaluateCreditExposure."
      />

      {error && (
        <div role="alert" className="rounded-[4px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#9E4C3C] dark:text-[#E28A79] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-[4px] border border-[#5A6B4F]/35 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#B9CEAA] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="spatial-glass-panel rounded-[8px] p-4">
          <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">Total Receivables</p>
          <p className="text-xl font-semibold font-mono-tabular mt-1">{formatInrFromPaise(exposure.totalReceivablePaise)}</p>
        </div>
        <div className="spatial-glass-panel rounded-[8px] p-4">
          <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">Total Payables</p>
          <p className="text-xl font-semibold font-mono-tabular mt-1">{formatInrFromPaise(exposure.totalPayablePaise)}</p>
        </div>
        <div className="spatial-glass-panel rounded-[8px] p-4">
          <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#9E4C3C] dark:text-[#E28A79]">Overdue ({exposure.overdueCount})</p>
          <p className="text-xl font-semibold font-mono-tabular mt-1">{formatInrFromPaise(exposure.overdueReceivablePaise)}</p>
        </div>
        <div className="spatial-glass-panel rounded-[8px] p-4 space-y-1">
          <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">Credit Limit Check</p>
          <RupeeInput value={limitText} onChange={setLimitText} className="py-1 text-xs" />
          <StatusBadge label={exposure.creditLimitBreached ? 'BREACHED' : 'WITHIN_LIMIT'} tone={exposure.creditLimitBreached ? 'terracotta' : 'olive'} />
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="spatial-glass-panel rounded-[8px] p-5 space-y-3">
          <h2 className="text-sm font-semibold">Receivable Ageing Buckets</h2>
          <BreakdownBars
            items={[
              { label: 'Not Yet Due', value: recBuckets.currentPaise, display: formatInrFromPaise(recBuckets.currentPaise), tone: 'olive' },
              { label: '1–30 Days Overdue', value: recBuckets.days1To30Paise, display: formatInrFromPaise(recBuckets.days1To30Paise), tone: 'bronze' },
              { label: '31–60 Days Overdue', value: recBuckets.days31To60Paise, display: formatInrFromPaise(recBuckets.days31To60Paise), tone: 'bronze' },
              { label: '61–90 Days Overdue', value: recBuckets.days61To90Paise, display: formatInrFromPaise(recBuckets.days61To90Paise), tone: 'terracotta' },
              { label: '90+ Days Overdue', value: recBuckets.days90PlusPaise, display: formatInrFromPaise(recBuckets.days90PlusPaise), tone: 'terracotta' },
            ]}
          />
        </div>
        <div className="spatial-glass-panel rounded-[8px] p-5 space-y-3">
          <h2 className="text-sm font-semibold">Payable Ageing Buckets</h2>
          <BreakdownBars
            items={[
              { label: 'Not Yet Due', value: payBuckets.currentPaise, display: formatInrFromPaise(payBuckets.currentPaise), tone: 'olive' },
              { label: '1–30 Days Overdue', value: payBuckets.days1To30Paise, display: formatInrFromPaise(payBuckets.days1To30Paise), tone: 'bronze' },
              { label: '31–60 Days Overdue', value: payBuckets.days31To60Paise, display: formatInrFromPaise(payBuckets.days31To60Paise), tone: 'bronze' },
              { label: '61–90 Days Overdue', value: payBuckets.days61To90Paise, display: formatInrFromPaise(payBuckets.days61To90Paise), tone: 'terracotta' },
              { label: '90+ Days Overdue', value: payBuckets.days90PlusPaise, display: formatInrFromPaise(payBuckets.days90PlusPaise), tone: 'terracotta' },
            ]}
          />
        </div>
      </section>

      {canWrite && (
        <form onSubmit={handleSave} className="spatial-glass-panel rounded-[8px] p-5 space-y-4">
          <h2 className="text-base font-semibold">Record Credit Entry</h2>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
            <div className="space-y-1">
              <label htmlFor="crd-dir" className="text-xs font-semibold">Direction</label>
              <select id="crd-dir" value={direction} onChange={(e) => setDirection(e.target.value as 'RECEIVABLE' | 'PAYABLE')} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]">
                <option value="RECEIVABLE">RECEIVABLE</option>
                <option value="PAYABLE">PAYABLE</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="crd-party" className="text-xs font-semibold">Counterparty</label>
              <input id="crd-party" required value={counterparty} onChange={(e) => setCounterparty(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </div>
            <div className="space-y-1">
              <label htmlFor="crd-principal" className="text-xs font-semibold">Principal (INR)</label>
              <RupeeInput id="crd-principal" value={principalText} onChange={setPrincipalText} />
            </div>
            <div className="space-y-1">
              <label htmlFor="crd-out" className="text-xs font-semibold">Outstanding (INR)</label>
              <RupeeInput id="crd-out" value={outstandingText} onChange={setOutstandingText} />
            </div>
            <div className="space-y-1">
              <label htmlFor="crd-due" className="text-xs font-semibold">Due Date</label>
              <input id="crd-due" type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
            </div>
          </div>
          <button type="submit" disabled={busy} className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
            Save Credit Record
          </button>
        </form>
      )}

      <DataTable
        loading={loading}
        rows={records}
        rowKey={(r, i) => r.id ?? r.counterpartyName + i}
        emptyTitle="No credit records yet"
        emptyDescription="Add receivables or payables to track ageing and exposure."
        columns={[
          { key: 'dir', header: 'Type', render: (r) => <StatusBadge label={r.direction} tone="neutral" /> },
          { key: 'party', header: 'Counterparty', render: (r) => r.counterpartyName },
          { key: 'principal', header: 'Principal', align: 'right', render: (r) => formatInrFromPaise(r.principalPaise) },
          { key: 'outstanding', header: 'Outstanding', align: 'right', render: (r) => <span className="font-semibold">{formatInrFromPaise(r.outstandingPaise)}</span> },
          { key: 'due', header: 'Due Date', render: (r) => <span className="font-mono-tabular text-xs">{r.dueDate}</span> },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge label={r.status} /> },
          {
            key: 'action',
            header: 'Action',
            align: 'right',
            render: (r) =>
              canWrite && r.status !== 'SETTLED' && r.id ? (
                <button type="button" disabled={busy} onClick={() => void handleSettle(r)} className="text-xs font-semibold text-[#3F4D36] dark:text-[#B9CEAA] hover:underline cursor-pointer">
                  Settle
                </button>
              ) : (
                <span className="opacity-40">—</span>
              ),
          },
        ]}
      />
    </div>
  );
}
