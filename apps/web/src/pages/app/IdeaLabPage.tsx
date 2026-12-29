import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  IdeaDiscoveryPanel,
  IdeaWorkspacePanel,
} from '../../components/idea-lab/IdeaDiscoveryAndWorkspacePanels.tsx';
import {
  CompetitorAnalysisPanel,
  CustomerValidationPanel,
  MarketResearchPanel,
} from '../../components/idea-lab/ResearchEvidencePanels.tsx';
import {
  BusinessModelBuilderPanel,
  FinancialFeasibilityPanel,
} from '../../components/idea-lab/ModelFinancialPanels.tsx';
import {
  FeasibilityRiskPanel,
  IdeaComparisonAndDecisionPanel,
  LocationComparisonPanel,
  ValidationReportPanel,
} from '../../components/idea-lab/EvaluationDecisionPanels.tsx';
import {
  EmptyStateCard,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';
import {
  fetchIdeaLabCatalog,
  fetchIdeaWorkspace,
  listOwnerDecisions,
  listSavedIdeas,
  type BusinessIdeaDto,
  type DecisionRecordDto,
  type IdeaLabCatalogDto,
  type IdeaWorkspaceDto,
} from '../../services/ideaLab/ideaLabApiClient.ts';

type IdeaLabTab =
  | 'discovery'
  | 'workspace'
  | 'market'
  | 'customers'
  | 'competitors'
  | 'model'
  | 'financials'
  | 'feasibility'
  | 'locations'
  | 'compare'
  | 'reports'
  | 'decisions';

const TABS: readonly { readonly id: IdeaLabTab; readonly label: string }[] = [
  { id: 'discovery', label: 'A. Idea Discovery' },
  { id: 'workspace', label: 'B. Idea Workspace' },
  { id: 'market', label: 'C. Market Research' },
  { id: 'customers', label: 'D. Customer Validation' },
  { id: 'competitors', label: 'E. Competitor Analysis' },
  { id: 'model', label: 'F. Business Model' },
  { id: 'financials', label: 'G. Financial Feasibility' },
  { id: 'feasibility', label: 'H. Feasibility & Risk' },
  { id: 'locations', label: 'I. Location Compare' },
  { id: 'compare', label: 'J. Idea Comparison' },
  { id: 'reports', label: 'K. Reports & Print' },
  { id: 'decisions', label: 'L. Decision History' },
];

export default function IdeaLabPage() {
  const { activeBusinessId } = useAuth();
  const [tab, setTab] = useState<IdeaLabTab>('discovery');
  const [catalog, setCatalog] = useState<IdeaLabCatalogDto | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [ideas, setIdeas] = useState<readonly BusinessIdeaDto[]>([]);
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<IdeaWorkspaceDto | null>(null);
  const [allDecisions, setAllDecisions] = useState<readonly DecisionRecordDto[]>([]);

  const loadWorkspaceFor = useCallback(async (ideaId: string) => {
    const res = await fetchIdeaWorkspace(ideaId);
    if (res.ok && res.data) {
      setWorkspace(res.data);
    }
  }, []);

  const refreshIdeas = useCallback(
    async (preferSelectId?: string) => {
      const [ideasRes, decRes] = await Promise.all([listSavedIdeas(false), listOwnerDecisions()]);
      if (ideasRes.ok && ideasRes.data) {
        setIdeas(ideasRes.data.ideas);
        const nextId = preferSelectId ?? selectedIdeaId ?? ideasRes.data.ideas[0]?.id ?? null;
        if (nextId) {
          setSelectedIdeaId(nextId);
          await loadWorkspaceFor(nextId);
        } else {
          setWorkspace(null);
        }
      }
      if (decRes.ok && decRes.data) {
        setAllDecisions(decRes.data.decisions);
      }
    },
    [loadWorkspaceFor, selectedIdeaId],
  );

  const initLoad = useCallback(async () => {
    setCatalogError(null);
    const catRes = await fetchIdeaLabCatalog();
    if (!catRes.ok || !catRes.data) {
      setCatalogError(catRes.error?.message ?? 'Idea Lab API gateway is unavailable.');
      return;
    }
    setCatalog(catRes.data);
    await refreshIdeas();
  }, [refreshIdeas]);

  useEffect(() => {
    void initLoad();
  }, [initLoad]);

  function handleSelectIdea(id: string) {
    setSelectedIdeaId(id);
    void loadWorkspaceFor(id);
  }

  const activeIdea = workspace?.idea ?? ideas.find((i) => i.id === selectedIdeaId) ?? null;

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Phase 06 · Explore & Evidence-Based Validation"
        title="Idea Discovery & Business Validation Lab"
        subtitle="Explore business concepts through structured discovery, distinguish facts from assumptions across market/customer/competitor evidence, evaluate preliminary financial scenarios, and record grounded go/no-go decisions."
        actions={
          <div className="flex items-center gap-2">
            {activeIdea && <StatusBadge label={activeIdea.evidenceStatus} tone="bronze" />}
            <button
              type="button"
              onClick={() => void initLoad()}
              className="neo-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>
        }
      />

      {catalogError && (
        <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#8C3F31] dark:text-[#F0ADA0]">
          {catalogError}
        </div>
      )}

      <TabStrip tabs={TABS} active={tab} onChange={setTab} ariaLabel="Idea Lab validation sections" />

      {!catalog ? (
        <EmptyStateCard
          title="Idea Lab Metadata Loading or Gateway Unavailable"
          description={
            catalogError ??
            'Loading global country registry, Phase 05 industry sectors, 18 business models, and AI availability status.'
          }
        />
      ) : (
        <>
          {tab === 'discovery' && (
            <IdeaDiscoveryPanel
              catalog={catalog}
              activeBusinessId={activeBusinessId}
              onIdeaSaved={(saved) => {
                setTab('workspace');
                void refreshIdeas(saved.id);
              }}
            />
          )}

          {tab === 'workspace' && (
            <IdeaWorkspacePanel
              catalog={catalog}
              ideas={ideas}
              selectedIdea={activeIdea}
              activeBusinessId={activeBusinessId}
              onSelectIdea={handleSelectIdea}
              onRefreshIdeas={refreshIdeas}
            />
          )}

          {tab !== 'discovery' && tab !== 'workspace' && tab !== 'decisions' && !activeIdea && (
            <EmptyStateCard
              title="Select or Create a Business Idea First"
              description="Open Idea Discovery or Idea Workspace to save a business concept before running market sizing, customer logs, competitor profiles, or financial scenario projections."
            />
          )}

          {tab === 'market' && activeIdea && (
            <MarketResearchPanel
              ideaId={activeIdea.id}
              countryCode={activeIdea.countryCode}
              currencyCode={activeIdea.currencyCode}
              catalog={catalog}
              initialResearch={workspace?.marketResearch ?? null}
              onUpdated={() => loadWorkspaceFor(activeIdea.id)}
            />
          )}

          {tab === 'customers' && activeIdea && (
            <CustomerValidationPanel
              ideaId={activeIdea.id}
              validations={workspace?.customerValidations ?? []}
              onUpdated={() => loadWorkspaceFor(activeIdea.id)}
            />
          )}

          {tab === 'competitors' && activeIdea && (
            <CompetitorAnalysisPanel
              ideaId={activeIdea.id}
              countryCode={activeIdea.countryCode}
              competitors={workspace?.competitors ?? []}
              onUpdated={() => loadWorkspaceFor(activeIdea.id)}
            />
          )}

          {tab === 'model' && activeIdea && (
            <BusinessModelBuilderPanel
              ideaId={activeIdea.id}
              catalog={catalog}
              initialModel={workspace?.businessModel ?? null}
              onUpdated={() => loadWorkspaceFor(activeIdea.id)}
            />
          )}

          {tab === 'financials' && activeIdea && (
            <FinancialFeasibilityPanel
              ideaId={activeIdea.id}
              defaultCurrencyCode={activeIdea.currencyCode}
              catalog={catalog}
              businessModel={workspace?.businessModel ?? null}
              initialFinancials={workspace?.financialFeasibility ?? null}
              onUpdated={() => loadWorkspaceFor(activeIdea.id)}
            />
          )}

          {tab === 'feasibility' && workspace && (
            <FeasibilityRiskPanel assessment={workspace.feasibilityRisk} />
          )}

          {tab === 'locations' && activeIdea && (
            <LocationComparisonPanel
              ideaId={activeIdea.id}
              catalog={catalog}
              locations={workspace?.locations ?? []}
              onUpdated={() => loadWorkspaceFor(activeIdea.id)}
            />
          )}

          {tab === 'compare' && activeIdea && (
            <IdeaComparisonAndDecisionPanel
              ideas={ideas}
              selectedIdea={activeIdea}
              decisions={workspace?.decisions ?? []}
              onUpdated={() => refreshIdeas(activeIdea.id)}
            />
          )}

          {tab === 'reports' && activeIdea && <ValidationReportPanel ideaId={activeIdea.id} />}

          {tab === 'decisions' && (
            <div className="neo-surface-card rounded-[8px] p-5 space-y-3">
              <h3 className="text-sm font-semibold">Cross-Idea Decision History ({allDecisions.length})</h3>
              {allDecisions.length === 0 ? (
                <p className="text-xs opacity-75">No go/no-go validation decisions recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#3B2F2A]/10 dark:divide-[#C8A96B]/14 text-xs">
                  {allDecisions.map((d) => (
                    <div key={d.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold">{d.ideaName ?? d.ideaId}</span> ·{' '}
                        <span className="font-semibold uppercase">{d.outcome.replace(/_/g, ' ')}</span> — {d.rationale}
                      </div>
                      <span className="font-mono-tabular opacity-70">{d.decidedAt.slice(0, 10)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
