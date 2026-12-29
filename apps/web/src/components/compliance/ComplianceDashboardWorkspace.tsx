import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  ArrowUpRight,
  Calendar,
  CheckSquare,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileLock2,
  Globe2,
  History,
  Info,
  Landmark,
  Plus,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  ConfirmDialog,
  EmptyStateCard,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
  type BadgeTone,
} from '../workspace/WorkspacePrimitives.tsx';
import {
  complianceApiClient,
  type ApplicabilityMatchDto,
  type ComplianceAiAssistDto,
  type ComplianceChecklistDto,
  type ComplianceChecklistItemDto,
  type ComplianceCrossPillarDto,
  type ComplianceDeadlineDto,
  type ComplianceDocumentAccessLogDto,
  type ComplianceDocumentDto,
  type ComplianceDocumentVersionDto,
  type ComplianceFilingDto,
  type CompliancePortalDto,
  type ComplianceProfileDto,
  type ComplianceRegulatoryChangeDto,
  type ComplianceRenewalDto,
  type ComplianceRequirementDto,
  type ComplianceStorageStatusDto,
  type ComplianceSummaryDto,
} from '../../services/compliance/complianceApiClient.ts';

type ComplianceTab =
  | 'overview'
  | 'profile'
  | 'registry'
  | 'checklists'
  | 'vault'
  | 'filings'
  | 'changes'
  | 'assistance';

const TABS: readonly { readonly id: ComplianceTab; readonly label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Profile & Applicability' },
  { id: 'registry', label: 'Requirements & Portals' },
  { id: 'checklists', label: 'Checklists' },
  { id: 'vault', label: 'Document Vault & Renewals' },
  { id: 'filings', label: 'Filings & Calendar' },
  { id: 'changes', label: 'Regulatory Changes' },
  { id: 'assistance', label: 'Assistance & AI Helper' },
];

const ENTITY_OPTIONS = [
  'ASPIRING_FOUNDER',
  'SOLE_PROPRIETORSHIP',
  'PARTNERSHIP',
  'LLP',
  'PRIVATE_LIMITED',
  'PUBLIC_LIMITED',
  'OPC',
  'COOPERATIVE',
  'NON_PROFIT',
  'LLC',
  'CORPORATION',
  'OTHER',
] as const;

const TRIGGER_FLAG_OPTIONS = [
  'MSME_ELIGIBILITY',
  'TAXABLE_SUPPLIES',
  'INTER_STATE_TRADE',
  'ECOMMERCE_SELLER',
  'HAS_EMPLOYEES',
  'FOOD_BUSINESS',
  'IMPORTER',
  'EXPORTER',
  'BRAND_OR_IP',
  'STARTUP_INNOVATION',
  'MANUFACTURING',
  'PHYSICAL_PREMISES',
] as const;

function statusTone(status: string): BadgeTone {
  const s = status.toUpperCase();
  if (['VERIFIED', 'COMPLETED', 'ACTIVE', 'ACKNOWLEDGED', 'RENEWED', 'LIKELY_APPLICABLE'].includes(s)) {
    return 'olive';
  }
  if (['OVERDUE', 'HIGH_IMPACT', 'EXPIRED', 'REJECTED'].includes(s)) {
    return 'terracotta';
  }
  if (['DUE_SOON', 'EXPIRING_SOON', 'ACTION_NEEDED', 'CONDITIONAL_CHECK_REQUIRED', 'IN_PROGRESS', 'READY_TO_FILE', 'SUBMITTED_BY_USER'].includes(s)) {
    return 'bronze';
  }
  return 'neutral';
}

