import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { FiscalPeriodStatus, VoucherStatus } from '@vepari/accounting-core';
import { VepariRoleCode } from '@vepari/auth-contracts';
import { useAuth } from '../../context/AuthContext.tsx';
import { hasBusinessPermission } from '../../services/businesses/businessService.ts';
import {
  computeBalanceSheet,
  computeCashFlowSummary,
  computeProfitAndLoss,
  computeTrialBalance,
  createLedgerAccount,
  getFiscalSetting,
  listLedgerAccounts,
  listLedgerEntriesBounded,
  listTransactionsBounded,
  postBalancedVoucherTransaction,
  reversePostedVoucher,
  seedDefaultIndianCoA,
  updateFiscalPeriodStatus,
  type AccountGroup,
  type AccountingTransactionRecord,
  type LedgerAccountRecord,
  type LedgerEntryRecord,
} from '../../services/accounting/accountingService.ts';
import {
  ConfirmDialog,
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

type AccTab = 'coa' | 'vouchers' | 'ledger' | 'statements';

interface LineDraft {
  accountCode: string;
  debitText: string;
  creditText: string;
}

export default function AccountingPage() {
  const { activeBusinessId, activeMembership, activeRole, workspaceScopeVersion } = useAuth();
  const [tab, setTab] = useState<AccTab>('statements');
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<LedgerAccountRecord[]>([]);
  const [transactions, setTransactions] = useState<(AccountingTransactionRecord & { id?: string })[]>([]);
  const [entries, setEntries] = useState<LedgerEntryRecord[]>([]);
  const [entriesHasMore, setEntriesHasMore] = useState(false);
  const [fiscalYearCode, setFiscalYearCode] = useState('FY2026-27');
  const [periodStatus, setPeriodStatus] = useState<FiscalPeriodStatus>(FiscalPeriodStatus.OPEN);
  const [ledgerFilter, setLedgerFilter] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Add account state
  const [accCode, setAccCode] = useState('');
  const [accName, setAccName] = useState('');
  const [accGroup, setAccGroup] = useState<AccountGroup>('ASSET');
  const [accOpening, setAccOpening] = useState('0.00');

  // Voucher form state
  const [vchRef, setVchRef] = useState('');
  const [vchDate, setVchDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [vchNarration, setVchNarration] = useState('');
  const [vchIdemKey, setVchIdemKey] = useState(() => `vch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const [lines, setLines] = useState<LineDraft[]>([
    { accountCode: 'CASH', debitText: '', creditText: '' },
    { accountCode: 'SALES', debitText: '', creditText: '' },
  ]);

  // Reversal modal
  const [reverseTarget, setReverseTarget] = useState<(AccountingTransactionRecord & { id?: string }) | null>(null);
  const [revRefNo, setRevRefNo] = useState('');

  const canRead = activeRole ? hasBusinessPermission(activeRole, 'LEDGER_READ') : false;
  const canWrite = activeRole ? hasBusinessPermission(activeRole, 'LEDGER_WRITE') : false;
  const canLock = activeRole === VepariRoleCode.OWNER || activeRole === VepariRoleCode.ACCOUNTANT_CA;

  const loadAll = useCallback(async () => {
    if (!activeBusinessId || !canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [fiscal, accs, txs, ents] = await Promise.all([
        getFiscalSetting(activeBusinessId),
        listLedgerAccounts(activeBusinessId),
        listTransactionsBounded(activeBusinessId, undefined, 50),
        listLedgerEntriesBounded(activeBusinessId, ledgerFilter || undefined, 200),
      ]);
      if (fiscal) {
        setFiscalYearCode(fiscal.fiscalYearCode);
        setPeriodStatus(fiscal.periodStatus);
      }
      setAccounts(accs);
      setTransactions(txs.items);
      setEntries(ents.items);
      setEntriesHasMore(ents.hasMore);
    } catch {
      setError('Unable to load accounting records for this company.');
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId, canRead, ledgerFilter]);

  useEffect(() => {
    setAccounts([]);
    setTransactions([]);
    setEntries([]);
    setEntriesHasMore(false);
    setNotice(null);
    setError(null);
    void loadAll();
  }, [loadAll, workspaceScopeVersion]);

  if (!activeBusinessId || !activeMembership) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader eyebrow="Accounting" title="No active company selected" />
        <EmptyStateCard
          icon={<BookOpen className="h-5 w-5" />}
          title="Select or create a business"
          description="Double-entry ledgers, vouchers, and financial statements are isolated per company."
          action={<Link to="/app/onboarding" className="neo-btn-primary px-5 py-2.5 text-sm font-semibold rounded-[4px]">Create Business</Link>}
        />
      </div>
    );
  }

  if (!canRead) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader eyebrow="Accounting" title="Access restricted" />
        <EmptyStateCard
          title="Ledger permission required"
          description={`Your current role (${activeRole}) does not have LEDGER_READ access to ${activeMembership.legalName}.`}
        />
      </div>
    );
  }

  const handleSeedCoa = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const count = await seedDefaultIndianCoA(activeBusinessId);
      setNotice(count > 0 ? `Added ${count} standard Indian Chart of Accounts entries.` : 'All starter accounts already exist.');
      await loadAll();
    } catch {
      setError('Could not seed starter accounts. Check fiscal period status and permissions.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAccount = async (e: FormEvent) => {
    e.preventDefault();
    const openingPaise = parseRupeeStringToPaise(accOpening);
    if (openingPaise === null) {
      setError('Enter a valid non-negative opening balance (up to 2 decimal places).');
      return;
    }
    const code = accCode.trim().toUpperCase();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createLedgerAccount(activeBusinessId, code, {
        code,
        name: accName.trim(),
        group: accGroup,
        openingBalancePaise: openingPaise,
        isActive: true,
      });
      setAccCode('');
      setAccName('');
      setAccOpening('0.00');
      setNotice(`Account ${code} created.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create ledger account.');
    } finally {
      setBusy(false);
    }
  };

  const debitSum = lines.reduce((acc, l) => acc + (parseRupeeStringToPaise(l.debitText) ?? 0), 0);
  const creditSum = lines.reduce((acc, l) => acc + (parseRupeeStringToPaise(l.creditText) ?? 0), 0);

  const handlePostVoucher = async (e: FormEvent) => {
    e.preventDefault();
    const parsedLines = [];
    for (const l of lines) {
      const d = parseRupeeStringToPaise(l.debitText);
      const c = parseRupeeStringToPaise(l.creditText);
      if (d === null || c === null) {
        setError('All voucher amounts must be valid numbers with at most 2 decimals.');
        return;
      }
      parsedLines.push({ accountCode: l.accountCode.trim().toUpperCase(), debitPaise: d, creditPaise: c });
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const res = await postBalancedVoucherTransaction({
        businessId: activeBusinessId,
        transactionId: txId,
        referenceNo: vchRef.trim().toUpperCase(),
        idempotencyKey: vchIdemKey,
        fiscalYear: fiscalYearCode,
        entryDate: vchDate,
        narration: vchNarration.trim(),
        lines: parsedLines,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setNotice(`Voucher ${vchRef.toUpperCase()} posted atomically to the immutable ledger.`);
      setVchRef('');
      setVchNarration('');
      setVchIdemKey(`vch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      setLines([
        { accountCode: accounts[0]?.code ?? 'CASH', debitText: '', creditText: '' },
        { accountCode: accounts[1]?.code ?? 'SALES', debitText: '', creditText: '' },
      ]);
      await loadAll();
    } catch {
      setError('Voucher posting failed. Verify period is OPEN and accounts exist.');
    } finally {
      setBusy(false);
    }
  };

  const handleReverseConfirm = async () => {
    if (!reverseTarget?.id) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const revTxId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const res = await reversePostedVoucher(
        activeBusinessId,
        reverseTarget.id,
        revTxId,
        revRefNo.trim().toUpperCase(),
        new Date().toISOString().slice(0, 10),
      );
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setNotice(`Voucher ${reverseTarget.referenceNo} reversed atomically with ${revRefNo.toUpperCase()}.`);
      setReverseTarget(null);
      setRevRefNo('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reverse voucher right now.');
    } finally {
      setBusy(false);
    }
  };

  const handlePeriodLock = async (next: FiscalPeriodStatus) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await updateFiscalPeriodStatus(activeBusinessId, fiscalYearCode, next);
      setPeriodStatus(next);
      setNotice(`Fiscal period ${fiscalYearCode} status updated to ${next}.`);
    } catch {
      setError('Unable to update fiscal period status (HARD_LOCKED periods cannot be reopened).');
    } finally {
      setBusy(false);
    }
  };

  const tb = computeTrialBalance(accounts, entries);
  const pnl = computeProfitAndLoss(accounts, entries);
  const bs = computeBalanceSheet(accounts, pnl.netProfitPaise);
  const cashCodes = new Set(
    accounts.filter((a) => a.group === 'ASSET' && /CASH|BANK/i.test(`${a.code} ${a.name}`)).map((a) => a.code),
  );
  const cf = computeCashFlowSummary(cashCodes, entries);

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow={`Accounting · ${fiscalYearCode}`}
        title={activeMembership.legalName}
        subtitle="Immutable double-entry ledger powered by exact integer paise math in accountingDomain.ts and atomic Firestore transactions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={periodStatus} />
            {canLock && periodStatus === FiscalPeriodStatus.OPEN && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handlePeriodLock(FiscalPeriodStatus.SOFT_LOCKED)}
                className="neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" /> Soft-Lock
              </button>
            )}
            {canLock && periodStatus === FiscalPeriodStatus.SOFT_LOCKED && activeRole === VepariRoleCode.OWNER && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handlePeriodLock(FiscalPeriodStatus.OPEN)}
                className="neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
              >
                Reopen Period
              </button>
            )}
          </div>
        }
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
      {entriesHasMore && (
        <div role="status" className="rounded-[4px] border border-[#B07E2A]/35 bg-[#B07E2A]/10 px-4 py-3 text-xs text-[#6B4A12] dark:text-[#E5C17A] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            Showing the latest 200 ledger lines. Trial Balance turnover, Profit &amp; Loss, and Cash Flow reflect this bounded window; Balance Sheet totals remain exact from authoritative account balances.
          </span>
        </div>
      )}

      <TabStrip
        ariaLabel="Accounting sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'statements', label: 'Financial Statements' },
          { id: 'vouchers', label: 'Journal Vouchers' },
          { id: 'coa', label: 'Chart of Accounts' },
          { id: 'ledger', label: 'Ledger Explorer' },
        ]}
      />

      {tab === 'statements' && (
        <div className="space-y-6">
          {accounts.length === 0 ? (
            <EmptyStateCard
              icon={<BookOpen className="h-5 w-5" />}
              title="No ledger accounts configured yet"
              description="Seed the standard Indian MSME Chart of Accounts (Cash, Bank, AR, AP, GST, Capital, Sales, Purchases, Expenses) or add custom accounts."
              action={
                canWrite ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSeedCoa()}
                    className="neo-btn-primary px-5 py-2.5 text-sm font-semibold rounded-[4px] cursor-pointer"
                  >
                    Seed Starter Chart of Accounts
                  </button>
                ) : undefined
              }
            />
          ) : (
            <PrintableSheet title={`Financial Statements — ${activeMembership.legalName} (${fiscalYearCode})`}>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-[6px] border border-[#3B2F2A]/12 space-y-1">
                  <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#7D622D]">Profit &amp; Loss</p>
                  <p className="text-xs">Income: <span className="font-mono-tabular">{formatInrFromPaise(pnl.totalIncomePaise)}</span></p>
                  <p className="text-xs">Expense: <span className="font-mono-tabular">{formatInrFromPaise(pnl.totalExpensePaise)}</span></p>
                  <p className="text-sm font-semibold pt-1 border-t border-[#3B2F2A]/10">
                    Net Profit: <span className="font-mono-tabular">{formatInrFromPaise(pnl.netProfitPaise)}</span>
                  </p>
                </div>
                <div className="p-4 rounded-[6px] border border-[#3B2F2A]/12 space-y-1">
                  <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#7D622D]">Balance Sheet</p>
                  <p className="text-xs">Assets: <span className="font-mono-tabular">{formatInrFromPaise(bs.totalAssetsPaise)}</span></p>
                  <p className="text-xs">Liabilities: <span className="font-mono-tabular">{formatInrFromPaise(bs.totalLiabilitiesPaise)}</span></p>
                  <p className="text-sm font-semibold pt-1 border-t border-[#3B2F2A]/10">
                    Equity + Profit: <span className="font-mono-tabular">{formatInrFromPaise(bs.totalEquityWithRetainedPaise)}</span>
                  </p>
                  <p className="text-[10px] font-mono-tabular text-[#5A6B4F]">
                    {bs.isBalanced ? 'Balanced' : 'Check opening balances'}
                  </p>
                </div>
                <div className="p-4 rounded-[6px] border border-[#3B2F2A]/12 space-y-1">
                  <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#7D622D]">Cash Flow</p>
                  <p className="text-xs">Inflows: <span className="font-mono-tabular">{formatInrFromPaise(cf.inflowsPaise)}</span></p>
                  <p className="text-xs">Outflows: <span className="font-mono-tabular">{formatInrFromPaise(cf.outflowsPaise)}</span></p>
                  <p className="text-sm font-semibold pt-1 border-t border-[#3B2F2A]/10">
                    Net Cash: <span className="font-mono-tabular">{formatInrFromPaise(cf.netCashFlowPaise)}</span>
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Trial Balance</h3>
                  <StatusBadge label={tb.isBalanced ? 'BALANCED' : 'OUT_OF_BALANCE'} tone={tb.isBalanced ? 'olive' : 'terracotta'} />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#3B2F2A]/15 text-[#7D622D] uppercase font-mono-tabular">
                        <th className="py-2 text-left">Code</th>
                        <th className="py-2 text-left">Account</th>
                        <th className="py-2 text-left">Group</th>
                        <th className="py-2 text-right">Debit</th>
                        <th className="py-2 text-right">Credit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#3B2F2A]/10">
                      {tb.lines.map((line) => (
                        <tr key={line.accountCode}>
                          <td className="py-2 font-mono-tabular">{line.accountCode}</td>
                          <td className="py-2">{line.accountName}</td>
                          <td className="py-2 font-mono-tabular text-[10px]">{line.group}</td>
                          <td className="py-2 text-right font-mono-tabular">{line.debitPaise ? formatInrFromPaise(line.debitPaise) : '—'}</td>
                          <td className="py-2 text-right font-mono-tabular">{line.creditPaise ? formatInrFromPaise(line.creditPaise) : '—'}</td>
                        </tr>
                      ))}
                      <tr className="font-semibold border-t-2 border-[#3B2F2A]/20">
                        <td colSpan={3} className="py-2">Totals</td>
                        <td className="py-2 text-right font-mono-tabular">{formatInrFromPaise(tb.totalDebitPaise)}</td>
                        <td className="py-2 text-right font-mono-tabular">{formatInrFromPaise(tb.totalCreditPaise)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </PrintableSheet>
          )}
        </div>
      )}

      {tab === 'coa' && (
        <div className="space-y-5">
          {canWrite && (
            <form onSubmit={handleCreateAccount} className="spatial-glass-panel rounded-[8px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Add Ledger Account</h2>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSeedCoa()}
                  className="neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
                >
                  Seed Starter Indian CoA
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div className="space-y-1">
                  <label htmlFor="acc-code" className="text-xs font-semibold">Account code (A-Z, 0-9, _)</label>
                  <input id="acc-code" required value={accCode} onChange={(e) => setAccCode(e.target.value.toUpperCase())} placeholder="BANK_HDFC" className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
                </div>
                <div className="space-y-1">
                  <label htmlFor="acc-name" className="text-xs font-semibold">Name</label>
                  <input id="acc-name" required value={accName} onChange={(e) => setAccName(e.target.value)} placeholder="HDFC Current A/c" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
                </div>
                <div className="space-y-1">
                  <label htmlFor="acc-group" className="text-xs font-semibold">Group</label>
                  <select id="acc-group" value={accGroup} onChange={(e) => setAccGroup(e.target.value as AccountGroup)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]">
                    {(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'] as const).map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="acc-opening" className="text-xs font-semibold">Opening balance (INR)</label>
                  <RupeeInput id="acc-opening" value={accOpening} onChange={setAccOpening} />
                </div>
              </div>
              <button type="submit" disabled={busy || periodStatus !== FiscalPeriodStatus.OPEN} className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer">
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Create Account
              </button>
            </form>
          )}
          <DataTable
            loading={loading}
            rows={accounts}
            rowKey={(a) => a.code}
            emptyTitle="No accounts yet"
            emptyDescription="Seed the starter Indian CoA or add your first ledger account above."
            columns={[
              { key: 'code', header: 'Code', render: (a) => <span className="font-mono-tabular font-medium">{a.code}</span> },
              { key: 'name', header: 'Account Name', render: (a) => a.name },
              { key: 'group', header: 'Group', render: (a) => <StatusBadge label={a.group} tone="neutral" /> },
              { key: 'opening', header: 'Opening', align: 'right', render: (a) => formatInrFromPaise(a.openingBalancePaise) },
              { key: 'current', header: 'Current', align: 'right', render: (a) => <span className="font-semibold">{formatInrFromPaise(a.currentBalancePaise)}</span> },
            ]}
          />
        </div>
      )}

      {tab === 'vouchers' && (
        <div className="space-y-6">
          {canWrite && (
            <form onSubmit={handlePostVoucher} className="spatial-glass-panel rounded-[8px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Post Balanced Double-Entry Voucher</h2>
                <StatusBadge label={debitSum === creditSum && debitSum > 0 ? 'BALANCED' : 'UNBALANCED'} tone={debitSum === creditSum && debitSum > 0 ? 'olive' : 'terracotta'} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label htmlFor="vch-ref" className="text-xs font-semibold">Ref Serial (CGST Rule 46B, max 16)</label>
                  <input id="vch-ref" required maxLength={16} value={vchRef} onChange={(e) => setVchRef(e.target.value.toUpperCase())} placeholder="VEP/26-27/0001" className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
                </div>
                <div className="space-y-1">
                  <label htmlFor="vch-date" className="text-xs font-semibold">Entry Date</label>
                  <input id="vch-date" type="date" required value={vchDate} onChange={(e) => setVchDate(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
                </div>
                <div className="space-y-1">
                  <label htmlFor="vch-narration" className="text-xs font-semibold">Narration</label>
                  <input id="vch-narration" required minLength={3} maxLength={300} value={vchNarration} onChange={(e) => setVchNarration(e.target.value)} placeholder="Cash sale against invoice" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
                </div>
              </div>

              <div className="space-y-2">
                {lines.map((line, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-5">
                      <select
                        value={line.accountCode}
                        onChange={(e) => setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, accountCode: e.target.value } : l)))}
                        aria-label={`Line ${i + 1} account`}
                        className="neo-inset-well w-full px-2.5 py-2 text-xs font-mono-tabular rounded-[4px]"
                      >
                        {accounts.length === 0 ? (
                          <option value={line.accountCode}>{line.accountCode}</option>
                        ) : (
                          accounts.map((a) => (
                            <option key={a.code} value={a.code}>{a.code} — {a.name}</option>
                          ))
                        )}
                      </select>
                    </div>
                    <div className="col-span-3">
                      <RupeeInput
                        value={line.debitText}
                        onChange={(val) => setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, debitText: val, creditText: val ? '' : l.creditText } : l)))}
                        placeholder="Debit"
                      />
                    </div>
                    <div className="col-span-3">
                      <RupeeInput
                        value={line.creditText}
                        onChange={(val) => setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, creditText: val, debitText: val ? '' : l.debitText } : l)))}
                        placeholder="Credit"
                      />
                    </div>
                    <div className="col-span-1 text-right">
                      {lines.length > 2 && (
                        <button type="button" aria-label="Remove line" onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))} className="p-1.5 text-[#9E4C3C] cursor-pointer">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setLines((prev) => [...prev, { accountCode: accounts[0]?.code ?? 'CASH', debitText: '', creditText: '' }])}
                    className="neo-btn-secondary px-3 py-1.5 text-xs font-semibold rounded-[4px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Line
                  </button>
                  <span className="text-xs font-mono-tabular">
                    Dr: {formatInrFromPaise(debitSum)} · Cr: {formatInrFromPaise(creditSum)}
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={busy || periodStatus !== FiscalPeriodStatus.OPEN || debitSum <= 0 || debitSum !== creditSum}
                  className="neo-btn-primary px-5 py-2 text-xs font-semibold rounded-[4px] disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Posting…' : 'Post Balanced Voucher'}
                </button>
              </div>
            </form>
          )}

          <DataTable
            loading={loading}
            rows={transactions}
            rowKey={(t, i) => t.id ?? t.referenceNo + i}
            emptyTitle="No posted vouchers yet"
            emptyDescription="Post your first balanced journal voucher above to populate financial statements."
            columns={[
              { key: 'date', header: 'Date', render: (t) => <span className="font-mono-tabular text-xs">{t.entryDate}</span> },
              { key: 'ref', header: 'Ref Serial', render: (t) => <span className="font-mono-tabular font-medium">{t.referenceNo}</span> },
              { key: 'narration', header: 'Narration', render: (t) => <span className="text-xs">{t.narration}</span> },
              { key: 'amount', header: 'Amount', align: 'right', render: (t) => formatInrFromPaise(t.totalDebitPaise) },
              { key: 'status', header: 'Status', render: (t) => <StatusBadge label={t.status} /> },
              {
                key: 'action',
                header: 'Action',
                align: 'right',
                render: (t) =>
                  canWrite && t.status === VoucherStatus.POSTED && t.id && periodStatus === FiscalPeriodStatus.OPEN ? (
                    <button
                      type="button"
                      onClick={() => {
                        setReverseTarget(t);
                        setRevRefNo(`REV/${t.referenceNo}`.slice(0, 16));
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#9E4C3C] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reverse
                    </button>
                  ) : (
                    <span className="text-xs opacity-40">—</span>
                  ),
              },
            ]}
          />
        </div>
      )}

      {tab === 'ledger' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="ledger-filter" className="text-xs font-semibold">Filter by account:</label>
            <select
              id="ledger-filter"
              value={ledgerFilter}
              onChange={(e) => setLedgerFilter(e.target.value)}
              className="neo-inset-well px-3 py-1.5 text-xs font-mono-tabular rounded-[4px]"
            >
              <option value="">All accounts</option>
              {accounts.map((a) => (
                <option key={a.code} value={a.code}>{a.code} — {a.name}</option>
              ))}
            </select>
          </div>
          <DataTable
            loading={loading}
            rows={entries}
            rowKey={(e, i) => `${e.transactionId}_${e.accountCode}_${i}`}
            emptyTitle="No ledger lines found"
            emptyDescription="Ledger lines are created immutably whenever a balanced voucher is posted."
            columns={[
              { key: 'date', header: 'Date', render: (e) => <span className="font-mono-tabular text-xs">{e.entryDate}</span> },
              { key: 'account', header: 'Account', render: (e) => <span className="font-mono-tabular">{e.accountCode}</span> },
              { key: 'tx', header: 'Transaction ID', render: (e) => <span className="font-mono-tabular text-[11px] opacity-80">{e.transactionId}</span> },
              { key: 'debit', header: 'Debit', align: 'right', render: (e) => (e.debitPaise > 0 ? formatInrFromPaise(e.debitPaise) : '—') },
              { key: 'credit', header: 'Credit', align: 'right', render: (e) => (e.creditPaise > 0 ? formatInrFromPaise(e.creditPaise) : '—') },
            ]}
          />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(reverseTarget)}
        title={`Reverse voucher ${reverseTarget?.referenceNo ?? ''}?`}
        description="Creates an atomic offsetting posted entry and marks the original voucher REVERSED. Posted entries are never deleted."
        confirmLabel="Reverse Atomically"
        destructive
        busy={busy}
        onConfirm={() => void handleReverseConfirm()}
        onClose={() => setReverseTarget(null)}
      >
        <div className="space-y-1">
          <label htmlFor="rev-serial" className="text-xs font-semibold">Reversal Reference Serial (max 16 chars)</label>
          <input id="rev-serial" maxLength={16} value={revRefNo} onChange={(e) => setRevRefNo(e.target.value.toUpperCase())} className="neo-inset-well w-full px-3 py-2 text-sm font-mono-tabular rounded-[4px]" />
        </div>
      </ConfirmDialog>
    </div>
  );
}
