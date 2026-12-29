import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { hasBusinessPermission } from '../../services/businesses/businessService.ts';
import {
  computeBreakEven,
  getExplorePlan,
  saveExplorePlan,
} from '../../services/lifecycle/lifecycleService.ts';
import {
  EmptyStateCard,
  RupeeInput,
  StatusBadge,
  WorkspacePageHeader,
  formatInrFromPaise,
  parseRupeeStringToPaise,
} from '../../components/workspace/WorkspacePrimitives.tsx';

export default function ExplorePage() {
  const { activeBusinessId, activeRole } = useAuth();
  const canEdit = activeRole ? hasBusinessPermission(activeRole, 'BUSINESS_UPDATE') : false;

  const [ideaTitle, setIdeaTitle] = useState('');
  const [problem, setProblem] = useState('');
  const [customer, setCustomer] = useState('');
  const [model, setModel] = useState('');
  const [diff, setDiff] = useState('');
  const [fixed, setFixed] = useState('');
  const [price, setPrice] = useState('');
  const [varCost, setVarCost] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeBusinessId) return;
    void getExplorePlan(activeBusinessId)
      .then((p) => {
        if (!p) return;
        setIdeaTitle(p.ideaTitle);
        setProblem(p.problemStatement);
        setCustomer(p.targetCustomer);
        setModel(p.revenueModel);
        setDiff(p.keyDifferentiator);
        setFixed(p.fixedMonthlyPaise ? String(p.fixedMonthlyPaise / 100) : '');
        setPrice(p.unitPricePaise ? String(p.unitPricePaise / 100) : '');
        setVarCost(p.unitVariableCostPaise ? String(p.unitVariableCostPaise / 100) : '');
        setNotes(p.validationNotes);
      })
      .catch(() => {});
  }, [activeBusinessId]);

  const breakEven = useMemo(
    () =>
      computeBreakEven(
        parseRupeeStringToPaise(fixed) ?? 0,
        parseRupeeStringToPaise(price) ?? 0,
        parseRupeeStringToPaise(varCost) ?? 0,
      ),
    [fixed, price, varCost],
  );

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!activeBusinessId || !canEdit) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await saveExplorePlan(activeBusinessId, {
        ideaTitle: ideaTitle.trim(),
        problemStatement: problem.trim(),
        targetCustomer: customer.trim(),
        revenueModel: model.trim(),
        keyDifferentiator: diff.trim(),
        fixedMonthlyPaise: parseRupeeStringToPaise(fixed) ?? 0,
        unitPricePaise: parseRupeeStringToPaise(price) ?? 0,
        unitVariableCostPaise: parseRupeeStringToPaise(varCost) ?? 0,
        validationNotes: notes.trim(),
      });
      setFeedback('Explore canvas and break-even inputs saved.');
    } catch {
      setError('Could not save Explore plan. Only Owners and Co-Founders can edit.');
    } finally {
      setSaving(false);
    }
  }

  if (!activeBusinessId) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader eyebrow="Journey · Explore" title="Explore & Validate" subtitle="Shape your idea canvas, customer hypotheses, and unit break-even economics." />
        <EmptyStateCard
          icon={<Compass className="h-5 w-5" />}
          title="Select or create a workspace first"
          description="Explore plans are persisted securely inside your active business record."
          action={<Link to="/app/onboarding" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px]">Start Onboarding</Link>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Journey · Explore"
        title="Idea Canvas & Break-Even Explorer"
        subtitle="Validate demand assumptions and calculate exact monthly break-even units before committing capital."
        actions={
          <Link to="/app/idea-lab" className="neo-btn-secondary px-3.5 py-2 text-xs font-semibold rounded-[4px]">
            Open Idea Lab &amp; Validation
          </Link>
        }
      />

      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}
      {feedback && <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#C5D8B7]">{feedback}</div>}

      <form onSubmit={(e) => void handleSave(e)} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 neo-surface-card rounded-[8px] p-5 space-y-4">
          <h2 className="text-sm font-semibold">Structured Business Concept Canvas</h2>
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Concept / Venture Title</span>
            <input disabled={!canEdit} value={ideaTitle} onChange={(e) => setIdeaTitle(e.target.value)} placeholder="e.g. Regional Millet Snacks D2C & Wholesale" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Problem Solved</span>
              <textarea disabled={!canEdit} rows={3} value={problem} onChange={(e) => setProblem(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Target Customer Segment</span>
              <textarea disabled={!canEdit} rows={3} value={customer} onChange={(e) => setCustomer(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Revenue Model</span>
              <textarea disabled={!canEdit} rows={2} value={model} onChange={(e) => setModel(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Key Differentiator</span>
              <textarea disabled={!canEdit} rows={2} value={diff} onChange={(e) => setDiff(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Customer Interview & Validation Notes</span>
            <textarea disabled={!canEdit} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Log real buyer quotes, pilot orders, or objections…" className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]" />
          </label>
          {canEdit && (
            <button type="submit" disabled={saving} className="neo-btn-primary px-5 py-2 text-xs font-semibold rounded-[4px] disabled:opacity-60 cursor-pointer">
              {saving ? 'Saving…' : 'Save Explore Plan'}
            </button>
          )}
        </div>

        <div className="lg:col-span-5 neo-surface-card rounded-[8px] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Break-Even Estimator</h2>
            <StatusBadge label="DETERMINISTIC" tone="olive" />
          </div>
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Fixed Monthly Overhead</span>
            <RupeeInput disabled={!canEdit} value={fixed} onChange={setFixed} />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Average Selling Price / Unit</span>
            <RupeeInput disabled={!canEdit} value={price} onChange={setPrice} />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Variable Cost / Unit</span>
            <RupeeInput disabled={!canEdit} value={varCost} onChange={setVarCost} />
          </label>
          <div className="neo-inset-well rounded-[6px] p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="opacity-75">Contribution Margin / Unit</span>
              <span className="font-mono-tabular font-semibold">{formatInrFromPaise(breakEven.contributionPerUnitPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">Monthly Break-Even Units</span>
              <span className="font-mono-tabular font-semibold">{breakEven.breakEvenUnits !== null ? breakEven.breakEvenUnits.toLocaleString('en-IN') : '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">Monthly Break-Even Revenue</span>
              <span className="font-mono-tabular font-semibold">{breakEven.breakEvenRevenuePaise !== null ? formatInrFromPaise(breakEven.breakEvenRevenuePaise) : '—'}</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