export function ComplianceDashboardWorkspace() {
  const { activeBusinessId, activeMembership, emailVerified } = useAuth();
  const [activeTab, setActiveTab] = useState<ComplianceTab>('overview');
  const [countryFilter, setCountryFilter] = useState<string>('IN');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [summary, setSummary] = useState<ComplianceSummaryDto | null>(null);
  const [crossPillar, setCrossPillar] = useState<ComplianceCrossPillarDto | null>(null);
  const [requirements, setRequirements] = useState<ComplianceRequirementDto[]>([]);
  const [portals, setPortals] = useState<CompliancePortalDto[]>([]);
  const [changes, setChanges] = useState<ComplianceRegulatoryChangeDto[]>([]);
  const [profiles, setProfiles] = useState<ComplianceProfileDto[]>([]);
  const [assessmentMatches, setAssessmentMatches] = useState<ApplicabilityMatchDto[]>([]);
  const [assessmentSummary, setAssessmentSummary] = useState<string | null>(null);
  const [checklists, setChecklists] = useState<ComplianceChecklistDto[]>([]);
  const [selectedChecklistId, setSelectedChecklistId] = useState<string | null>(null);
  const [checklistItems, setChecklistItems] = useState<ComplianceChecklistItemDto[]>([]);
  const [documents, setDocuments] = useState<ComplianceDocumentDto[]>([]);
  const [renewals, setRenewals] = useState<ComplianceRenewalDto[]>([]);
  const [filings, setFilings] = useState<ComplianceFilingDto[]>([]);
  const [deadlines, setDeadlines] = useState<ComplianceDeadlineDto[]>([]);
  const [aiResult, setAiResult] = useState<ComplianceAiAssistDto | null>(null);

  const [pendingDeleteDoc, setPendingDeleteDoc] = useState<ComplianceDocumentDto | null>(null);
  const [storageStatus, setStorageStatus] = useState<ComplianceStorageStatusDto | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docRetentionUntil, setDocRetentionUntil] = useState('');
  const [docChangeNote, setDocChangeNote] = useState('');
  const [uploadMode, setUploadMode] = useState<'binary' | 'metadata'>('binary');

  const [inspectedDoc, setInspectedDoc] = useState<ComplianceDocumentDto | null>(null);
  const [docVersions, setDocVersions] = useState<ComplianceDocumentVersionDto[]>([]);
  const [docAccessLogs, setDocAccessLogs] = useState<ComplianceDocumentAccessLogDto[]>([]);
  const [shareRecipientUid, setShareRecipientUid] = useState('');
  const [archiveReason, setArchiveReason] = useState('');
  const [archiveRetentionUntil, setArchiveRetentionUntil] = useState('');
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replaceNote, setReplaceNote] = useState('');
  const [previewState, setPreviewState] = useState<{
    readonly url: string;
    readonly contentType: string;
    readonly title: string;
  } | null>(null);

  // Forms state
  const [businessName, setBusinessName] = useState(activeMembership?.legalName ?? '');
  const [jurisdiction, setJurisdiction] = useState('India — National');
  const [entityType, setEntityType] = useState<string>('PRIVATE_LIMITED');
  const [lifecycleStage, setLifecycleStage] = useState<string>('EARLY_OPERATION');
  const [employeeBand, setEmployeeBand] = useState<string>('MICRO_1_9');
  const [turnoverBand, setTurnoverBand] = useState<string>('UNDER_20L');
  const [selectedFlags, setSelectedFlags] = useState<string[]>(['MSME_ELIGIBILITY']);

  const [newChecklistTitle, setNewChecklistTitle] = useState('India Compliance Starter Checklist');
  const [includeConditional, setIncludeConditional] = useState(true);
  const [newItemTitle, setNewItemTitle] = useState('');

  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('INCORPORATION');
  const [docFileName, setDocFileName] = useState('');
  const [docMimeType, setDocMimeType] = useState('application/pdf');
  const [docSizeKb, setDocSizeKb] = useState('250');
  const [docExpiryDate, setDocExpiryDate] = useState('');
  const [docVisibility, setDocVisibility] = useState<'PRIVATE' | 'BUSINESS_MEMBERS'>('PRIVATE');

  const [renewalTitle, setRenewalTitle] = useState('');
  const [renewalExpiryDate, setRenewalExpiryDate] = useState('');
  const [renewalLeadDays, setRenewalLeadDays] = useState('30');

  const [filingTitle, setFilingTitle] = useState('');
  const [filingAuthority, setFilingAuthority] = useState('');
  const [filingPortalUrl, setFilingPortalUrl] = useState('https://www.mca.gov.in/');
  const [filingDueDate, setFilingDueDate] = useState('');
  const [filingRef, setFilingRef] = useState('');

  const [deadlineTitle, setDeadlineTitle] = useState('');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadlineCategory, setDeadlineCategory] = useState('FILING');

  const [aiPrompt, setAiPrompt] = useState('');

  const loadAll = useCallback(async () => {
    if (!emailVerified) return;
    setBusy(true);
    setError(null);
    try {
      const cc = countryFilter === 'ALL' ? undefined : countryFilter;
      const [
        sumRes,
        xpRes,
        reqRes,
        prtRes,
        chgRes,
        profRes,
        chkRes,
        docRes,
        renRes,
        filRes,
        ddlRes,
        storageRes,
      ] = await Promise.all([
        complianceApiClient.getSummary(cc),
        complianceApiClient.getCrossPillar(),
        complianceApiClient.listRequirements(cc),
        complianceApiClient.listPortals(cc),
        complianceApiClient.listRegulatoryChanges(cc),
        complianceApiClient.listProfiles(),
        complianceApiClient.listChecklists(),
        complianceApiClient.listDocuments(),
        complianceApiClient.listRenewals(),
        complianceApiClient.listFilings(),
        complianceApiClient.listDeadlines(),
        complianceApiClient.getStorageStatus().catch(() => null),
      ]);
      setSummary(sumRes);
      setCrossPillar(xpRes);
      setRequirements(reqRes);
      setPortals(prtRes);
      setChanges(chgRes);
      setProfiles(profRes);
      setChecklists(chkRes);
      setDocuments(docRes);
      setRenewals(renRes);
      setFilings(filRes);
      setDeadlines(ddlRes);
      setStorageStatus(storageRes);
      if (chkRes.length > 0 && !selectedChecklistId) {
        setSelectedChecklistId(chkRes[0].checklistId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load compliance workspace data.');
    } finally {
      setBusy(false);
    }
  }, [countryFilter, emailVerified, selectedChecklistId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedChecklistId || !emailVerified) {
      setChecklistItems([]);
      return;
    }
    void complianceApiClient
      .listChecklistItems(selectedChecklistId)
      .then(setChecklistItems)
      .catch(() => setChecklistItems([]));
  }, [selectedChecklistId, emailVerified]);

  const toggleFlag = (flag: string) => {
    setSelectedFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag],
    );
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await complianceApiClient.saveProfile({
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        businessName: businessName.trim() || 'My Business Venture',
        countryCode: countryFilter === 'ALL' ? 'IN' : countryFilter,
        jurisdiction: jurisdiction.trim() || 'National',
        entityType,
        lifecycleStage,
        employeeBand,
        annualTurnoverBand: turnoverBand,
        currencyCode: countryFilter === 'US' ? 'USD' : countryFilter === 'GB' ? 'GBP' : countryFilter === 'SG' ? 'SGD' : 'INR',
        flags: selectedFlags,
      });
      setNotice(`Compliance profile saved for ${saved.businessName}.`);
      const assessed = await complianceApiClient.runAssessment(saved.profileId);
      setAssessmentMatches([...assessed.matches]);
      setAssessmentSummary(assessed.assessment.summary);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save compliance profile.');
    } finally {
      setBusy(false);
    }
  };

  const handleAssessProfile = async (profileId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await complianceApiClient.runAssessment(profileId);
      setAssessmentMatches([...res.matches]);
      setAssessmentSummary(res.assessment.summary);
      setNotice('Applicability evaluation refreshed from official registry rules.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate applicability.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateChecklist = async (e: FormEvent) => {
    e.preventDefault();
    const activeProfile = profiles[0];
    if (!activeProfile) {
      setError('Create a compliance profile first before generating a checklist.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await complianceApiClient.createChecklist({
        profileId: activeProfile.profileId,
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        title: newChecklistTitle.trim(),
        countryCode: activeProfile.countryCode,
        includeConditional,
      });
      setSelectedChecklistId(created.checklist.checklistId);
      setNotice(`Created checklist "${created.checklist.title}" with ${created.items.length} items.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate compliance checklist.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddChecklistItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedChecklistId || !newItemTitle.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await complianceApiClient.addChecklistItem(selectedChecklistId, {
        title: newItemTitle.trim(),
        priority: 'MEDIUM',
      });
      setNewItemTitle('');
      setChecklistItems((prev) => [...prev, res.item]);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add checklist item.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleItemStatus = async (item: ComplianceChecklistItemDto) => {
    const nextStatus = item.status === 'COMPLETED' ? 'IN_PROGRESS' : 'COMPLETED';
    setBusy(true);
    setError(null);
    try {
      const res = await complianceApiClient.updateChecklistItem(item.checklistId, item.itemId, {
        status: nextStatus,
      });
      setChecklistItems((prev) =>
        prev.map((row) => (row.itemId === item.itemId ? res.item : row)),
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update checklist item.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateDocument = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (uploadMode === 'binary') {
        if (!selectedFile) {
          throw new Error('Select a file (PDF, PNG, JPEG, WebP, CSV, TXT, DOCX, or XLSX) to upload.');
        }
        if (selectedFile.size > 10 * 1024 * 1024) {
          throw new Error('File exceeds the 10 MB secure upload limit.');
        }
        const res = await complianceApiClient.uploadDocumentDirect(selectedFile, {
          ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
          title: docTitle.trim(),
          category: docCategory,
          mimeType: selectedFile.type || docMimeType,
          visibility: docVisibility,
          ...(docExpiryDate ? { expiryDate: docExpiryDate } : {}),
          ...(docRetentionUntil ? { retentionUntil: docRetentionUntil } : {}),
          ...(docChangeNote.trim() ? { changeNote: docChangeNote.trim() } : {}),
        });
        setSelectedFile(null);
        setDocChangeNote('');
        setDocRetentionUntil('');
        setNotice(`Uploaded "${res.document.title}" (v${res.version.versionNumber}) securely via direct storage transfer.`);
      } else {
        const bytes = Math.max(1024, Math.round(Number(docSizeKb || 1) * 1024));
        await complianceApiClient.createDocument({
          ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
          title: docTitle.trim(),
          category: docCategory,
          fileName: docFileName.trim(),
          mimeType: docMimeType,
          fileSizeBytes: bytes,
          visibility: docVisibility,
          ...(docExpiryDate ? { expiryDate: docExpiryDate } : {}),
        });
        setNotice('Document metadata stored privately in your compliance vault.');
      }
      setDocTitle('');
      setDocFileName('');
      setDocExpiryDate('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not store document.');
    } finally {
      setBusy(false);
    }
  };

  const handleInspectDocument = async (doc: ComplianceDocumentDto) => {
    setInspectedDoc(doc);
    setBusy(true);
    setError(null);
    try {
      const [vers, logs] = await Promise.all([
        complianceApiClient.listDocumentVersions(doc.docId),
        complianceApiClient.listDocumentAccessLogs(doc.docId),
      ]);
      setDocVersions(vers);
      setDocAccessLogs(logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load document history.');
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

  const handleReplaceVersion = async (e: FormEvent) => {
    e.preventDefault();
    if (!inspectedDoc || !replaceFile) return;
    setBusy(true);
    setError(null);
    try {
      if (replaceFile.size > 10 * 1024 * 1024) {
        throw new Error('Replacement file exceeds the 10 MB upload limit.');
      }
      const res = await complianceApiClient.replaceDocumentVersionDirect(
        inspectedDoc.docId,
        replaceFile,
        {
          mimeType: replaceFile.type || inspectedDoc.mimeType,
          ...(replaceNote.trim() ? { changeNote: replaceNote.trim() } : {}),
        },
      );
      setReplaceFile(null);
      setReplaceNote('');
      setInspectedDoc(res.document);
      setNotice(`Uploaded replacement version v${res.version.versionNumber}. Earlier versions are retained.`);
      await handleInspectDocument(res.document);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload replacement version.');
    } finally {
      setBusy(false);
    }
  };

  const handleShareDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!inspectedDoc || !shareRecipientUid.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await complianceApiClient.shareDocument(
        inspectedDoc.docId,
        shareRecipientUid.trim(),
      );
      setShareRecipientUid('');
      setInspectedDoc(updated);
      setNotice('Authorised recipient added.');
      await handleInspectDocument(updated);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not share document.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeShare = async (docId: string, recipientUid: string) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await complianceApiClient.revokeDocumentShare(docId, recipientUid);
      setInspectedDoc(updated);
      setNotice('Recipient access revoked.');
      await handleInspectDocument(updated);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke access.');
    } finally {
      setBusy(false);
    }
  };

  const handleArchiveDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!inspectedDoc || archiveReason.trim().length < 3) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await complianceApiClient.archiveDocument(
        inspectedDoc.docId,
        archiveReason.trim(),
        archiveRetentionUntil || undefined,
      );
      setArchiveReason('');
      setArchiveRetentionUntil('');
      setInspectedDoc(updated);
      setNotice('Document archived with historical versions preserved.');
      await handleInspectDocument(updated);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not archive document.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteDocument = async () => {
    if (!pendingDeleteDoc) return;
    setBusy(true);
    setError(null);
    try {
      await complianceApiClient.deleteDocument(pendingDeleteDoc.docId);
      if (inspectedDoc?.docId === pendingDeleteDoc.docId) setInspectedDoc(null);
      setPendingDeleteDoc(null);
      setNotice('Document removed from vault.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRenewal = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await complianceApiClient.createRenewal({
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        title: renewalTitle.trim(),
        expiryDate: renewalExpiryDate,
        reminderDaysBefore: Number(renewalLeadDays || 30),
      });
      setRenewalTitle('');
      setRenewalExpiryDate('');
      setNotice('Renewal reminder scheduled.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not schedule renewal reminder.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateFiling = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await complianceApiClient.createFiling({
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        title: filingTitle.trim(),
        authorityName: filingAuthority.trim(),
        ...(filingPortalUrl.trim() ? { portalUrl: filingPortalUrl.trim() } : {}),
        ...(filingDueDate ? { dueDate: filingDueDate } : {}),
        ...(filingRef.trim() ? { referenceNumber: filingRef.trim() } : {}),
        status: filingRef.trim() ? 'SUBMITTED_BY_USER' : 'PREPARING',
      });
      setFilingTitle('');
      setFilingAuthority('');
      setFilingRef('');
      setFilingDueDate('');
      setNotice('Filing tracker entry recorded (authority verification remains separate).');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create filing record.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateDeadline = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await complianceApiClient.createDeadline({
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        title: deadlineTitle.trim(),
        dueDate: deadlineDate,
        category: deadlineCategory,
      });
      setDeadlineTitle('');
      setDeadlineDate('');
      setNotice('Compliance deadline added to calendar.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create deadline.');
    } finally {
      setBusy(false);
    }
  };

  const handleAskAiHelper = async (e: FormEvent) => {
    e.preventDefault();
    if (aiPrompt.trim().length < 5) {
      setError('Enter at least 5 characters describing your compliance preparation question.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await complianceApiClient.askAiHelper({
        prompt: aiPrompt.trim(),
        countryCode: countryFilter === 'ALL' ? 'IN' : countryFilter,
      });
      setAiResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not prepare compliance helper guide.');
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

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Phase 11 · Global Regulatory Intelligence"
        title="Paperwork & Compliance Intelligence"
        subtitle="Jurisdiction-aware applicability checks, verified official government portals, compliance checklists, private document vault metadata, renewals, filings, and calendar tracking."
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
        <div className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0] flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-xs text-[#3F4D36] dark:text-[#C5D8B7]">
          {notice}
        </div>
      )}

      <TabStrip
        tabs={TABS}
        active={activeTab}
        onChange={setActiveTab}
        ariaLabel="Compliance Intelligence Sections"
      />

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Profiles', value: summary?.profilesCount ?? 0, icon: Landmark },
              { label: 'Checklist Progress', value: `${summary?.checklistCompletionPercent ?? 0}%`, icon: CheckSquare },
              { label: 'Private Vault Docs', value: summary?.documentsCount ?? 0, icon: FileLock2 },
              { label: 'Active Filings', value: summary?.activeFilingsCount ?? 0, icon: FileCheck2 },
              { label: 'Renewals Due/Overdue', value: summary?.expiringSoonCount ?? 0, icon: AlertTriangle },
              { label: 'Overdue Deadlines', value: summary?.overdueDeadlinesCount ?? 0, icon: Calendar },
              { label: 'Verified Requirements', value: summary?.activeRequirementsCount ?? 0, icon: Globe2 },
              { label: 'Official Portals', value: summary?.activePortalsCount ?? 0, icon: ExternalLink },
            ].map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-xs text-[#7D622D] dark:text-[#C8A96B]">
                  <span>{label}</span>
                  <Icon className="h-4 w-4" />
                </div>
                <p className="text-2xl font-mono-tabular font-semibold">{value}</p>
              </div>
            ))}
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
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-4"
          >
            <h2 className="text-base font-semibold">Business Compliance Profile</h2>
            <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
              Declared profile inputs are tagged as <strong>USER_DECLARATION</strong> and drive deterministic applicability checks.
            </p>
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium">Business / Venture Name</span>
                <input
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g., Sahyadri Foods Pvt Ltd"
                  className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-sm"
                />
              </label>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Jurisdiction / State</span>
                  <input
                    required
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                    placeholder="e.g., Maharashtra, India"
                    className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Entity Type</span>
                  <select
                    value={entityType}
                    onChange={(e) => setEntityType(e.target.value)}
                    className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-3 py-2 text-sm"
                  >
                    {ENTITY_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Lifecycle Stage</span>
                  <select
                    value={lifecycleStage}
                    onChange={(e) => setLifecycleStage(e.target.value)}
                    className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                  >
                    <option value="PRE_REGISTRATION">Pre-registration</option>
                    <option value="EARLY_OPERATION">Early operation</option>
                    <option value="GROWTH">Growth</option>
                    <option value="ESTABLISHED">Established</option>
                    <option value="WINDING_DOWN">Winding down</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Team Size</span>
                  <select
                    value={employeeBand}
                    onChange={(e) => setEmployeeBand(e.target.value)}
                    className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                  >
                    <option value="SOLO">Solo founder</option>
                    <option value="MICRO_1_9">1–9 staff</option>
                    <option value="SMALL_10_49">10–49 staff</option>
                    <option value="MEDIUM_50_249">50–249 staff</option>
                    <option value="LARGE_250_PLUS">250+ staff</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Turnover Band</span>
                  <select
                    value={turnoverBand}
                    onChange={(e) => setTurnoverBand(e.target.value)}
                    className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                  >
                    <option value="PRE_REVENUE">Pre-revenue</option>
                    <option value="UNDER_20L">Under ₹20L</option>
                    <option value="BETWEEN_20L_40L">₹20L–₹40L</option>
                    <option value="BETWEEN_40L_1CR">₹40L–₹1Cr</option>
                    <option value="BETWEEN_1CR_5CR">₹1Cr–₹5Cr</option>
                    <option value="OVER_25CR">Over ₹25Cr</option>
                    <option value="OTHER_CURRENCY">Non-INR currency</option>
                  </select>
                </label>
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-medium">Activity Trigger Flags</span>
                <div className="flex flex-wrap gap-1.5">
                  {TRIGGER_FLAG_OPTIONS.map((flag) => {
                    const active = selectedFlags.includes(flag);
                    return (
                      <button
                        key={flag}
                        type="button"
                        onClick={() => toggleFlag(flag)}
                        className={`rounded-[4px] border px-2 py-1 text-[11px] font-mono-tabular cursor-pointer ${
                          active
                            ? 'bg-[#3B2F2A] text-[#FAF7F2] border-[#3B2F2A] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                            : 'border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20'
                        }`}
                      >
                        {flag.replace(/_/g, ' ')}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              Save Profile &amp; Run Applicability Check
            </button>
          </form>

          <div className="space-y-4">
            <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3">
              <h2 className="text-base font-semibold">Saved Profiles ({profiles.length})</h2>
              {profiles.length === 0 ? (
                <p className="text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                  No profiles yet. Save your business profile to run a deterministic applicability check.
                </p>
              ) : (
                profiles.map((p) => (
                  <div
                    key={p.profileId}
                    className="rounded-[4px] border border-[#C8A96B]/30 p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold">{p.businessName}</p>
                      <p className="text-xs text-[#7D622D] dark:text-[#C8A96B]">
                        {p.countryCode} · {p.jurisdiction} · {p.entityType.replace(/_/g, ' ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleAssessProfile(p.profileId)}
                      className="rounded-[4px] border border-[#C8A96B]/50 px-3 py-1 text-xs font-medium cursor-pointer hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E]"
                    >
                      Run Assessment
                    </button>
                  </div>
                ))
              )}
            </div>

            {assessmentSummary && (
              <div className="rounded-[6px] border border-[#C8A96B]/35 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3">
                <h3 className="text-sm font-semibold">Latest Applicability Output</h3>
                <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">{assessmentSummary}</p>
                <div className="space-y-2.5 max-h-96 overflow-y-auto">
                  {assessmentMatches.map((m) => (
                    <div key={m.requirementId} className="rounded-[4px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/15 p-3 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold">{m.title}</p>
                        <StatusBadge label={m.applicability} tone={statusTone(m.applicability)} />
                      </div>
                      <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">{m.authorityName}</p>
                      <ul className="list-disc pl-4 text-[11px] text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78 space-y-0.5">
                        {m.rationale.map((r, idx) => (
                          <li key={idx}>{r}</li>
                        ))}
                      </ul>
                      <a
                        href={m.officialSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                      >
                        Verify on Official Portal <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'registry' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Canonical Requirements ({requirements.length})</h2>
            {requirements.length === 0 ? (
              <EmptyStateCard
                icon={<Globe2 className="h-5 w-5" />}
                title="No Requirements Seeded"
                description="No curated requirements match the selected country filter yet. Select India (IN) or All Jurisdictions."
              />
            ) : (
              requirements.map((req) => (
                <div
                  key={req.requirementId}
                  className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{req.title}</p>
                      <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                        {req.countryCode} · {req.authorityName}
                      </p>
                    </div>
                    <StatusBadge label={req.verificationStatus} tone={statusTone(req.verificationStatus)} />
                  </div>
                  <p className="text-xs leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                    {req.summary}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <span className="font-mono-tabular text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65">
                      Verified: {req.lastVerifiedDate} · {req.provenanceType}
                    </span>
                    <a
                      href={req.officialSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                    >
                      Official Source <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-semibold">Government Portal Directory ({portals.length})</h2>
            {portals.map((prt) => (
              <div
                key={prt.portalId}
                className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{prt.name}</p>
                    <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                      {prt.countryCode} · {prt.jurisdictionScope}
                    </p>
                  </div>
                  <StatusBadge label={prt.category} tone="neutral" />
                </div>
                <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">{prt.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                  <span className="font-mono-tabular text-[#3B2F2A]/65 dark:text-[#F2E8D6]/65">
                    Checked: {prt.lastVerifiedDate}
                  </span>
                  <a
                    href={prt.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                  >
                    Open Official HTTPS Portal <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'checklists' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="space-y-4">
            <form
              onSubmit={handleCreateChecklist}
              className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-3"
            >
              <h2 className="text-sm font-semibold">Generate Checklist from Profile</h2>
              <input
                required
                value={newChecklistTitle}
                onChange={(e) => setNewChecklistTitle(e.target.value)}
                placeholder="Checklist title"
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
              />
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={includeConditional}
                  onChange={(e) => setIncludeConditional(e.target.checked)}
                />
                Include conditional items requiring threshold verification
              </label>
              <button
                type="submit"
                disabled={busy || profiles.length === 0}
                className="w-full rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Create Checklist
              </button>
            </form>

            <div className="space-y-2">
              {checklists.map((c) => {
                const pct = c.totalItems > 0 ? Math.round((c.completedItems / c.totalItems) * 100) : 0;
                const active = c.checklistId === selectedChecklistId;
                return (
                  <button
                    key={c.checklistId}
                    type="button"
                    onClick={() => setSelectedChecklistId(c.checklistId)}
                    className={`w-full text-left rounded-[6px] border p-3.5 cursor-pointer space-y-1.5 ${
                      active
                        ? 'border-[#7D622D] bg-[#F2E8D6]/70 dark:bg-[#3B221E]'
                        : 'border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{c.title}</span>
                      <StatusBadge label={c.status} tone={statusTone(c.status)} />
                    </div>
                    <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                      {c.completedItems}/{c.totalItems} complete ({pct}%)
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-2 rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-4">
            <h2 className="text-base font-semibold">Checklist Tasks</h2>
            {!selectedChecklistId ? (
              <EmptyStateCard
                icon={<CheckSquare className="h-5 w-5" />}
                title="No Checklist Selected"
                description="Save a compliance profile and generate a checklist to start tracking tasks."
              />
            ) : (
              <>
                <form onSubmit={handleAddChecklistItem} className="flex gap-2">
                  <input
                    value={newItemTitle}
                    onChange={(e) => setNewItemTitle(e.target.value)}
                    placeholder="Add custom preparation item..."
                    className="flex-1 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy || !newItemTitle.trim()}
                    className="inline-flex items-center gap-1 rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </form>
                <div className="space-y-2">
                  {checklistItems.map((item) => (
                    <div
                      key={item.itemId}
                      className="rounded-[4px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/15 p-3 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="text-sm font-medium">{item.title}</p>
                        {item.notes && (
                          <p className="text-[11px] text-[#3B2F2A]/72 dark:text-[#F2E8D6]/72 break-words">
                            {item.notes}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleItemStatus(item)}
                        className="shrink-0 cursor-pointer"
                      >
                        <StatusBadge label={item.status} tone={statusTone(item.status)} />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === 'vault' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            {storageStatus && (() => {
              const needsAttention =
                !storageStatus.configured ||
                storageStatus.liveProbeStatus === 'NOT_CONFIGURED' ||
                storageStatus.liveProbeStatus === 'AUTH_FAILED' ||
                storageStatus.liveProbeStatus === 'BUCKET_NOT_PROVISIONED' ||
                storageStatus.liveProbeStatus === 'UNREACHABLE' ||
                storageStatus.ticketSigningConfigured === false;
              const statusLabel = storageStatus.connectivityStatus ?? storageStatus.liveProbeStatus;
              return (
                <div
                  className={`rounded-[6px] border px-4 py-3 text-xs space-y-1 ${
                    needsAttention
                      ? 'border-[#9E4C3C]/40 bg-[#B45B4A]/10 text-[#8C3F31] dark:text-[#F0ADA0]'
                      : 'border-[#5A6B4F]/40 bg-[#5A6B4F]/10 text-[#3F4D36] dark:text-[#C5D8B7]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                    <span>Secure Storage Provider: {storageStatus.provider}</span>
                    <StatusBadge
                      label={statusLabel}
                      tone={needsAttention ? 'terracotta' : 'olive'}
                    />
                  </div>
                  <p className="font-mono-tabular text-[11px] opacity-85">
                    Bucket: {storageStatus.bucket || 'Not configured'}
                    {storageStatus.region ? ` (${storageStatus.region})` : ''} · Direct transfer up to 10 MB · Credentials:{' '}
                    {storageStatus.credentialsConfigured === false ? 'NOT CONFIGURED' : storageStatus.configured ? 'CONFIGURED' : 'NOT CONFIGURED'} · Ticket signing:{' '}
                    {storageStatus.ticketSigningConfigured ? 'CONFIGURED' : 'NOT CONFIGURED'} · Private-by-default
                  </p>
                  <p className="text-[11px] leading-relaxed">{storageStatus.notes}</p>
                </div>
              );
            })()}

            <form
              onSubmit={handleCreateDocument}
              className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Private Document Vault</h2>
                <div className="inline-flex rounded-[4px] border border-[#C8A96B]/40 overflow-hidden text-[11px]">
                  <button
                    type="button"
                    onClick={() => setUploadMode('binary')}
                    className={`px-2.5 py-1 cursor-pointer ${
                      uploadMode === 'binary'
                        ? 'bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                        : ''
                    }`}
                  >
                    Upload File
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadMode('metadata')}
                    className={`px-2.5 py-1 cursor-pointer ${
                      uploadMode === 'metadata'
                        ? 'bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                        : ''
                    }`}
                  >
                    Metadata Only
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                {uploadMode === 'binary'
                  ? 'Files are validated by content signature and stored under private, server-controlled versioned paths (PDF, PNG, JPEG, WebP, CSV, TXT, DOCX, XLSX · max 10 MB). No public URLs are issued.'
                  : 'Records private non-binary metadata and expiry dates only.'}
              </p>
              <input
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Document title (e.g., Certificate of Incorporation)"
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
              />
              {uploadMode === 'binary' ? (
                <div className="space-y-2">
                  <label className="flex items-center justify-between gap-2 rounded-[4px] border border-dashed border-[#C8A96B]/60 px-3 py-2.5 text-xs cursor-pointer hover:bg-[#F2E8D6]/40 dark:hover:bg-[#3B221E]/40">
                    <span className="inline-flex items-center gap-2 truncate">
                      <Upload className="h-3.5 w-3.5 shrink-0 text-[#7D622D] dark:text-[#C8A96B]" />
                      {selectedFile
                        ? `${selectedFile.name} (${Math.max(1, Math.round(selectedFile.size / 1024))} KB)`
                        : 'Choose PDF, image, CSV, TXT, DOCX, or XLSX file (max 10 MB)'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.txt,.docx,.xlsx"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input
                      value={docChangeNote}
                      onChange={(e) => setDocChangeNote(e.target.value)}
                      placeholder="Version note (optional)"
                      className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                    />
                    <input
                      type="date"
                      value={docRetentionUntil}
                      onChange={(e) => setDocRetentionUntil(e.target.value)}
                      aria-label="Retention hold until"
                      title="Optional retention hold prevents deletion before this date"
                      className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid sm:grid-cols-3 gap-2">
                  <input
                    required
                    value={docFileName}
                    onChange={(e) => setDocFileName(e.target.value)}
                    placeholder="Base filename (coi.pdf)"
                    className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                  />
                  <select
                    value={docMimeType}
                    onChange={(e) => setDocMimeType(e.target.value)}
                    className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2 py-2 text-xs"
                  >
                    <option value="application/pdf">PDF</option>
                    <option value="image/png">PNG</option>
                    <option value="image/jpeg">JPEG</option>
                    <option value="text/csv">CSV</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={51200}
                    value={docSizeKb}
                    onChange={(e) => setDocSizeKb(e.target.value)}
                    placeholder="Size (KB)"
                    className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                  />
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-2">
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value)}
                  className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                >
                  {['INCORPORATION', 'TAX', 'LICENCE', 'IDENTITY', 'FINANCIAL', 'LABOUR', 'TRADE', 'CONTRACT', 'COMPLIANCE_PROOF', 'OTHER'].map((c) => (
                    <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={docExpiryDate}
                  onChange={(e) => setDocExpiryDate(e.target.value)}
                  aria-label="Document expiry date"
                  className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-2 text-xs"
                />
              </div>
              <select
                value={docVisibility}
                onChange={(e) => setDocVisibility(e.target.value as 'PRIVATE' | 'BUSINESS_MEMBERS')}
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
              >
                <option value="PRIVATE">Private (Owner Only — Default)</option>
                <option value="BUSINESS_MEMBERS">Active Business Members Only</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {uploadMode === 'binary' ? <Upload className="h-3.5 w-3.5" /> : <FileLock2 className="h-3.5 w-3.5" />}
                {uploadMode === 'binary' ? 'Upload Secure Document' : 'Save Metadata Record'}
              </button>
            </form>

            <div className="space-y-2">
              {documents.map((doc) => {
                const hasBinary =
                  doc.storageProvider === 'BACKBLAZE_B2_S3' ||
                  doc.storageProvider === 'FIREBASE_STORAGE_REST';
                const canPreview =
                  hasBinary &&
                  ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(doc.mimeType);
                return (
                  <div
                    key={doc.docId}
                    className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-semibold truncate">{doc.title}</p>
                          <StatusBadge label={doc.status} tone={statusTone(doc.status)} />
                          {doc.currentVersion && (
                            <span className="text-[10px] font-mono-tabular px-1.5 py-0.5 rounded bg-[#C8A96B]/20 text-[#7D622D] dark:text-[#C8A96B]">
                              v{doc.currentVersion}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B] truncate">
                          {doc.fileName} · {hasBinary ? 'BINARY VAULT' : 'METADATA ONLY'} · {doc.visibility}
                          {doc.expiryDate ? ` · Exp: ${doc.expiryDate}` : ''}
                          {doc.retentionHold && doc.retentionUntil ? ` · Retained until ${doc.retentionUntil}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${doc.title}`}
                        onClick={() => setPendingDeleteDoc(doc)}
                        className="p-1.5 rounded-[4px] text-[#8C3F31] hover:bg-[#B45B4A]/10 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {hasBinary && (
                        <button
                          type="button"
                          onClick={() => void handleDownloadDocument(doc)}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#C8A96B]/45 px-2 py-1 text-[11px] hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E] cursor-pointer"
                        >
                          <Download className="h-3 w-3" /> Download
                        </button>
                      )}
                      {canPreview && (
                        <button
                          type="button"
                          onClick={() => void handlePreviewDocument(doc)}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#C8A96B]/45 px-2 py-1 text-[11px] hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E] cursor-pointer"
                        >
                          <Eye className="h-3 w-3" /> Preview
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleInspectDocument(doc)}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 px-2 py-1 text-[11px] hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E] cursor-pointer"
                      >
                        <History className="h-3 w-3" /> Manage / Versions
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {inspectedDoc && (
              <div className="rounded-[6px] border border-[#C8A96B]/50 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">{inspectedDoc.title} — Lifecycle &amp; Access</h3>
                    <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                      {inspectedDoc.storageObjectPath ?? 'Metadata only (no binary object)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close document details"
                    onClick={() => setInspectedDoc(null)}
                    className="p-1 rounded hover:bg-[#3B2F2A]/10 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Upload New Version */}
                <form onSubmit={handleReplaceVersion} className="space-y-2 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pt-3">
                  <p className="text-xs font-semibold inline-flex items-center gap-1.5">
                    <Upload className="h-3.5 w-3.5" /> Replace with New Version (Retains Prior History)
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.txt,.docx,.xlsx"
                      onChange={(e) => setReplaceFile(e.target.files?.[0] ?? null)}
                      className="text-[11px]"
                    />
                    <input
                      value={replaceNote}
                      onChange={(e) => setReplaceNote(e.target.value)}
                      placeholder="Replacement note"
                      className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !replaceFile}
                    className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Upload New Version
                  </button>
                </form>

                {/* Explicit Recipient Sharing */}
                <div className="space-y-2 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pt-3">
                  <p className="text-xs font-semibold inline-flex items-center gap-1.5">
                    <Share2 className="h-3.5 w-3.5" /> Authorised Recipients
                  </p>
                  <form onSubmit={handleShareDoc} className="flex gap-2">
                    <input
                      value={shareRecipientUid}
                      onChange={(e) => setShareRecipientUid(e.target.value)}
                      placeholder="Recipient Firebase UID"
                      className="flex-1 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy || !shareRecipientUid.trim()}
                      className="rounded-[4px] border border-[#C8A96B]/50 px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      Grant Access
                    </button>
                  </form>
                  {(inspectedDoc.sharedWithUids ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {(inspectedDoc.sharedWithUids ?? []).map((uid) => (
                        <span
                          key={uid}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#C8A96B]/35 px-2 py-0.5 text-[11px] font-mono-tabular"
                        >
                          {uid}
                          <button
                            type="button"
                            onClick={() => void handleRevokeShare(inspectedDoc.docId, uid)}
                            className="text-[#8C3F31] cursor-pointer"
                            aria-label={`Revoke access for ${uid}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Archive & Retention */}
                <form onSubmit={handleArchiveDoc} className="space-y-2 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pt-3">
                  <p className="text-xs font-semibold inline-flex items-center gap-1.5">
                    <Archive className="h-3.5 w-3.5" /> Archive Document (Preserves Versions)
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input
                      value={archiveReason}
                      onChange={(e) => setArchiveReason(e.target.value)}
                      placeholder="Archive reason"
                      className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="date"
                      value={archiveRetentionUntil}
                      onChange={(e) => setArchiveRetentionUntil(e.target.value)}
                      aria-label="Archive retention date"
                      className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || archiveReason.trim().length < 3}
                    className="rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#F2E8D6]/25 px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    Archive Record
                  </button>
                </form>

                {/* Version History */}
                <div className="space-y-1.5 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pt-3">
                  <p className="text-xs font-semibold">Version History ({docVersions.length})</p>
                  {docVersions.length === 0 ? (
                    <p className="text-[11px] opacity-70">No binary versions uploaded yet.</p>
                  ) : (
                    docVersions.map((v) => (
                      <div key={v.versionId} className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular py-1">
                        <span className="truncate">
                          v{v.versionNumber} · {v.fileName} · {Math.max(1, Math.round(v.fileSizeBytes / 1024))} KB
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDownloadDocument(inspectedDoc, v.versionNumber)}
                          className="underline text-[#7D622D] dark:text-[#C8A96B] cursor-pointer shrink-0"
                        >
                          Download
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Access History */}
                <div className="space-y-1.5 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pt-3">
                  <p className="text-xs font-semibold">Access History ({docAccessLogs.length})</p>
                  {docAccessLogs.length === 0 ? (
                    <p className="text-[11px] opacity-70">No recorded access events yet.</p>
                  ) : (
                    <div className="max-h-36 overflow-y-auto space-y-1">
                      {docAccessLogs.map((log) => (
                        <p key={log.accessId} className="text-[11px] opacity-80">
                          <span className="font-mono-tabular font-semibold">{log.action}</span>: {log.summary}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <form
              onSubmit={handleCreateRenewal}
              className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3"
            >
              <h2 className="text-base font-semibold">Expiry &amp; Renewal Reminders</h2>
              <input
                required
                value={renewalTitle}
                onChange={(e) => setRenewalTitle(e.target.value)}
                placeholder="Licence or document renewal title"
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="date"
                  value={renewalExpiryDate}
                  onChange={(e) => setRenewalExpiryDate(e.target.value)}
                  className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-2 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={renewalLeadDays}
                  onChange={(e) => setRenewalLeadDays(e.target.value)}
                  placeholder="Lead days"
                  className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Track Renewal
              </button>
            </form>

            <div className="space-y-2">
              {renewals.map((r) => (
                <div
                  key={r.renewalId}
                  className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-3.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-semibold">{r.title}</p>
                    <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                      Expiry: {r.expiryDate} · Reminder: {r.reminderDaysBefore}d before
                    </p>
                  </div>
                  <StatusBadge label={r.status} tone={statusTone(r.status)} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'filings' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <form
              onSubmit={handleCreateFiling}
              className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3"
            >
              <h2 className="text-base font-semibold">Filing &amp; Application Tracker</h2>
              <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                User-entered filing references are labeled <strong>USER_RECORDED_REF</strong> and never impersonate government verification.
              </p>
              <input
                required
                value={filingTitle}
                onChange={(e) => setFilingTitle(e.target.value)}
                placeholder="Filing title (e.g., Annual Return)"
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
              />
              <input
                required
                value={filingAuthority}
                onChange={(e) => setFilingAuthority(e.target.value)}
                placeholder="Authority name (e.g., MCA / GSTN)"
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
              />
              <input
                value={filingPortalUrl}
                onChange={(e) => setFilingPortalUrl(e.target.value)}
                placeholder="Official HTTPS portal URL"
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={filingDueDate}
                  onChange={(e) => setFilingDueDate(e.target.value)}
                  className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-2 text-xs"
                />
                <input
                  value={filingRef}
                  onChange={(e) => setFilingRef(e.target.value)}
                  placeholder="Optional reference / SRN"
                  className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Record Filing Entry
              </button>
            </form>

            <div className="space-y-2">
              {filings.map((f) => (
                <div
                  key={f.filingId}
                  className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{f.title}</p>
                    <StatusBadge label={f.status} tone={statusTone(f.status)} />
                  </div>
                  <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                    {f.authorityName} {f.dueDate ? `· Due: ${f.dueDate}` : ''}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <StatusBadge label={f.authorityVerificationStatus} tone="neutral" />
                    {f.portalUrl && (
                      <a
                        href={f.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                      >
                        Portal <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <form
              onSubmit={handleCreateDeadline}
              className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Compliance Calendar</h2>
                <button
                  type="button"
                  onClick={() => void complianceApiClient.downloadCalendarIcs()}
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C8A96B]/50 px-3 py-1 text-xs font-medium cursor-pointer hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E]"
                >
                  <Download className="h-3.5 w-3.5" /> Export .ics
                </button>
              </div>
              <input
                required
                value={deadlineTitle}
                onChange={(e) => setDeadlineTitle(e.target.value)}
                placeholder="Deadline label"
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="date"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-2 text-xs"
                />
                <select
                  value={deadlineCategory}
                  onChange={(e) => setDeadlineCategory(e.target.value)}
                  className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                >
                  {['FILING', 'RENEWAL', 'LICENCE', 'TAX', 'LABOUR', 'GOVERNANCE', 'OTHER'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Add Deadline
              </button>
            </form>

            <div className="space-y-2">
              {deadlines.map((d) => (
                <div
                  key={d.deadlineId}
                  className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-3.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-semibold">{d.title}</p>
                    <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                      {d.dueDate} · {d.category} · {d.provenanceType}
                    </p>
                  </div>
                  <StatusBadge label={d.status} tone={statusTone(d.status)} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'changes' && (
        <div className="space-y-3">
          {changes.length === 0 ? (
            <EmptyStateCard
              icon={<Info className="h-5 w-5" />}
              title="No Regulatory Advisories"
              description="No verified regulatory advisories match the selected country filter."
            />
          ) : (
            changes.map((c) => (
              <div
                key={c.changeId}
                className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{c.title}</p>
                    <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                      {c.authorityName} · {c.countryCode} · Published {c.publishedDate}
                    </p>
                  </div>
                  <StatusBadge label={c.severity} tone={statusTone(c.severity)} />
                </div>
                <p className="text-xs leading-relaxed text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
                  {c.summary}
                </p>
                <a
                  href={c.officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                >
                  Open Official Advisory Source <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'assistance' && (
        <div className="space-y-5">
          <div className="rounded-[6px] border border-[#C8A96B]/45 bg-[#F2E8D6]/50 dark:bg-[#2B221E] p-4 space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                AI Compliance Preparation Helper
              </span>
              <StatusBadge label="UNAVAILABLE_NOT_CONFIGURED" tone="bronze" />
            </div>
            <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
              Live generative AI responses are not configured in this environment. You can still generate a deterministic preparation checklist grounded in verified official government portal references below.
            </p>
          </div>

          <form
            onSubmit={handleAskAiHelper}
            className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3"
          >
            <textarea
              rows={3}
              required
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Example: What documents should I organise before registering for GST or FSSAI in India?"
              className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Generate Deterministic Preparation Guide
            </button>
          </form>

          {aiResult && (
            <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Preparation Guide</h3>
                <StatusBadge label={aiResult.mode} tone="neutral" />
              </div>
              <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">{aiResult.statusMessage}</p>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#7D622D] dark:text-[#C8A96B] mb-2">
                    Recommended Steps
                  </h4>
                  <ol className="list-decimal pl-4 text-xs space-y-1">
                    {aiResult.preparationSteps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#7D622D] dark:text-[#C8A96B] mb-2">
                    Document Preparation Hints
                  </h4>
                  <ul className="list-disc pl-4 text-xs space-y-1">
                    {aiResult.documentChecklistHints.map((h, idx) => (
                      <li key={idx}>{h}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#7D622D] dark:text-[#C8A96B]">
                  Verified Official References
                </h4>
                <div className="flex flex-wrap gap-2">
                  {aiResult.officialReferences.map((ref) => (
                    <a
                      key={ref.officialSourceUrl + ref.title}
                      href={ref.officialSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-[4px] border border-[#C8A96B]/40 px-2.5 py-1 text-xs hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E]"
                    >
                      {ref.title} <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
                {aiResult.professionalHelpLinks.map((lnk) => (
                  <Link
                    key={lnk.href}
                    to={lnk.href}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 px-2.5 py-1 text-xs font-medium hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E]"
                  >
                    {lnk.label} <ArrowUpRight className="h-3 w-3" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {previewState && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] rounded-[6px] border border-[#C8A96B]/40 bg-[#FAF7F2] dark:bg-[#251D19] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#3B2F2A]/12 dark:border-[#F2E8D6]/12">
              <p className="text-sm font-semibold truncate">{previewState.title}</p>
              <button
                type="button"
                aria-label="Close document preview"
                onClick={handleClosePreview}
                className="p-1.5 rounded hover:bg-[#3B2F2A]/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-3 flex items-center justify-center bg-[#F2E8D6]/30 dark:bg-[#1B1411]">
              {previewState.contentType.startsWith('image/') ? (
                <img
                  src={previewState.url}
                  alt={previewState.title}
                  className="max-h-[75vh] w-auto object-contain rounded"
                />
              ) : (
                <iframe
                  title={previewState.title}
                  src={previewState.url}
                  sandbox=""
                  className="w-full h-[75vh] rounded border border-[#3B2F2A]/15"
                />
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteDoc)}
        title="Delete compliance document?"
        description={`Remove "${pendingDeleteDoc?.title ?? ''}" from your private compliance document vault. Documents under an active retention hold cannot be deleted.`}
        confirmLabel="Delete Document"
        destructive
        busy={busy}
        onConfirm={() => void handleConfirmDeleteDocument()}
        onClose={() => setPendingDeleteDoc(null)}
      />
    </div>
  );
}
