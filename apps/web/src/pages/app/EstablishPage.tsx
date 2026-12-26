import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Rocket } from 'lucide-react';
import { IndianEntityType } from '@vepari/statutory-rules';
import { useAuth } from '../../context/AuthContext.tsx';
import { hasBusinessPermission } from '../../services/businesses/businessService.ts';
import {
  ENTITY_COMPARISON_MATRIX,
  ESTABLISH_ROADMAP_STEPS,
  getEstablishPlan,
  saveEstablishPlan,
} from '../../services/lifecycle/lifecycleService.ts';
import {
  DataTable,
  EmptyStateCard,
  StatusBadge,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';

export default function EstablishPage() {
  const { activeBusinessId, activeMembership, activeRole } = useAuth();
  const canEdit = activeRole ? hasBusinessPermission(activeRole, 'BUSINESS_UPDATE') : false;

  const [selectedEntity, setSelectedEntity] = useState<IndianEntityType>(
    activeMembership?.entityType ?? IndianEntityType.SOLE_PROPRIETORSHIP,
  );
  const [completed, setCompleted] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeBusinessId) return;
    void getEstablishPlan(activeBusinessId)
      .then((p) => {
        if (!p) return;
        setSelectedEntity(p.selectedEntity);
        setCompleted([...p.completedSteps]);
      })
      .catch(() => {});
  }, [activeBusinessId]);

  async function persist(nextEntity: IndianEntityType, nextSteps: string[]) {
    if (!activeBusinessId || !canEdit) return;
    setError(null);
    try {
      await saveEstablishPlan(activeBusinessId, {
        selectedEntity: nextEntity,
        completedSteps: nextSteps,
      });
      setFeedback('Setup progress saved.');
    } catch {
      setError('Could not save progress. Only Owners and Co-Founders can edit.');
    }
  }

  function toggleStep(id: string) {
    const next = completed.includes(id)
      ? completed.filter((x) => x !== id)
      : [...completed, id];
    setCompleted(next);
    void persist(selectedEntity, next);
  }

  if (!activeBusinessId) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader eyebrow="Journey · Establish" title="Establish Your Entity" subtitle="Compare all 13 Indian business structures and track your launch checklist." />
        <EmptyStateCard
          icon={<Rocket className="h-5 w-5" />}
          title="Select or create a workspace first"
          description="Your entity setup roadmap is saved inside the active business workspace."
          action={<Link to="/app/onboarding" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px]">Start Onboarding</Link>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Journey · Establish"
        title="Entity Selection & Setup Roadmap"
        subtitle="Compare all 13 supported Indian entity types and track incorporation-to-operations milestones."
        actions={<StatusBadge label={`${completed.length}/${ESTABLISH_ROADMAP_STEPS.length} DONE`} tone="olive" />}
      />

      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}
      {feedback && <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#C5D8B7]">{feedback}</div>}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Launch Checklist</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ESTABLISH_ROADMAP_STEPS.map((step) => {
            const done = completed.includes(step.id);
            return (
              <button
                key={step.id}
                type="button"
                disabled={!canEdit}
                onClick={() => toggleStep(step.id)}
                className="neo-surface-card rounded-[8px] p-4 text-left flex items-start gap-3 hover:border-[#C8A96B]/50 border border-transparent transition-colors cursor-pointer disabled:opacity-75"
              >
                <CheckCircle2 className={`h-5 w-5 shrink-0 mt-0.5 ${done ? 'text-[#5A6B4F] dark:text-[#9CB08E]' : 'text-[#3B2F2A]/25 dark:text-[#F2E8D6]/25'}`} />
                <div>
                  <div className="text-sm font-semibold">{step.title}</div>
                  <p className="text-xs opacity-75 mt-0.5">{step.detail}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">13 Indian Entity Types — Comparison Matrix</h2>
          <Link to="/app/paperwork" className="text-xs font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline">
            View entity checklist in Paperwork Vault &rarr;
          </Link>
        </div>
        <DataTable
          rows={ENTITY_COMPARISON_MATRIX}
          rowKey={(r) => r.entityType}
          columns={[
            {
              key: 'label',
              header: 'Entity Type',
              render: (r) => (
                <div className="flex items-center gap-2">
                  <span className="font-medium">{r.label}</span>
                  {r.entityType === selectedEntity && <StatusBadge label="SELECTED" tone="bronze" />}
                </div>
              ),
            },
            { key: 'liab', header: 'Liability', render: (r) => <span className="text-xs">{r.liability}</span> },
            { key: 'comp', header: 'Compliance', render: (r) => <StatusBadge label={r.complianceLoad} tone={r.complianceLoad === 'Low' ? 'olive' : r.complianceLoad === 'Moderate' ? 'bronze' : 'terracotta'} /> },
            { key: 'eq', header: 'Equity Funding', render: (r) => <span className="text-xs">{r.equityFundingReady}</span> },
            { key: 'best', header: 'Best Suited For', render: (r) => <span className="text-xs opacity-80">{r.bestFor}</span> },
          ]}
        />
      </section>
    </div>
  );
}
