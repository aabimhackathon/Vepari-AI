import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Wallet } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  hasBusinessPermission,
  listBusinessCounterparties,
  upsertBusinessCounterparty,
  type BusinessCounterpartyRecord,
} from '../../services/businesses/businessService.ts';
import type { BusinessFinancialDocRecord, FinancialDocStatus } from '../../services/accounting/accountingDomain.ts';
import {
  listExpensesBounded,
  saveExpenseDocument,
  transitionExpenseStatus,
} from '../../services/accounting/expenseService.ts';
import {
  DataTable,
  EmptyStateCard,
  formatInrFromPaise,
  parseRupeeStringToPaise,
  RupeeInput,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';

export default function ExpensesPage() {
  const { activeBusinessId, activeMembership, activeRole, workspaceScopeVersion } = useAuth();
  const [tab, setTab] = useState<'expenses' | 'suppliers'>('expenses');
  const [expenses, setExpenses] = useState<(BusinessFinancialDocRecord & { id?: string })[]>([]);
  const [suppliers, setSuppliers] = useState<BusinessCounterpartyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [docNo, setDocNo] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [taxText, setTaxText] = useState('0.00');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [supName, setSupName] = useState('');
  const [supLimit, setSupLimit] = useState('25000.00');
  const [supTerms, setSupTerms] = useState(30);

  const canWrite = activeRole ? hasBusinessPermission(activeRole, 'EXPENSE_WRITE') : false;

  const loadData = useCallback(async () => {
    if (!activeBusinessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [exps, sups] = await Promise.all([
        listExpensesBounded(activeBusinessId, undefined, 50),
        listBusinessCounterparties(activeBusinessId, 'SUPPLIER', 50),
      ]);
      setExpenses(exps.items);
      setSuppliers(sups.items);
    } catch {
      setError('Unable to load expenses or suppliers.');
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    setExpenses([]);
    setSuppliers([]);
    void loadData();
  }, [loadData, workspaceScopeVersion]);

  if (!activeBusinessId || !activeMembership) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader eyebrow="Expenses & Suppliers" title="No active company selected" />
        <EmptyStateCard
          icon={<Wallet className="h-5 w-5" />}
          title="Select or create a business"
          description="Expense bills and supplier records remain isolated per company."
          action={<Link to="/app/onboarding" className="neo-btn-primary px-5 py-2.5 text-sm font-semibold rounded-[4px]">Create Business</Link>}
        />
      </div>
    );
  }

  const handleSaveExpense = async (e: FormEvent) => {
    e.preventDefault();
    const amtPaise = parseRupeeStringToPaise(amountText);
    const taxPaise = parseRupeeStringToPaise(taxText);
    if (amtPaise === null || taxPaise === null) {
      setError('Enter valid expense and tax amounts.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const id = `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const res = await saveExpenseDocument(activeBusinessId, id, {
        docNo: docNo.trim().toUpperCase(),
        counterpartyName: supplierName.trim(),
        amountPaise: amtPaise,
        taxPaise,
        status: 'DRAFT',
        issueDate,
      });
      if (!res.ok) setError(res.message);
      else {
        setDocNo('');
        setSupplierName('');
        setAmountText('');
        setNotice('Expense recorded as DRAFT.');
        await loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save expense record.');
    } finally {
      setBusy(false);
    }
  };

  const handleTransition = async (id: string, status: FinancialDocStatus) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await transitionExpenseStatus(activeBusinessId, id, status);
      if (!res.ok) setError(res.message);
      else {
        setNotice(`Expense updated to ${status}.`);
        await loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update expense status.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSupplier = async (e: FormEvent) => {
    e.preventDefault();
    const limitPaise = parseRupeeStringToPaise(supLimit);
    if (limitPaise === null) return;
    setBusy(true);
    setError(null);
    try {
      await upsertBusinessCounterparty(
        activeBusinessId,
        `sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        {
          kind: 'SUPPLIER',
          name: supName.trim(),
          creditLimitPaise: limitPaise,
          outstandingPaise: 0,
          paymentTermsDays: supTerms,
          isActive: true,
        },
      );
      setSupName('');
      setNotice('Supplier added.');
      await loadData();
    } catch {
      setError('Unable to add supplier (check role permissions).');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Expenses & Suppliers"
        title={activeMembership.legalName}
        subtitle="Track vendor bills with DRAFT → ISSUED → PAID status locking and exact integer-paise amounts."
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

      <TabStrip
        ariaLabel="Expenses tabs"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'expenses', label: 'Expense Bills' },
          { id: 'suppliers', label: 'Suppliers' },
        ]}
      />

      {tab === 'expenses' && (
        <div className="space-y-5">
          {canWrite && (
            <form onSubmit={handleSaveExpense} className="spatial-glass-panel rounded-[8px] p-5 space-y-4">
              <h2 className="text-base font-semibold">Record Vendor Expense</h2>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                <div className="space-y-1">
                  <label htmlFor="exp-no" className="text-xs font-semibold">Bill Serial (max 16)</label>
                  <input id="exp-no" required maxLength={16} value={docNo} onChange={(e) => setDocNo(e.target.value.toUpperCase())} placeholder="EXP/26-27/001" className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
                </div>
                <div className="space-y-1">
                  <label htmlFor="exp-sup" className="text-xs font-semibold">Supplier</label>
                  <input id="exp-sup" required list="sup-list" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} placeholder="Vendor name" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
                  <datalist id="sup-list">
                    {suppliers.map((s) => <option key={s.name} value={s.name} />)}
                  </datalist>
                </div>
                <div className="space-y-1">
                  <label htmlFor="exp-amt" className="text-xs font-semibold">Total Amount (INR)</label>
                  <RupeeInput id="exp-amt" value={amountText} onChange={setAmountText} />
                </div>
                <div className="space-y-1">
                  <label htmlFor="exp-tax" className="text-xs font-semibold">Tax Portion (INR)</label>
                  <RupeeInput id="exp-tax" value={taxText} onChange={setTaxText} />
                </div>
                <div className="space-y-1">
                  <label htmlFor="exp-date" className="text-xs font-semibold">Bill Date</label>
                  <input id="exp-date" type="date" required value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
                </div>
              </div>
              <button type="submit" disabled={busy} className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
                {busy ? 'Saving…' : 'Record Expense'}
              </button>
            </form>
          )}
          <DataTable
            loading={loading}
            rows={expenses}
            rowKey={(x, i) => x.id ?? x.docNo + i}
            emptyTitle="No expense bills recorded"
            emptyDescription="Track vendor bills and operating expenses here."
            columns={[
              { key: 'date', header: 'Date', render: (x) => <span className="font-mono-tabular text-xs">{x.issueDate}</span> },
              { key: 'docNo', header: 'Bill No', render: (x) => <span className="font-mono-tabular font-medium">{x.docNo}</span> },
              { key: 'party', header: 'Supplier', render: (x) => x.counterpartyName },
              { key: 'tax', header: 'Tax', align: 'right', render: (x) => formatInrFromPaise(x.taxPaise ?? 0) },
              { key: 'amt', header: 'Total', align: 'right', render: (x) => <span className="font-semibold">{formatInrFromPaise(x.amountPaise)}</span> },
              { key: 'status', header: 'Status', render: (x) => <StatusBadge label={x.status} /> },
              {
                key: 'actions',
                header: 'Actions',
                align: 'right',
                render: (x) =>
                  canWrite && x.id ? (
                    <div className="flex justify-end gap-2 text-xs">
                      {x.status === 'DRAFT' && (
                        <button type="button" onClick={() => void handleTransition(x.id!, 'ISSUED')} className="text-[#7D622D] dark:text-[#C8A96B] font-semibold hover:underline cursor-pointer">Approve</button>
                      )}
                      {x.status === 'ISSUED' && (
                        <button type="button" onClick={() => void handleTransition(x.id!, 'PAID')} className="text-[#3F4D36] dark:text-[#B9CEAA] font-semibold hover:underline cursor-pointer">Mark Paid</button>
                      )}
                    </div>
                  ) : (
                    <span className="opacity-40">—</span>
                  ),
              },
            ]}
          />
        </div>
      )}

      {tab === 'suppliers' && (
        <div className="space-y-5">
          {canWrite && (
            <form onSubmit={handleSaveSupplier} className="spatial-glass-panel rounded-[8px] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="sup-name" className="text-xs font-semibold">Supplier Name</label>
                <input id="sup-name" required value={supName} onChange={(e) => setSupName(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
              </div>
              <div className="space-y-1">
                <label htmlFor="sup-limit" className="text-xs font-semibold">Credit Limit (INR)</label>
                <RupeeInput id="sup-limit" value={supLimit} onChange={setSupLimit} />
              </div>
              <div className="space-y-1">
                <label htmlFor="sup-terms" className="text-xs font-semibold">Terms (Days)</label>
                <input id="sup-terms" type="number" min={0} value={supTerms} onChange={(e) => setSupTerms(Number(e.target.value))} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
              </div>
              <div className="sm:col-span-4">
                <button type="submit" disabled={busy} className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">Add Supplier</button>
              </div>
            </form>
          )}
          <DataTable
            loading={loading}
            rows={suppliers}
            rowKey={(s, i) => s.id ?? s.name + i}
            emptyTitle="No suppliers yet"
            emptyDescription="Add suppliers to track payable terms."
            columns={[
              { key: 'name', header: 'Supplier', render: (s) => s.name },
              { key: 'limit', header: 'Credit Limit', align: 'right', render: (s) => formatInrFromPaise(s.creditLimitPaise) },
              { key: 'out', header: 'Outstanding', align: 'right', render: (s) => formatInrFromPaise(s.outstandingPaise) },
              { key: 'terms', header: 'Terms', render: (s) => `${s.paymentTermsDays ?? 0} days` },
            ]}
          />
        </div>
      )}
    </div>
  );
}
