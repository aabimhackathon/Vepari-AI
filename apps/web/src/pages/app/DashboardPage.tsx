import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CreditCard,
  FileText,
  GraduationCap,
  Handshake,
  Landmark,
  Loader2,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  hasBusinessPermission,
} from '../../services/businesses/businessService.ts';
import { listVaultDocuments } from '../../services/paperwork/paperworkService.ts';
import {
  computeCashFlowSummary,
  computeProfitAndLoss,
  evaluateCreditExposure,
  getFiscalSetting,
  listCreditRecordsBounded,
  listLedgerAccounts,
  listLedgerEntriesBounded,
  listTransactionsBounded,
} from '../../services/accounting/accountingService.ts';
import {
  EmptyStateCard,
  formatInrFromPaise,
  StatusBadge,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';

interface CommandSnapshot {
  readonly fiscalYearCode: string | null;
  readonly periodStatus: string | null;
  readonly accountCount: number;
  readonly voucherCount: number;
  readonly docCount: number;
  readonly netProfitPaise: number | null;
  readonly netCashFlowPaise: number | null;
  readonly receivablePaise: number | null;
  readonly overdueCount: number;
}

export default function DashboardPage() {
  const {
    user,
    profile,
    activeBusinessId,
    activeMembership,
    activeRole,
    workspaceScopeVersion,
    membershipsLoading,
  } = useAuth();

  const [snapshot, setSnapshot] = useState<CommandSnapshot | null>(null);
  const [loading, setLoading] = useState(false);

  const canReadLedger = activeRole ? hasBusinessPermission(activeRole, 'LEDGER_READ') : false;

  useEffect(() => {
    let active = true;
    setSnapshot(null);
    if (!activeBusinessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const today = new Date().toISOString().slice(0, 10);

    void Promise.all([
      getFiscalSetting(activeBusinessId).catch(() => null),
      listVaultDocuments(activeBusinessId, 50, activeRole ?? undefined).catch(() => []),
      canReadLedger ? listLedgerAccounts(activeBusinessId).catch(() => []) : Promise.resolve([]),
      canReadLedger ? listTransactionsBounded(activeBusinessId, undefined, 50).catch(() => ({ items: [], hasMore: false })) : Promise.resolve({ items: [], hasMore: false }),
      canReadLedger ? listLedgerEntriesBounded(activeBusinessId, undefined, 200).catch(() => ({ items: [], hasMore: false })) : Promise.resolve({ items: [], hasMore: false }),
      canReadLedger ? listCreditRecordsBounded(activeBusinessId, undefined, 100).catch(() => ({ items: [], hasMore: false })) : Promise.resolve({ items: [], hasMore: false }),
    ])
      .then(([fiscal, docs, accounts, txs, entries, credits]) => {
        if (!active) return;
        let netProfitPaise: number | null = null;
        let netCashFlowPaise: number | null = null;
        let receivablePaise: number | null = null;
        let overdueCount = 0;

        if (canReadLedger && accounts.length > 0 && entries.items.length > 0) {
          const pnl = computeProfitAndLoss(accounts, entries.items);
          netProfitPaise = pnl.netProfitPaise;
          const cashCodes = new Set(
            accounts
              .filter((a) => a.group === 'ASSET' && /CASH|BANK/i.test(`${a.code} ${a.name}`))
              .map((a) => a.code),
          );
          if (cashCodes.size > 0) {
            netCashFlowPaise = computeCashFlowSummary(cashCodes, entries.items).netCashFlowPaise;
          }
        }
        if (canReadLedger && credits.items.length > 0) {
          const exp = evaluateCreditExposure(credits.items, 0, today);
          receivablePaise = exp.totalReceivablePaise;
          overdueCount = exp.overdueCount;
        }

        setSnapshot({
          fiscalYearCode: fiscal?.fiscalYearCode ?? null,
          periodStatus: fiscal?.periodStatus ?? null,
          accountCount: accounts.length,
          voucherCount: txs.items.length,
          docCount: docs.length,
          netProfitPaise,
          netCashFlowPaise,
          receivablePaise,
          overdueCount,
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeBusinessId, activeRole, canReadLedger, workspaceScopeVersion]);

  const displayName =
    profile?.displayName ?? user?.displayName ?? user?.email?.split('@')[0] ?? 'Founder';

  if (membershipsLoading) {
    return (
      <div className="neo-inset-well rounded-[8px] p-10 flex items-center justify-center gap-2 text-sm text-[#7D622D] dark:text-[#C8A96B]">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your workspaces…
      </div>
    );
  }

  if (!activeBusinessId || !activeMembership) {
    return (
      <div className="space-y-6">
        <section className="spatial-monolith rounded-[10px] p-6 sm:p-10 text-[#F2E8D6] space-y-4">
          <p className="text-[11px] font-mono-tabular tracking-[0.16em] uppercase text-[#C8A96B]">
            VEPARI AI · Command Centre
          </p>
          <h1 className="text-2xl sm:text-4xl font-semibold text-[#FAF7F2]">
            Welcome, {displayName}
          </h1>
          <p className="text-sm leading-relaxed text-[#F2E8D6]/82 max-w-2xl">
            No active business is connected yet. Create your first venture (new idea or existing company) or join an existing team with an invitation code. Zero sample numbers are shown.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/app/onboarding" className="neo-btn-gold px-5 py-2.5 text-sm font-semibold rounded-[4px] inline-flex items-center gap-2">
              Create First Business <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/app/join" className="inline-flex items-center gap-2 rounded-[4px] border border-[#C8A96B]/40 px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] hover:bg-[#C8A96B]/15">
              <Users className="h-4 w-4" /> Join with Invite Code
            </Link>
          </div>
        </section>

        <EmptyStateCard
          icon={<Building2 className="h-5 w-5" />}
          title="Explore the Four Pillars anytime"
          description="You can browse verified Mentors, published Capital opportunities, or the opt-in Network right away — or set up your company to unlock tenant-isolated records."
          action={
            <div className="flex flex-wrap gap-2 justify-center">
              <Link to="/app/capital" className="neo-btn-secondary px-4 py-2 text-xs font-semibold rounded-[4px]">Capital</Link>
              <Link to="/app/network" className="neo-btn-secondary px-4 py-2 text-xs font-semibold rounded-[4px]">Network</Link>
              <Link to="/app/mentorship" className="neo-btn-secondary px-4 py-2 text-xs font-semibold rounded-[4px]">Mentorship</Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow={`Command Centre · ${activeMembership.entityType.replace(/_/g, ' ')}`}
        title={activeMembership.legalName}
        subtitle={`Active role: ${activeMembership.role.replace(/_/g, ' ')} · Strictly isolated records — zero simulated metrics.`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge label={activeMembership.lifecycleStage} />
            {snapshot?.periodStatus && <StatusBadge label={snapshot.periodStatus} tone="bronze" />}
          </div>
        }
      />

      {/* Verified Real Record Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="spatial-glass-panel rounded-[8px] p-4 space-y-1">
          <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Net Profit ({snapshot?.fiscalYearCode ?? '—'})
          </p>
          <p className="text-xl font-semibold font-mono-tabular">
            {loading ? '…' : snapshot?.netProfitPaise !== null && snapshot?.netProfitPaise !== undefined ? formatInrFromPaise(snapshot.netProfitPaise) : 'No entries'}
          </p>
        </div>
        <div className="spatial-glass-panel rounded-[8px] p-4 space-y-1">
          <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Net Cash Flow
          </p>
          <p className="text-xl font-semibold font-mono-tabular">
            {loading ? '…' : snapshot?.netCashFlowPaise !== null && snapshot?.netCashFlowPaise !== undefined ? formatInrFromPaise(snapshot.netCashFlowPaise) : 'No cash entries'}
          </p>
        </div>
        <div className="spatial-glass-panel rounded-[8px] p-4 space-y-1">
          <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Open Receivables
          </p>
          <p className="text-xl font-semibold font-mono-tabular">
            {loading ? '…' : snapshot?.receivablePaise !== null && snapshot?.receivablePaise !== undefined ? formatInrFromPaise(snapshot.receivablePaise) : 'None recorded'}
          </p>
          {snapshot && snapshot.overdueCount > 0 && (
            <p className="text-[11px] text-[#9E4C3C] dark:text-[#E28A79] font-medium">
              {snapshot.overdueCount} overdue
            </p>
          )}
        </div>
        <div className="spatial-glass-panel rounded-[8px] p-4 space-y-1">
          <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Vault &amp; Books
          </p>
          <p className="text-xl font-semibold font-mono-tabular">
            {loading ? '…' : `${snapshot?.voucherCount ?? 0} vch · ${snapshot?.docCount ?? 0} docs`}
          </p>
        </div>
      </section>

      {/* AI Co-Founder CTA */}
      <section className="spatial-monolith rounded-[8px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[10.5px] font-mono-tabular uppercase tracking-[0.14em] text-[#C8A96B] flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Deterministic AI Co-Founder
          </p>
          <h2 className="text-lg font-semibold text-[#FAF7F2]">
            Grounded briefing strictly from {activeMembership.legalName}
          </h2>
          <p className="text-xs text-[#F2E8D6]/80 max-w-xl">
            Every insight is tagged VERIFIED RECORD, CALCULATED INSIGHT, RECOMMENDATION, or MISSING DATA — never hallucinated.
          </p>
        </div>
        <Link to="/app/co-founder" className="neo-btn-gold px-5 py-2.5 text-sm font-semibold rounded-[4px] inline-flex items-center gap-2 shrink-0 whitespace-nowrap">
          Open Briefing <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* Core Operate + Four Pillars quick launchers */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { to: '/app/accounting', title: 'Accounting & Statements', body: `${snapshot?.accountCount ?? 0} accounts · Trial Balance, P&L, Balance Sheet, Cash Flow.`, icon: BookOpen },
          { to: '/app/credit', title: 'Credit Intelligence', body: 'Receivables, payables, ageing buckets, and credit limit alerts.', icon: CreditCard },
          { to: '/app/paperwork', title: 'Paperwork Vault', body: `${snapshot?.docCount ?? 0} indexed documents · 13-entity checklists & templates.`, icon: FileText },
          { to: '/app/capital', title: 'Capital Pillar', body: 'Readiness score, funding opportunities, EMI/DSCR calculators & DPR.', icon: Landmark },
          { to: '/app/network', title: 'Network Pillar', body: 'Opt-in public directory, buyer/supplier listings & B2B enquiries.', icon: Handshake },
          { to: '/app/mentorship', title: 'Mentorship Pillar', body: 'Verified mentors, slot bookings, session notes & action plans.', icon: GraduationCap },
        ].map(({ to, title, body, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="spatial-glass-panel spatial-interactive rounded-[8px] p-5 space-y-2.5 flex flex-col justify-between"
          >
            <div className="space-y-2">
              <Icon className="h-5 w-5 text-[#7D622D] dark:text-[#C8A96B]" />
              <h3 className="text-base font-semibold">{title}</h3>
              <p className="text-xs text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78 leading-relaxed">{body}</p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] pt-2">
              Open <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}
