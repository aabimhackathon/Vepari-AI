import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Plus, Receipt, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  hasBusinessPermission,
  listBusinessCounterparties,
  upsertBusinessCounterparty,
  type BusinessCounterpartyRecord,
} from '../../services/businesses/businessService.ts';
import {
  computeInvoiceTotalsPaise,
  listInvoicesBounded,
  saveInvoiceDocument,
  transitionInvoiceStatus,
  type BusinessFinancialDocRecord,
  type FinancialDocStatus,
} from '../../services/accounting/accountingService.ts';
import {
  DataTable,
  EmptyStateCard,
  formatInrFromPaise,
  parseRupeeStringToPaise,
  PrintableSheet,
  RupeeInput,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';

type SalesTab = 'invoices' | 'create' | 'customers' | 'preview';

interface DraftLine {
  description: string;
  quantity: number;
  unitPriceText: string;
  gstRateBps: number;
}

export default function SalesPage() {
  const { activeBusinessId, activeMembership, activeRole, workspaceScopeVersion } = useAuth();
  const [tab, setTab] = useState<SalesTab>('invoices');
  const [invoices, setInvoices] = useState<(BusinessFinancialDocRecord & { id?: string })[]>([]);
  const [customers, setCustomers] = useState<BusinessCounterpartyRecord[]>([]);
  const [previewDoc, setPreviewDoc] = useState<(BusinessFinancialDocRecord & { id?: string }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Invoice form
  const [docNo, setDocNo] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [initStatus, setInitStatus] = useState<'DRAFT' | 'ISSUED'>('DRAFT');
  const [lines, setLines] = useState<DraftLine[]>([
    { description: 'Goods / Services', quantity: 1, unitPriceText: '1000.00', gstRateBps: 1800 },
  ]);

  // Customer form
  const [custName, setCustName] = useState('');
  const [custLimit, setCustLimit] = useState('50000.00');
  const [custTerms, setCustTerms] = useState(30);

  const canWrite = activeRole ? hasBusinessPermission(activeRole, 'INVOICE_WRITE') : false;

  const loadData = useCallback(async () => {
    if (!activeBusinessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [invs, custs] = await Promise.all([
        listInvoicesBounded(activeBusinessId, undefined, 50),
        listBusinessCounterparties(activeBusinessId, 'CUSTOMER', 50),
      ]);
      setInvoices(invs.items);
      setCustomers(custs.items);
    } catch {
      setError('Unable to load sales invoices or customers.');
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    setInvoices([]);
    setCustomers([]);
    setPreviewDoc(null);
    void loadData();
  }, [loadData, workspaceScopeVersion]);

  if (!activeBusinessId || !activeMembership) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader eyebrow="Sales & GST Invoices" title="No active company selected" />
        <EmptyStateCard
          icon={<Receipt className="h-5 w-5" />}
          title="Select or create a business"
          description="Invoices and customer records are strictly scoped per company."
          action={<Link to="/app/onboarding" className="neo-btn-primary px-5 py-2.5 text-sm font-semibold rounded-[4px]">Create Business</Link>}
        />
      </div>
    );
  }

  let computedTotals: ReturnType<typeof computeInvoiceTotalsPaise> | null = null;
  try {
    const validLines = lines.map((l) => ({
      description: l.description,
      quantity: Math.max(1, Math.floor(l.quantity || 1)),
      unitPricePaise: parseRupeeStringToPaise(l.unitPriceText) ?? 0,
      gstRateBps: l.gstRateBps,
    }));
    computedTotals = computeInvoiceTotalsPaise(validLines);
  } catch {
    computedTotals = null;
  }

  const handleSaveInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!computedTotals) {
      setError('Please check invoice line item quantities and prices.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const id = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const res = await saveInvoiceDocument(activeBusinessId, id, {
        docNo: docNo.trim().toUpperCase(),
        counterpartyName: customerName.trim(),
        amountPaise: computedTotals.totalPaise,
        taxPaise: computedTotals.taxPaise,
        status: initStatus,
        issueDate,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setNotice(`Invoice ${docNo.toUpperCase()} saved as ${initStatus}.`);
      setDocNo('');
      setCustomerName('');
      await loadData();
      setTab('invoices');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save invoice right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleTransition = async (invId: string, nextStatus: FinancialDocStatus) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await transitionInvoiceStatus(activeBusinessId, invId, nextStatus);
      if (!res.ok) setError(res.message);
      else {
        setNotice(`Invoice updated to ${nextStatus}.`);
        await loadData();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not update invoice status. Check role permissions and fiscal period lock.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCustomer = async (e: FormEvent) => {
    e.preventDefault();
    const limitPaise = parseRupeeStringToPaise(custLimit);
    if (limitPaise === null) {
      setError('Enter a valid credit limit amount.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = `cust_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await upsertBusinessCounterparty(activeBusinessId, id, {
        kind: 'CUSTOMER',
        name: custName.trim(),
        creditLimitPaise: limitPaise,
        outstandingPaise: 0,
        paymentTermsDays: custTerms,
        isActive: true,
      });
      setCustName('');
      setNotice('Customer saved.');
      await loadData();
    } catch {
      setError('Could not save customer (check role permissions).');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Sales & GST Invoices"
        title={activeMembership.legalName}
        subtitle="Integer-paise GST invoicing using computeInvoiceTotalsPaise. Note: client-generated serials are disclosed as CLIENT_GENERATED_NOT_GAPLESS."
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

      <div className="rounded-[4px] border border-[#3B2F2A]/15 dark:border-[#C8A96B]/20 bg-[#F2E8D6]/40 dark:bg-[#2A1B17]/50 px-4 py-2.5 text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
        <strong>GST scope note:</strong> Computes integer-paise line-item subtotals, combined GST (<span className="font-mono-tabular">taxPaise</span>), and grand totals with lifecycle locking. Invoice serials are client-generated and <strong>not gapless</strong>. CGST/SGST/IGST splits, HSN/SAC codes, and place-of-supply tax calculations are <strong>not yet implemented</strong>; consult your CA before statutory filing.
      </div>

      <TabStrip
        ariaLabel="Sales tabs"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'invoices', label: 'Invoices' },
          ...(canWrite ? [{ id: 'create' as const, label: 'New GST Invoice' }] : []),
          { id: 'customers', label: 'Customers' },
          ...(previewDoc ? [{ id: 'preview' as const, label: `Print: ${previewDoc.docNo}` }] : []),
        ]}
      />

      {tab === 'invoices' && (
        <DataTable
          loading={loading}
          rows={invoices}
          rowKey={(inv, i) => inv.id ?? inv.docNo + i}
          emptyTitle="No invoices yet"
          emptyDescription="Create your first GST invoice with exact basis-point tax calculation."
          columns={[
            { key: 'date', header: 'Issue Date', render: (inv) => <span className="font-mono-tabular text-xs">{inv.issueDate}</span> },
            { key: 'docNo', header: 'Invoice No', render: (inv) => <span className="font-mono-tabular font-medium">{inv.docNo}</span> },
            { key: 'party', header: 'Customer', render: (inv) => inv.counterpartyName },
            { key: 'tax', header: 'GST', align: 'right', render: (inv) => formatInrFromPaise(inv.taxPaise ?? 0) },
            { key: 'total', header: 'Total', align: 'right', render: (inv) => <span className="font-semibold">{formatInrFromPaise(inv.amountPaise)}</span> },
            { key: 'status', header: 'Status', render: (inv) => <StatusBadge label={inv.status} /> },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              render: (inv) => (
                <div className="flex items-center justify-end gap-2 text-xs">
                  <button type="button" onClick={() => { setPreviewDoc(inv); setTab('preview'); }} className="text-[#7D622D] dark:text-[#C8A96B] hover:underline font-semibold cursor-pointer">
                    Print
                  </button>
                  {canWrite && inv.id && inv.status === 'DRAFT' && (
                    <button type="button" disabled={busy} onClick={() => void handleTransition(inv.id!, 'ISSUED')} className="text-[#3F4D36] dark:text-[#B9CEAA] hover:underline font-semibold cursor-pointer">
                      Issue
                    </button>
                  )}
                  {canWrite && inv.id && inv.status === 'ISSUED' && (
                    <button type="button" disabled={busy} onClick={() => void handleTransition(inv.id!, 'PAID')} className="text-[#3F4D36] dark:text-[#B9CEAA] hover:underline font-semibold cursor-pointer">
                      Mark Paid
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === 'create' && canWrite && (
        <form onSubmit={handleSaveInvoice} className="spatial-glass-panel rounded-[8px] p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label htmlFor="inv-no" className="text-xs font-semibold">Invoice Serial (max 16)</label>
              <input id="inv-no" required maxLength={16} value={docNo} onChange={(e) => setDocNo(e.target.value.toUpperCase())} placeholder="INV/26-27/001" className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
            </div>
            <div className="space-y-1">
              <label htmlFor="inv-cust" className="text-xs font-semibold">Customer Name</label>
              <input id="inv-cust" required list="cust-list" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
              <datalist id="cust-list">
                {customers.map((c) => <option key={c.name} value={c.name} />)}
              </datalist>
            </div>
            <div className="space-y-1">
              <label htmlFor="inv-date" className="text-xs font-semibold">Issue Date</label>
              <input id="inv-date" type="date" required value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
            </div>
            <div className="space-y-1">
              <label htmlFor="inv-status" className="text-xs font-semibold">Initial Status</label>
              <select id="inv-status" value={initStatus} onChange={(e) => setInitStatus(e.target.value as 'DRAFT' | 'ISSUED')} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]">
                <option value="DRAFT">DRAFT (editable)</option>
                <option value="ISSUED">ISSUED (locks amounts)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            {lines.map((line, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center">
                <input
                  value={line.description}
                  onChange={(e) => setLines((p) => p.map((l, idx) => (idx === i ? { ...l, description: e.target.value } : l)))}
                  placeholder="Item description"
                  className="col-span-5 neo-inset-well px-2.5 py-2 text-xs rounded-[4px]"
                />
                <input
                  type="number"
                  min={1}
                  value={line.quantity}
                  onChange={(e) => setLines((p) => p.map((l, idx) => (idx === i ? { ...l, quantity: Number(e.target.value) } : l)))}
                  className="col-span-2 neo-inset-well px-2 py-2 text-xs font-mono-tabular rounded-[4px]"
                />
                <div className="col-span-2">
                  <RupeeInput value={line.unitPriceText} onChange={(v) => setLines((p) => p.map((l, idx) => (idx === i ? { ...l, unitPriceText: v } : l)))} />
                </div>
                <select
                  value={line.gstRateBps}
                  onChange={(e) => setLines((p) => p.map((l, idx) => (idx === i ? { ...l, gstRateBps: Number(e.target.value) } : l)))}
                  className="col-span-2 neo-inset-well px-2 py-2 text-xs font-mono-tabular rounded-[4px]"
                >
                  <option value={0}>0% GST</option>
                  <option value={500}>5% GST</option>
                  <option value={1200}>12% GST</option>
                  <option value={1800}>18% GST</option>
                  <option value={2800}>28% GST</option>
                </select>
                <div className="col-span-1 text-right">
                  {lines.length > 1 && (
                    <button type="button" onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))} className="text-[#9E4C3C] p-1 cursor-pointer">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            <button type="button" onClick={() => setLines((p) => [...p, { description: '', quantity: 1, unitPriceText: '0.00', gstRateBps: 1800 }])} className="neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] inline-flex items-center gap-1 cursor-pointer">
              <Plus className="h-3.5 w-3.5" /> Add Line Item
            </button>
          </div>

          {computedTotals && (
            <div className="neo-inset-well rounded-[6px] p-4 flex flex-wrap items-center justify-between gap-4 text-xs font-mono-tabular">
              <div>Subtotal: {formatInrFromPaise(computedTotals.subtotalPaise)}</div>
              <div>GST Tax: {formatInrFromPaise(computedTotals.taxPaise)}</div>
              <div className="text-sm font-semibold">Grand Total: {formatInrFromPaise(computedTotals.totalPaise)}</div>
              <div className="text-[10px] text-[#7D622D] dark:text-[#C8A96B]">Sequencing: CLIENT_GENERATED_NOT_GAPLESS</div>
            </div>
          )}

          <button type="submit" disabled={busy || !computedTotals} className="neo-btn-primary px-5 py-2.5 text-sm font-semibold rounded-[4px] disabled:opacity-60 cursor-pointer">
            {busy ? 'Saving…' : 'Save GST Invoice'}
          </button>
        </form>
      )}

      {tab === 'customers' && (
        <div className="space-y-5">
          {canWrite && (
            <form onSubmit={handleSaveCustomer} className="spatial-glass-panel rounded-[8px] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="cust-name" className="text-xs font-semibold">Customer Name</label>
                <input id="cust-name" required value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Kaveri Traders" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
              </div>
              <div className="space-y-1">
                <label htmlFor="cust-limit" className="text-xs font-semibold">Credit Limit (INR)</label>
                <RupeeInput id="cust-limit" value={custLimit} onChange={setCustLimit} />
              </div>
              <div className="space-y-1">
                <label htmlFor="cust-terms" className="text-xs font-semibold">Terms (Days)</label>
                <input id="cust-terms" type="number" min={0} value={custTerms} onChange={(e) => setCustTerms(Number(e.target.value))} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
              </div>
              <div className="sm:col-span-4">
                <button type="submit" disabled={busy} className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">Add Customer</button>
              </div>
            </form>
          )}
          <DataTable
            loading={loading}
            rows={customers}
            rowKey={(c, i) => c.id ?? c.name + i}
            emptyTitle="No customers yet"
            emptyDescription="Add customers to track credit limits and payment terms."
            columns={[
              { key: 'name', header: 'Customer', render: (c) => c.name },
              { key: 'limit', header: 'Credit Limit', align: 'right', render: (c) => formatInrFromPaise(c.creditLimitPaise) },
              { key: 'out', header: 'Outstanding', align: 'right', render: (c) => formatInrFromPaise(c.outstandingPaise) },
              { key: 'terms', header: 'Terms', render: (c) => `${c.paymentTermsDays ?? 0} days` },
              { key: 'active', header: 'Status', render: (c) => <StatusBadge label={c.isActive ? 'ACTIVE' : 'ARCHIVED'} /> },
            ]}
          />
        </div>
      )}

      {tab === 'preview' && previewDoc && (
        <PrintableSheet title={`Tax Invoice — ${previewDoc.docNo}`}>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="uppercase tracking-wider text-[#7D622D]">Seller</p>
              <p className="font-semibold text-sm mt-1">{activeMembership.legalName}</p>
            </div>
            <div className="text-right">
              <p className="uppercase tracking-wider text-[#7D622D]">Bill To</p>
              <p className="font-semibold text-sm mt-1">{previewDoc.counterpartyName}</p>
              <p className="font-mono-tabular mt-1">Date: {previewDoc.issueDate}</p>
            </div>
          </div>
          <div className="border-t border-[#3B2F2A]/15 pt-4 space-y-1 text-right font-mono-tabular text-sm">
            <p>Tax Included (GST): {formatInrFromPaise(previewDoc.taxPaise ?? 0)}</p>
            <p className="text-base font-semibold">Total Payable: {formatInrFromPaise(previewDoc.amountPaise)}</p>
            <p className="text-[11px] uppercase tracking-wider text-[#7D622D] pt-2">Status: {previewDoc.status}</p>
          </div>
          <p className="text-[10.5px] text-[#7D622D] border-t border-[#3B2F2A]/10 pt-3">
            Note: Generated via VEPARI AI client-side Spark architecture (CLIENT_GENERATED_NOT_GAPLESS). Verify statutory numbering with your CA.
          </p>
        </PrintableSheet>
      )}
    </div>
  );
}
