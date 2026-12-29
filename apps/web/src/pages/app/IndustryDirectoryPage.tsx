import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { ActivityExplorerPanel } from '../../components/taxonomy/ActivityExplorerPanel.tsx';
import { BusinessClassificationSelector } from '../../components/taxonomy/BusinessClassificationSelector.tsx';
import { ClassificationDetailPanel } from '../../components/taxonomy/ClassificationDetailPanel.tsx';
import { IndustryHierarchyBrowser } from '../../components/taxonomy/IndustryHierarchyBrowser.tsx';
import { ProductServiceDirectoryPanel } from '../../components/taxonomy/ProductServiceDirectoryPanel.tsx';
import { StandardsGovernancePanel } from '../../components/taxonomy/StandardsGovernancePanel.tsx';
import {
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';
import {
  fetchTaxonomyNodeDetails,
  fetchTaxonomyOverview,
  type TaxonomyNodeDetailsDto,
  type TaxonomyOverviewDto,
} from '../../services/taxonomy/taxonomyApiClient.ts';

type DirectoryTab = 'directory' | 'explorer' | 'products' | 'details' | 'assign' | 'governance';

const DIRECTORY_TABS: readonly { readonly id: DirectoryTab; readonly label: string }[] = [
  { id: 'directory', label: 'Industry Directory' },
  { id: 'explorer', label: 'Activity Explorer' },
  { id: 'products', label: 'Products & Services' },
  { id: 'details', label: 'Classification Details' },
  { id: 'assign', label: 'My Business Activities' },
  { id: 'governance', label: 'Standards & Governance' },
];

export default function IndustryDirectoryPage() {
  const { activeBusinessId, activeMembership } = useAuth();
  const businessId = activeBusinessId ?? 'default-workspace';

  const [tab, setTab] = useState<DirectoryTab>('directory');
  const [country, setCountry] = useState('');
  const [languageCode, setLanguageCode] = useState('en-IN');

  const [overview, setOverview] = useState<TaxonomyOverviewDto | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [selectedDetails, setSelectedDetails] = useState<TaxonomyNodeDetailsDto | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [preselectedAssignId, setPreselectedAssignId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setOverviewError(null);
    const res = await fetchTaxonomyOverview(languageCode);
    if (!res.ok || !res.data) {
      setOverviewError(res.error?.message ?? 'Taxonomy directory gateway unavailable.');
      return;
    }
    setOverview(res.data);
  }, [languageCode]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const openNodeDetails = useCallback(
    async (idOrCode: string) => {
      setTab('details');
      setDetailsLoading(true);
      const res = await fetchTaxonomyNodeDetails(idOrCode, {
        country: country || undefined,
        lang: languageCode,
      });
      setDetailsLoading(false);
      if (res.ok && res.data) {
        setSelectedDetails(res.data);
      }
    },
    [country, languageCode],
  );

  function assignNodeToBusiness(nodeId: string) {
    setPreselectedAssignId(nodeId);
    setTab('assign');
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Phase 05 · Authoritative Business Taxonomy"
        title="Industry & Business Activity Directory"
        subtitle="Explore VEPARI's 7-level industry and business activity taxonomy across Indian and international operating modes, separate product and service catalogs, statistical crosswalks, and multi-activity business classification."
        actions={
          <div className="flex items-center gap-2">
            {activeMembership && <StatusBadge label={activeMembership.legalName} tone="bronze" />}
            {overview && (
              <StatusBadge
                label={`${overview.stats.activeNodes} active nodes`}
                tone="olive"
              />
            )}
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="neo-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        }
      />

      {overviewError && (
        <div className="rounded-[6px] border border-[#9E4C3C]/35 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">
          {overviewError}
        </div>
      )}

      <TabStrip
        tabs={DIRECTORY_TABS}
        active={tab}
        onChange={setTab}
        ariaLabel="Industry and Business Activity Taxonomy Views"
      />

      {tab === 'directory' && (
        <IndustryHierarchyBrowser
          country={country}
          languageCode={languageCode}
          countries={overview?.supportedExtensionCountries ?? []}
          languages={
            overview?.supportedLanguages ?? [
              { code: 'en-IN', englishName: 'English (India)' },
              { code: 'hi', englishName: 'Hindi' },
              { code: 'ta', englishName: 'Tamil' },
            ]
          }
          onCountryChange={setCountry}
          onLanguageChange={setLanguageCode}
          onSelectNode={(id) => void openNodeDetails(id)}
        />
      )}

      {tab === 'explorer' && (
        <ActivityExplorerPanel
          country={country}
          languageCode={languageCode}
          onSelectNode={(id) => void openNodeDetails(id)}
          onAssignToBusiness={assignNodeToBusiness}
        />
      )}

      {tab === 'products' && (
        <ProductServiceDirectoryPanel
          onSelectActivityId={(activityId) => void openNodeDetails(activityId)}
        />
      )}

      {tab === 'details' && (
        <ClassificationDetailPanel
          details={selectedDetails}
          loading={detailsLoading}
          onSelectNode={(id) => void openNodeDetails(id)}
          onAssignToBusiness={assignNodeToBusiness}
        />
      )}

      {tab === 'assign' && (
        <BusinessClassificationSelector
          businessId={businessId}
          preselectedNodeId={preselectedAssignId}
          onClearPreselect={() => setPreselectedAssignId(null)}
          onInspectNode={(id) => void openNodeDetails(id)}
        />
      )}

      {tab === 'governance' && <StandardsGovernancePanel />}
    </div>
  );
}
