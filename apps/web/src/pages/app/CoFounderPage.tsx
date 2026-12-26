import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Send, Sparkles } from 'lucide-react';
import { VepariRoleCode } from '@vepari/auth-contracts';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  hasBusinessPermission,
  type BusinessDocumentMetadata,
} from '../../services/businesses/businessService.ts';
import {
  listCreditRecordsBounded,
  listInvoicesBounded,
  listLedgerAccounts,
  listLedgerEntriesBounded,
  type BusinessFinancialDocRecord,
  type CreditRecordItem,
  type LedgerAccountRecord,
  type LedgerEntryRecord,
} from '../../services/accounting/accountingService.ts';
import { listVaultDocuments } from '../../services/paperwork/paperworkService.ts';
import {
  answerCoFounderQuestion,
  buildCoFounderBriefing,
  type CoFounderAnswer,
} from '../../services/cofounder/aiCofounderEngine.ts';
import {
  EmptyStateCard,
  StatusBadge,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';

const SUGGESTIONS = [
  'What is our net profit?',
  'How much cash is recorded?',
  'Any overdue receivables or payables?',
  'What is our capital readiness score?',
  'Are any documents expiring soon?',
] as const;

export default function CoFounderPage() {
  const { activeBusinessId, activeMembership, activeRole } = useAuth();
  const [accounts, setAccounts] = useState<LedgerAccountRecord[]>([]);
  const [entries, setEntries] = useState<LedgerEntryRecord[]>([]);
  const [invoices, setInvoices] = useState<BusinessFinancialDocRecord[]>([]);
  const [creditRecords, setCreditRecords] = useState<CreditRecordItem[]>([]);
  const [documents, setDocuments] = useState<BusinessDocumentMetadata[]>([]);
  const [loading, setLoading] = useState(false);

  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<{ q: string; a: CoFounderAnswer }[]>([]);

  const role = activeRole ?? VepariRoleCode.INVENTORY_OPS;
  const canReadLedger = activeRole ? hasBusinessPermission(activeRole, 'LEDGER_READ') : false;

  const load = useCallback(async () => {
    if (!activeBusinessId) return;
    setLoading(true);
    try {
      const [accs, ents, invs, creds, docs] = await Promise.all([
        canReadLedger ? listLedgerAccounts(activeBusinessId).catch(() => []) : Promise.resolve([]),
        canReadLedger ? listLedgerEntriesBounded(activeBusinessId, undefined, 200).then((r) => r.items).catch(() => []) : Promise.resolve([]),
        listInvoicesBounded(activeBusinessId, undefined, 30).then((r) => r.items).catch(() => []),
        canReadLedger ? listCreditRecordsBounded(activeBusinessId, undefined, 50).then((r) => r.items).catch(() => []) : Promise.resolve([]),
        listVaultDocuments(activeBusinessId, 60, activeRole ?? undefined).catch(() => []),
      ]);
      setAccounts(accs);
      setEntries(ents);
      setInvoices(invs);
      setCreditRecords(creds);
      setDocuments(docs);
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId, activeRole, canReadLedger]);

  useEffect(() => {
    setHistory([]);
    void load();
  }, [load]);

  const input = useMemo(
    () => ({
      businessName: activeMembership?.legalName ?? activeBusinessId ?? 'Business',
      role,
      accounts,
      entries,
      invoices,
      creditRecords,
      documents,
    }),
    [accounts, activeBusinessId, activeMembership?.legalName, creditRecords, documents, entries, invoices, role],
  );

  const briefing = useMemo(() => buildCoFounderBriefing(input), [input]);

  function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const ans = answerCoFounderQuestion(trimmed, input);
    setHistory((prev) => [{ q: trimmed, a: ans }, ...prev]);
    setQuestion('');
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    ask(question);
  }

  if (!activeBusinessId) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader
          eyebrow="Core · AI Co-Founder"
          title="Deterministic Business Briefing"
          subtitle="Answers grounded strictly in your active company's verified Firestore records."
        />
        <EmptyStateCard
          icon={<Sparkles className="h-5 w-5" />}
          title="Select or create a business first"
          description="Every AI Co-Founder insight is strictly scoped to one active company and your workspace role."
          action={<Link to="/app/onboarding" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px]">Start Onboarding</Link>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Core · Deterministic Intelligence"
        title="AI Co-Founder"
        subtitle="Zero hallucinations, zero external AI proxy. Every statement cites whether it is a VERIFIED RECORD, CALCULATED INSIGHT, RECOMMENDATION, or MISSING DATA."
        actions={<StatusBadge label={loading ? 'SYNCING' : role} tone="bronze" />}
      />

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {briefing.metrics.map((m) => (
          <div key={m.label} className="neo-surface-card rounded-[8px] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs opacity-75">{m.label}</span>
              <StatusBadge label={m.tier} />
            </div>
            <div className="text-xl font-mono-tabular font-semibold">{m.value}</div>
          </div>
        ))}
      </div>

      {/* Q&A */}
      <div className="neo-surface-card rounded-[8px] p-5 space-y-4">
        <h2 className="text-sm font-semibold">Ask About Your Active Business</h2>
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about profit, cash, overdue credit, capital readiness, or expiring documents…"
            className="neo-inset-well flex-1 min-w-[220px] px-3.5 py-2.5 text-sm rounded-[4px]"
          />
          <button type="submit" className="neo-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-[4px] cursor-pointer">
            <Send className="h-3.5 w-3.5" /> Ask
          </button>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => ask(s)}
              className="neo-btn-secondary px-2.5 py-1 text-[11px] rounded-[4px] cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>

        {history.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-[#3B2F2A]/12 dark:border-[#C8A96B]/14">
            {history.map((item, idx) => (
              <div key={idx} className="neo-inset-well rounded-[6px] p-3.5 space-y-1.5">
                <div className="text-xs font-semibold opacity-80">Q: {item.q}</div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge label={item.a.tier} />
                  {item.a.linkPath && (
                    <Link to={item.a.linkPath} className="inline-flex items-center gap-1 text-xs font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline">
                      {item.a.linkLabel ?? 'Open'} <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
                <p className="text-sm leading-relaxed">{item.a.answer}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Briefing sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          { heading: 'Alerts', items: briefing.alerts, empty: 'No urgent alerts from current records.' },
          { heading: 'Recommended Actions', items: briefing.actions, empty: 'No pending recommendations right now.' },
          { heading: 'Missing Data Gaps', items: briefing.missingData, empty: 'Core data streams are populated.' },
        ].map((section) => (
          <div key={section.heading} className="neo-surface-card rounded-[8px] p-5 space-y-3">
            <h3 className="text-sm font-semibold">{section.heading}</h3>
            {section.items.length === 0 ? (
              <p className="text-xs opacity-65">{section.empty}</p>
            ) : (
              section.items.map((it) => (
                <div key={it.id} className="neo-inset-well rounded-[6px] p-3 space-y-1.5">
                  <StatusBadge label={it.tier} />
                  <div className="text-sm font-semibold">{it.title}</div>
                  <p className="text-xs opacity-80 leading-relaxed">{it.summary}</p>
                  {it.actionPath && (
                    <Link to={it.actionPath} className="inline-flex items-center gap-1 text-xs font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline">
                      {it.actionLabel ?? 'Open'} <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
