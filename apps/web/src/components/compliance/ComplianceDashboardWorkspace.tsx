import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Calendar,
  Check,
  CheckSquare,
  ExternalLink,
  FileCheck2,
  FileLock2,
  Globe2,
  Info,
  Landmark,
  RefreshCw,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  ConfirmDialog,
  EmptyStateCard,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
} from '../workspace/WorkspacePrimitives.tsx';
import {
  complianceApiClient,
  type ApplicabilityMatchDto,
  type ComplianceAssessedChangesResponseDto,
  type ComplianceChecklistDto,
  type ComplianceChecklistItemDto,
  type ComplianceCrossPillarDto,
  type ComplianceDeadlineDto,
  type ComplianceDocumentDto,
  type ComplianceDocumentRequirementTemplateDto,
  type ComplianceFilingDto,
  type ComplianceInAppNotificationDto,
  type ComplianceJurisdictionDirectoryDto,
  type CompliancePortalDto,
  type ComplianceProfileDto,
  type ComplianceReferralDirectoryDto,
  type ComplianceReferralDto,
  type ComplianceRenewalDto,
  type ComplianceRequirementDto,
  type ComplianceStorageStatusDto,
  type ComplianceSummaryDto,
} from '../../services/compliance/complianceApiClient.ts';
import {
  COMPLIANCE_TABS,
  statusTone,
  type ComplianceTab,
} from './complianceUiHelpers.ts';
import {
  ApplicableRequirementsPanel,
  BusinessProfilePanel,
  GovernmentPortalsPanel,
} from './ComplianceProfileAndRequirementsPanels.tsx';
import {
  ComplianceChecklistsPanel,
  DocumentVaultAndPrepPanel,
} from './ComplianceChecklistsAndVaultPanels.tsx';
import {
  ExpiryAndRenewalsPanel,
  FilingsAndApplicationsPanel,
} from './ComplianceRenewalsAndFilingsPanels.tsx';
import {
  ComplianceAssistancePanel,
  ComplianceCalendarPanel,
  ProfessionalReferralsPanel,
  RegulatoryChangesPanel,
} from './ComplianceCalendarChangesReferralsPanels.tsx';

