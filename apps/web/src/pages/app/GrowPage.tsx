import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { hasBusinessPermission } from '../../services/businesses/businessService.ts';
import {
  listLedgerAccounts,
  listLedgerEntriesBounded,
  computeProfitAndLoss,
} from '../../services/accounting/accountingService.ts';
import {
  getGrowPlan,
  saveGrowPlan,
  type GrowPlanData,
} from '../../services/lifecycle/lifecycleService.ts';
import {
  EmptyStateCard,
  RupeeInput,
  StatusBadge,
  WorkspacePageHeader,
  formatInrFromPaise,
  parseRupeeStringToPaise,
} from '../../components/workspace/WorkspacePrimitives.tsx';

type Initiative = GrowPlanData['initiatives'][number];

export default function GrowPage() {
  const { activeBusinessId, activeRole } = useAuth();
  const canEdit = activeRole ? hasBusinessPermission(activeRole, 'BUSINESS_UPDATE') : false;

  const [targetRupees, setTargetRupees] = useState('');
  const [recordedIncomePaise, setRecordedIncomePaise] = useState(0);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [title, setTitle] = useState('');
  const [channel, setChannel] = useState<Initiative['channel']>('SALES');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeBusinessId) return;
    void Promise.all([
      getGrowPlan(activeBusinessId).catch(() => null),
      listLedgerAccounts(activeBusinessId).catch(() => []),
      listLedgerEntriesBounded(activeBusinessId, undefined, 200).then((r) => r.items).catch(() => []),
    ]).then(([plan, accs, ents]) => {
      if (plan) {
        setTargetRupees(plan.targetMonthlyRevenuePaise ? String(plan.targetMonthlyRevenuePaise / 100) : '');
        setInitiatives([...plan.initiatives]);
      }
      setRecordedIncomePaise(computeProfitAndLoss(accs, ents).totalIncomePaise);
    });
  }, [activeBusinessId]);

  async function persist(nextTargetPaise: number, nextList: Initiative[]) {
    if (!activeBusinessId || !canEdit) return;
    setError(null);
    try {
      await saveGrowPlan(activeBusinessId, {
        targetMonthlyRevenuePaise: nextTargetPaise,
        initiatives: nextList,
      });
      setFeedback('Growth roadmap saved.');
    } catch {
      setError('Could not save growth plan. Only Owners and Co-Founders can edit.');
    }
  }

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const next: Initiative[] = [
      ...initiatives,
      {
        id: `gi_${Date.now().toString(36)}`,
        title: title.trim(),
        channel,
        status: 'PLANNED',
        notes: notes.trim(),
      },
    ];
    setInitiatives(next);
    setTitle('');
    setNotes('');
    void persist(parseRupeeStringToPaise(targetRupees) ?? 0, next);
  }

  if (!activeBusinessId) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader eyebrow="Journey · Grow" title="Growth Roadmap" subtitle="Set revenue targets from real ledger baselines and track expansion initiatives." />
        <EmptyStateCard
          icon={<TrendingUp className="h-5 w-5" />}
          title="Select or create a workspace first"
          description="Growth initiatives and targets are isolated per active business."
          action={<Link to="/app/onboarding" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px]">Start Onboarding</Link>}
        />
      </div>
    );
  }

  const targetPaise = parseRupeeStringToPaise(targetRupees) ?? 0;

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Journey · Grow"
        title="Growth & Expansion Tracker"
        subtitle="Track recorded revenue baselines alongside planned sales, marketing, operations, and hiring initiatives."
      />

      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}
      {feedback && <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#C5D8B7]">{feedback}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="neo-surface-card rounded-[8px] p-5 space-y-1">
          <p className="neo-eyebrow">Verified Ledger Income</p>
          <div className="text-2xl font-mono-tabular font-semibold">{formatInrFromPaise(recordedIncomePaise)}</div>
          <p className="text-xs opacity-70">Pulled directly from posted ledger accounts.</p>
        </div>
        <div className="neo-surface-card rounded-[8px] p-5 space-y-2">
          <p className="neo-eyebrow">Target Monthly Revenue</p>
          <div className="flex gap-2">
            <div className="flex-1"><RupeeInput disabled={!canEdit} value={targetRupees} onChange={setTargetRupees} /></div>
            {canEdit && (
              <button
                type="button"
                onClick={() => void persist(targetPaise, initiatives)}
                className="neo-btn-secondary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer"
              >
                Save Target
              </button>
            )}
          </div>
        </div>
      </div>

      {canEdit && (
        <form onSubmit={handleAdd} className="neo-surface-card rounded-[8px] p-5 space-y-3">
          <h2 className="text-sm font-semibold">Add Growth Initiative</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Initiative title" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
            <select value={channel} onChange={(e) => setChannel(e.target.value as Initiative['channel'])} className="neo-inset-well px-3 py-2 text-sm rounded-[4px]">
              <option value="SALES">Sales</option>
              <option value="MARKETING">Marketing</option>
              <option value="EXPANSION">Expansion</option>
              <option value="OPERATIONS">Operations</option>
              <option value="HIRING">Hiring</option>
            </select>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Expected outcome / owner" className="neo-inset-well px-3 py-2 text-sm rounded-[4px]" />
          </div>
          <button type="submit" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] cursor-pointer">
            Add Initiative
          </button>
        </form>
      )}

      {initiatives.length === 0 ? (
        <EmptyStateCard title="No growth initiatives yet" description="Add expansion, distributor, hiring, or digital channel milestones above." />
      ) : (
        <div className="space-y-3">
          {initiatives.map((item) => (
            <div key={item.id} className="neo-surface-card rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{item.title}</span>
                  <StatusBadge label={item.channel} tone="neutral" />
                </div>
                {item.notes && <p className="text-xs opacity-75 mt-0.5">{item.notes}</p>}
              </div>
              <div className="flex items-center gap-2">
                {canEdit ? (
                  <>
                    <select
                      value={item.status}
                      onChange={(e) => {
                        const next = initiatives.map((i) =>
                          i.id === item.id ? { ...i, status: e.target.value as Initiative['status'] } : i,
                        );
                        setInitiatives(next);
                        void persist(targetPaise, next);
                      }}
                      className="neo-inset-well px-2.5 py-1 text-xs rounded-[4px]"
                    >
                      <option value="PLANNED">PLANNED</option>
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="DONE">DONE</option>
                    </select>
                    <button
                      type="button"
                      aria-label={`Remove ${item.title}`}
                      onClick={() => {
                        const next = initiatives.filter((i) => i.id !== item.id);
                        setInitiatives(next);
                        void persist(targetPaise, next);
                      }}
                      className="p-1.5 text-[#9E4C3C] rounded-[4px] hover:bg-[#B45B4A]/10 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : (
                  <StatusBadge label={item.status} />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