export function ComplianceDashboardWorkspace() {
  const { activeBusinessId, activeMembership, emailVerified } = useAuth();
  const [activeTab, setActiveTab] = useState<ComplianceTab>('overview');
  const [countryFilter, setCountryFilter] = useState<string>('IN');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [summary, setSummary] = useState<ComplianceSummaryDto | null>(null);
  const [crossPillar, setCrossPillar] = useState<ComplianceCrossPillarDto | null>(null);
  const [jurisdictionDir, setJurisdictionDir] = useState<ComplianceJurisdictionDirectoryDto | null>(null);
  const [requirements, setRequirements] = useState<ComplianceRequirementDto[]>([]);
  const [portals, setPortals] = useState<CompliancePortalDto[]>([]);
  const [documentCatalog, setDocumentCatalog] = useState<ComplianceDocumentRequirementTemplateDto[]>([]);
  const [assessedChanges, setAssessedChanges] = useState<ComplianceAssessedChangesResponseDto | null>(null);
  const [changesProfileId, setChangesProfileId] = useState<string>('');
  const [profiles, setProfiles] = useState<ComplianceProfileDto[]>([]);
  const [assessmentMatches, setAssessmentMatches] = useState<ApplicabilityMatchDto[]>([]);
  const [notApplicableMatches, setNotApplicableMatches] = useState<ApplicabilityMatchDto[]>([]);
  const [missingInformation, setMissingInformation] = useState<string[]>([]);
  const [assessmentSummary, setAssessmentSummary] = useState<string | null>(null);
  const [checklists, setChecklists] = useState<ComplianceChecklistDto[]>([]);
  const [selectedChecklistId, setSelectedChecklistId] = useState<string | null>(null);
  const [checklistItems, setChecklistItems] = useState<ComplianceChecklistItemDto[]>([]);
  const [documents, setDocuments] = useState<ComplianceDocumentDto[]>([]);
  const [renewals, setRenewals] = useState<ComplianceRenewalDto[]>([]);
  const [filings, setFilings] = useState<ComplianceFilingDto[]>([]);
  const [deadlines, setDeadlines] = useState<ComplianceDeadlineDto[]>([]);
  const [notifications, setNotifications] = useState<ComplianceInAppNotificationDto[]>([]);
  const [referralDir, setReferralDir] = useState<ComplianceReferralDirectoryDto | null>(null);
  const [referrals, setReferrals] = useState<ComplianceReferralDto[]>([]);
  const [storageStatus, setStorageStatus] = useState<ComplianceStorageStatusDto | null>(null);

  const [pendingDeleteDoc, setPendingDeleteDoc] = useState<ComplianceDocumentDto | null>(null);
  const [previewState, setPreviewState] = useState<{
    readonly url: string;
    readonly contentType: string;
    readonly title: string;
  } | null>(null);

  const changesProfileIdRef = useRef(changesProfileId);
  useEffect(() => {
    changesProfileIdRef.current = changesProfileId;
  }, [changesProfileId]);

  const loadJurisdictionCountry = useCallback(async (countryCode: string) => {
    try {
      const dir = await complianceApiClient.getJurisdictions(countryCode);
      setJurisdictionDir(dir);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load jurisdiction directory.');
    }
  }, []);

  const loadAll = useCallback(async () => {
    if (!emailVerified) return;
    setBusy(true);
    setError(null);
    try {
      const cc = countryFilter === 'ALL' ? undefined : countryFilter;
      const activeChangesProfileId = changesProfileIdRef.current || undefined;
      const results = await Promise.allSettled([
        complianceApiClient.getSummary(cc),
        complianceApiClient.getCrossPillar(),
        complianceApiClient.getJurisdictions(cc ?? 'IN'),
        complianceApiClient.listRequirements(cc),
        complianceApiClient.listPortals(cc),
        complianceApiClient.listDocumentCatalog(cc),
        complianceApiClient.listRegulatoryChangesAssessed(cc, activeChangesProfileId),
        complianceApiClient.listProfiles(),
        complianceApiClient.listChecklists(),
        complianceApiClient.listDocuments(),
        complianceApiClient.listRenewals(),
        complianceApiClient.listFilings(),
        complianceApiClient.listDeadlines(),
        complianceApiClient.listNotifications(),
        complianceApiClient.getReferralDirectory(),
        complianceApiClient.listReferrals(),
        complianceApiClient.getStorageStatus(),
      ]);

      const [
        sumRes,
        xpRes,
        jurRes,
        reqRes,
        prtRes,
        catRes,
        chgRes,
        profRes,
        chkRes,
        docRes,
        renRes,
        filRes,
        ddlRes,
        ntfRes,
        refDirRes,
        refRes,
        storageRes,
      ] = results;

      if (sumRes.status === 'fulfilled') setSummary(sumRes.value);
      if (xpRes.status === 'fulfilled') setCrossPillar(xpRes.value);
      if (jurRes.status === 'fulfilled') setJurisdictionDir(jurRes.value);
      if (reqRes.status === 'fulfilled') setRequirements(reqRes.value);
      if (prtRes.status === 'fulfilled') setPortals(prtRes.value);
      if (catRes.status === 'fulfilled') setDocumentCatalog(catRes.value);
      if (chgRes.status === 'fulfilled') setAssessedChanges(chgRes.value);
      if (profRes.status === 'fulfilled') {
        setProfiles(profRes.value);
        setChangesProfileId((prev) =>
          prev && profRes.value.some((p) => p.profileId === prev)
            ? prev
            : (profRes.value[0]?.profileId ?? ''),
        );
      }
      if (chkRes.status === 'fulfilled') {
        setChecklists(chkRes.value);
        setSelectedChecklistId((prev) =>
          prev && chkRes.value.some((c) => c.checklistId === prev)
            ? prev
            : (chkRes.value[0]?.checklistId ?? null),
        );
      }
      if (docRes.status === 'fulfilled') setDocuments(docRes.value);
      if (renRes.status === 'fulfilled') setRenewals(renRes.value);
      if (filRes.status === 'fulfilled') setFilings(filRes.value);
      if (ddlRes.status === 'fulfilled') setDeadlines(ddlRes.value);
      if (ntfRes.status === 'fulfilled') setNotifications(ntfRes.value);
      if (refDirRes.status === 'fulfilled') setReferralDir(refDirRes.value);
      if (refRes.status === 'fulfilled') setReferrals(refRes.value);
      if (storageRes.status === 'fulfilled') {
        setStorageStatus(storageRes.value);
      } else {
        setStorageStatus(null);
      }

      // Collect and deduplicate any real failures across the 16 primary workspace endpoints
      // (storage/status is optional when external Backblaze B2 storage is deferred).
      const primaryResults = results.slice(0, 16);
      const uniqueErrors: string[] = [];
      const seen = new Set<string>();
      for (const r of primaryResults) {
        if (r.status === 'rejected') {
          const msg =
            r.reason instanceof Error
              ? r.reason.message
              : 'Unable to load compliance workspace data.';
          if (!seen.has(msg)) {
            seen.add(msg);
            uniqueErrors.push(msg);
          }
        }
      }
      if (uniqueErrors.length > 0) {
        setError(uniqueErrors.join(' '));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load compliance workspace data.');
    } finally {
      setBusy(false);
    }
  }, [countryFilter, emailVerified]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedChecklistId || !emailVerified) {
      setChecklistItems([]);
      return;
    }
    let cancelled = false;
    void complianceApiClient
      .listChecklistItems(selectedChecklistId)
      .then((items) => {
        if (!cancelled) setChecklistItems(items);
      })
      .catch((err) => {
        if (!cancelled) {
          setChecklistItems([]);
          setError(err instanceof Error ? err.message : 'Unable to load checklist items.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedChecklistId, emailVerified]);

  const handleAssessProfile = async (profileId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await complianceApiClient.runAssessment(profileId);
      setAssessmentMatches([...res.matches]);
      setNotApplicableMatches([...(res.notApplicableMatches ?? [])]);
      setMissingInformation([...(res.missingInformation ?? [])]);
      setAssessmentSummary(res.assessment.summary);
      setNotice('Applicability evaluation refreshed from official registry rules.');
      setActiveTab('requirements');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate applicability.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangeRegulatoryProfile = async (profileId: string) => {
    setChangesProfileId(profileId);
    setBusy(true);
    try {
      const cc = countryFilter === 'ALL' ? undefined : countryFilter;
      const assessed = await complianceApiClient.listRegulatoryChangesAssessed(cc, profileId);
      setAssessedChanges(assessed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate regulatory relevance.');
    } finally {
      setBusy(false);
    }
  };

  const handleNotificationAction = async (
    notificationId: string,
    patch: { readonly read?: boolean; readonly dismissed?: boolean },
  ) => {
    setBusy(true);
    try {
      await complianceApiClient.updateNotification(notificationId, patch);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update notification.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadDocument = async (doc: ComplianceDocumentDto, versionNumber?: number) => {
    setBusy(true);
    setError(null);
    try {
      const { blob, fileName } = await complianceApiClient.fetchDocumentBlob(
        doc.docId,
        'download',
        versionNumber,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice(`Downloaded ${fileName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download document.');
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewDocument = async (doc: ComplianceDocumentDto, versionNumber?: number) => {
    setBusy(true);
    setError(null);
    try {
      if (previewState) URL.revokeObjectURL(previewState.url);
      const { blob, contentType } = await complianceApiClient.fetchDocumentBlob(
        doc.docId,
        'preview',
        versionNumber,
      );
      const url = URL.createObjectURL(blob);
      setPreviewState({ url, contentType, title: doc.title });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inline preview unavailable for this file.');
    } finally {
      setBusy(false);
    }
  };

  const handleClosePreview = () => {
    if (previewState) URL.revokeObjectURL(previewState.url);
    setPreviewState(null);
  };

  const handleConfirmDeleteDocument = async () => {
    if (!pendingDeleteDoc) return;
    setBusy(true);
    setError(null);
    try {
      await complianceApiClient.deleteDocument(pendingDeleteDoc.docId);
      setPendingDeleteDoc(null);
      setNotice('Document record removed from vault.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document.');
    } finally {
      setBusy(false);
    }
  };

  if (!emailVerified) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader
          eyebrow="Phase 11 · Regulatory Intelligence"
          title="Paperwork & Compliance Intelligence"
          subtitle="Verify your email address to access private compliance profiles, document vaults, and filing trackers."
        />
        <EmptyStateCard
          icon={<ShieldAlert className="h-5 w-5 text-[#9E4C3C]" />}
          title="Email Verification Required"
          description="For your privacy and security, compliance records and private document metadata require a verified Firebase account."
        />
      </div>
    );
  }

  const activeNotifications = notifications.filter((n) => !n.dismissed);

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Phase 11 · Global Regulatory Intelligence"
        title="Paperwork & Compliance Intelligence"
        subtitle="Jurisdiction-aware applicability checks, verified official government portals, dynamic checklists, document preparation & metadata vault, renewals, filings, compliance calendar, regulatory change intelligence, professional referrals, and deterministic compliance guidance."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter jurisdiction country"
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="rounded-[4px] border border-[#C8A96B]/45 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-1.5 text-xs font-medium text-[#3B2F2A] dark:text-[#F2E8D6]"
            >
              <option value="IN">India (IN)</option>
              <option value="US">United States (US)</option>
              <option value="GB">United Kingdom (GB)</option>
              <option value="SG">Singapore (SG)</option>
              <option value="AE">UAE (AE)</option>
              <option value="ALL">All Jurisdictions</option>
            </select>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C8A96B]/45 px-3 py-1.5 text-xs font-medium hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link
              to="/app/paperwork"
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 px-3 py-1.5 text-xs font-medium hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E]"
            >
              Legacy Paperwork Vault
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />

      {/* Explicit non-certification legal disclosure */}
      <div className="rounded-[6px] border border-[#C8A96B]/45 bg-[#F2E8D6]/55 dark:bg-[#2B221E]/75 p-4 flex items-start gap-3">
        <Info className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B] shrink-0 mt-0.5" />
        <p className="text-xs leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
          <strong>Regulatory Information Notice:</strong> VEPARI AI organises compliance references, document metadata, and direct links to official government portals. It does <strong>not</strong> provide legal advice, tax advice, statutory audit, or legal compliance certification. Always verify active rules, fees, and filing deadlines on the official authority portal or with a qualified professional.
        </p>
      </div>

      {error && (
        <div className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss error" className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {notice && (
        <div className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-xs text-[#3F4D36] dark:text-[#C5D8B7] flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice" className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <TabStrip
        tabs={COMPLIANCE_TABS}
        active={activeTab}
        onChange={setActiveTab}
        ariaLabel="Compliance Intelligence Sections"
      />

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Profiles', value: summary?.profilesCount ?? 0, icon: Landmark, tab: 'profile' as ComplianceTab },
              { label: 'Checklist Progress', value: `${summary?.checklistCompletionPercent ?? 0}%`, icon: CheckSquare, tab: 'checklists' as ComplianceTab },
              { label: 'Vault Metadata Docs', value: summary?.documentsCount ?? 0, icon: FileLock2, tab: 'vault' as ComplianceTab },
              { label: 'Active Filings', value: summary?.activeFilingsCount ?? 0, icon: FileCheck2, tab: 'filings' as ComplianceTab },
              { label: 'Renewals Due/Overdue', value: summary?.expiringSoonCount ?? 0, icon: AlertTriangle, tab: 'renewals' as ComplianceTab },
              { label: 'Overdue Deadlines', value: summary?.overdueDeadlinesCount ?? 0, icon: Calendar, tab: 'calendar' as ComplianceTab },
              { label: 'Verified Requirements', value: summary?.activeRequirementsCount ?? 0, icon: Globe2, tab: 'requirements' as ComplianceTab },
              { label: 'Official Portals', value: summary?.activePortalsCount ?? 0, icon: ExternalLink, tab: 'portals' as ComplianceTab },
              { label: 'Unread In-App Alerts', value: summary?.unreadNotificationsCount ?? 0, icon: Bell, tab: 'overview' as ComplianceTab },
              { label: 'Professional Referrals', value: summary?.referralsCount ?? 0, icon: Users, tab: 'referrals' as ComplianceTab },
            ].map(({ label, value, icon: Icon, tab }) => (
              <button
                key={label}
                type="button"
                onClick={() => setActiveTab(tab)}
                className="text-left rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2 hover:border-[#7D622D] cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs text-[#7D622D] dark:text-[#C8A96B]">
                  <span>{label}</span>
                  <Icon className="h-4 w-4" />
                </div>
                <p className="text-2xl font-mono-tabular font-semibold">{value}</p>
              </button>
            ))}
          </div>

          {/* Persisted In-App Notifications Panel */}
          <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
                In-App Compliance Alerts ({activeNotifications.length})
              </h2>
              <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                IN_APP_ONLY · Email/SMS/Push Deferred
              </span>
            </div>
            {activeNotifications.length === 0 ? (
              <p className="text-xs text-[#3B2F2A]/72 dark:text-[#F2E8D6]/72">
                No active in-app alerts. Creating due-soon/overdue deadlines, renewals, or filing status updates persists alerts here automatically.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {activeNotifications.map((n) => (
                  <div
                    key={n.notificationId}
                    className={`rounded-[4px] border p-3 flex flex-wrap items-start justify-between gap-2 text-xs ${
                      n.read
                        ? 'border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 opacity-75'
                        : 'border-[#C8A96B]/55 bg-[#F2E8D6]/40 dark:bg-[#3B221E]/50'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge label={n.severity} tone={statusTone(n.severity)} />
                        <span className="font-semibold">{n.title}</span>
                      </div>
                      <p className="text-[11px] opacity-85">{n.body}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => void handleNotificationAction(n.notificationId, { read: true })}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#5A6B4F]/50 px-2 py-1 text-[11px] cursor-pointer"
                        >
                          <Check className="h-3 w-3" /> Read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleNotificationAction(n.notificationId, { dismissed: true })}
                        className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 px-2 py-1 text-[11px] cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Explicit Deferred External Services Disclosure */}
          <div className="rounded-[6px] border border-[#3B2F2A]/15 dark:border-[#C8A96B]/25 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2 text-xs">
            <h3 className="text-sm font-semibold">Deferred External Integrations (Transparent Scope)</h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[11px] text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              <p>• <strong>External Binary Storage (Backblaze B2):</strong> Adapter preserved; live browser CORS upload/download deferred.</p>
              <p>• <strong>External Delivery (Email/SMS/Push):</strong> Alerts persist internally in-app only.</p>
              <p>• <strong>Live Generative AI:</strong> Deferred; deterministic official-registry helper active.</p>
              <p>• <strong>Government Portal Filing APIs:</strong> Manual portal launch &amp; tracker active; no automated submissions.</p>
              <p>• <strong>External Regulatory Scrapers:</strong> Curated verified advisories &amp; Phase 03 portal links active.</p>
              <p>• <strong>Third-Party Professional Verification:</strong> Zero fabricated practitioners; curated Phase 09/10 pathways active.</p>
            </div>
          </div>

          {crossPillar && (
            <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Connected Ecosystem Foundations</h2>
                <div className="flex flex-wrap gap-2 text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                  <span>{crossPillar.supportedCountriesCount} Countries</span>
                  <span>·</span>
                  <span>{crossPillar.supportedLanguagesCount} Languages</span>
                  <span>·</span>
                  <span>{crossPillar.phase03PolicyPortalsCount ?? 0} Phase 03 Policy Portals</span>
                  <span>·</span>
                  <span>{crossPillar.networkOrganisationsCount} Organisations</span>
                  <span>·</span>
                  <span>{crossPillar.mentorshipCategoriesCount} Mentor Categories</span>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {crossPillar.links.map((item) => (
                  <Link
                    key={item.href}
                    to={item.href}
                    className="rounded-[4px] border border-[#C8A96B]/30 p-3.5 hover:border-[#7D622D] dark:hover:border-[#C8A96B] transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge label={item.pillar} tone="bronze" />
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#7D622D] dark:text-[#C8A96B]" />
                    </div>
                    <p className="text-sm font-semibold">{item.label}</p>
                    <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 leading-relaxed">
                      {item.summary}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'profile' && (
        <BusinessProfilePanel
          activeBusinessId={activeBusinessId}
          defaultLegalName={activeMembership?.legalName ?? ''}
          countryFilter={countryFilter}
          jurisdictionDir={jurisdictionDir}
          profiles={profiles}
          busy={busy}
          onSaved={async (saved, assessment) => {
            setAssessmentMatches([...assessment.matches]);
            setNotApplicableMatches([...assessment.notApplicableMatches]);
            setMissingInformation([...assessment.missingInformation]);
            setAssessmentSummary(assessment.summary);
            setNotice(`Compliance profile v${saved.versionNumber ?? 1} saved for ${saved.businessName} and applicability evaluated.`);
            await loadAll();
          }}
          onRunAssessment={handleAssessProfile}
          onError={setError}
          onNotice={setNotice}
          onLoadJurisdictionCountry={loadJurisdictionCountry}
        />
      )}

      {activeTab === 'requirements' && (
        <ApplicableRequirementsPanel
          profiles={profiles}
          requirements={requirements}
          assessmentSummary={assessmentSummary}
          assessmentMatches={assessmentMatches}
          notApplicableMatches={notApplicableMatches}
          missingInformation={missingInformation}
          busy={busy}
          onRunAssessment={handleAssessProfile}
        />
      )}

      {activeTab === 'checklists' && (
        <ComplianceChecklistsPanel
          activeBusinessId={activeBusinessId}
          profiles={profiles}
          checklists={checklists}
          selectedChecklistId={selectedChecklistId}
          checklistItems={checklistItems}
          documents={documents}
          busy={busy}
          onSelectChecklist={setSelectedChecklistId}
          onChecklistItemsUpdated={setChecklistItems}
          onReload={loadAll}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {activeTab === 'vault' && (
        <DocumentVaultAndPrepPanel
          activeBusinessId={activeBusinessId}
          documents={documents}
          documentCatalog={documentCatalog}
          checklists={checklists}
          storageStatus={storageStatus}
          busy={busy}
          onRequestDelete={setPendingDeleteDoc}
          onPreviewDoc={handlePreviewDocument}
          onDownloadDoc={handleDownloadDocument}
          onReload={loadAll}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {activeTab === 'renewals' && (
        <ExpiryAndRenewalsPanel
          activeBusinessId={activeBusinessId}
          renewals={renewals}
          documents={documents}
          busy={busy}
          onReload={loadAll}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {activeTab === 'portals' && <GovernmentPortalsPanel portals={portals} />}

      {activeTab === 'filings' && (
        <FilingsAndApplicationsPanel
          activeBusinessId={activeBusinessId}
          filings={filings}
          portals={portals}
          documents={documents}
          busy={busy}
          onReload={loadAll}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {activeTab === 'calendar' && (
        <ComplianceCalendarPanel
          activeBusinessId={activeBusinessId}
          deadlines={deadlines}
          filings={filings}
          renewals={renewals}
          busy={busy}
          onReload={loadAll}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {activeTab === 'changes' && (
        <RegulatoryChangesPanel
          activeBusinessId={activeBusinessId}
          assessedChanges={assessedChanges}
          profiles={profiles}
          selectedProfileId={changesProfileId}
          onChangeProfile={handleChangeRegulatoryProfile}
          onReload={loadAll}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {activeTab === 'referrals' && (
        <ProfessionalReferralsPanel
          activeBusinessId={activeBusinessId}
          directory={referralDir}
          referrals={referrals}
          busy={busy}
          onReload={loadAll}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {activeTab === 'assistance' && (
        <ComplianceAssistancePanel
          countryFilter={countryFilter}
          profiles={profiles}
          checklists={checklists}
          selectedChecklistId={selectedChecklistId}
          busy={busy}
          onReload={loadAll}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteDoc)}
        title="Delete Compliance Document?"
        description={
          pendingDeleteDoc
            ? `Permanently delete "${pendingDeleteDoc.title}" from your private vault? Records under active retention hold cannot be deleted until the retention date passes.`
            : ''
        }
        confirmLabel="Delete Document"
        destructive
        busy={busy}
        onClose={() => setPendingDeleteDoc(null)}
        onConfirm={() => void handleConfirmDeleteDocument()}
      />

      {previewState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewState.title}`}
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-4xl max-h-[90vh] rounded-[6px] border border-[#C8A96B]/45 bg-[#FAF7F2] dark:bg-[#251D19] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#3B2F2A]/15 dark:border-[#C8A96B]/20">
              <p className="text-sm font-semibold truncate">{previewState.title} — Authenticated Preview</p>
              <button
                type="button"
                onClick={handleClosePreview}
                aria-label="Close preview"
                className="p-1 rounded hover:bg-[#3B2F2A]/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center min-h-[60vh]">
              {previewState.contentType.startsWith('image/') ? (
                <img
                  src={previewState.url}
                  alt={previewState.title}
                  className="max-w-full max-h-[75vh] object-contain"
                />
              ) : (
                <iframe
                  src={previewState.url}
                  title={previewState.title}
                  className="w-full h-[75vh] border-0 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
