import { useMemo, useState, type FormEvent } from 'react';
import {
  Archive,
  BookOpen,
  CheckSquare,
  Download,
  ExternalLink,
  Eye,
  FileLock2,
  History,
  Info,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';
import {
  complianceApiClient,
  type ComplianceChecklistDto,
  type ComplianceChecklistItemDto,
  type ComplianceDocumentAccessLogDto,
  type ComplianceDocumentDto,
  type ComplianceDocumentRequirementTemplateDto,
  type ComplianceDocumentVersionDto,
  type ComplianceProfileDto,
  type ComplianceStorageStatusDto,
} from '../../services/compliance/complianceApiClient.ts';
import {
  CHECKLIST_ITEM_STATUSES,
  DOCUMENT_CATEGORIES,
  formatEnumLabel,
  statusTone,
} from './complianceUiHelpers.ts';

interface ComplianceChecklistsPanelProps {
  readonly activeBusinessId: string | null;
  readonly profiles: readonly ComplianceProfileDto[];
  readonly checklists: readonly ComplianceChecklistDto[];
  readonly selectedChecklistId: string | null;
  readonly checklistItems: readonly ComplianceChecklistItemDto[];
  readonly documents: readonly ComplianceDocumentDto[];
  readonly busy: boolean;
  readonly onSelectChecklist: (id: string) => void;
  readonly onChecklistItemsUpdated: (items: ComplianceChecklistItemDto[]) => void;
  readonly onReload: () => Promise<void>;
  readonly onError: (msg: string) => void;
  readonly onNotice: (msg: string) => void;
}

export function ComplianceChecklistsPanel({
  activeBusinessId,
  profiles,
  checklists,
  selectedChecklistId,
  checklistItems,
  documents,
  busy,
  onSelectChecklist,
  onChecklistItemsUpdated,
  onReload,
  onError,
  onNotice,
}: ComplianceChecklistsPanelProps) {
  const [profileId, setProfileId] = useState(profiles[0]?.profileId ?? '');
  const [newTitle, setNewTitle] = useState('India Compliance Starter Checklist');
  const [includeConditional, setIncludeConditional] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'ARCHIVED'>('ACTIVE');

  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemPriority, setNewItemPriority] = useState<'HIGH' | 'MEDIUM' | 'LOW'>('MEDIUM');
  const [newItemDueDate, setNewItemDueDate] = useState('');
  const [newItemAssignee, setNewItemAssignee] = useState('');

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editAssignee, setEditAssignee] = useState('');
  const [editEvidence, setEditEvidence] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editLinkedDocId, setEditLinkedDocId] = useState('');
  const [working, setWorking] = useState(false);

  const activeProfileId = profileId || profiles[0]?.profileId || '';
  const visibleChecklists = useMemo(
    () =>
      checklists.filter((c) =>
        statusFilter === 'ARCHIVED' ? c.status === 'ARCHIVED' : c.status !== 'ARCHIVED',
      ),
    [checklists, statusFilter],
  );
  const selectedChecklist = checklists.find((c) => c.checklistId === selectedChecklistId);

  const handleCreateChecklist = async (e: FormEvent) => {
    e.preventDefault();
    const targetProfile = profiles.find((p) => p.profileId === activeProfileId);
    if (!targetProfile) {
      onError('Create a Business Profile first before generating a compliance checklist.');
      return;
    }
    setWorking(true);
    try {
      const created = await complianceApiClient.createChecklist({
        profileId: targetProfile.profileId,
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        title: newTitle.trim(),
        countryCode: targetProfile.countryCode,
        includeConditional,
      });
      onSelectChecklist(created.checklist.checklistId);
      onNotice(`Created checklist "${created.checklist.title}" with ${created.items.length} items.`);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to generate compliance checklist.');
    } finally {
      setWorking(false);
    }
  };

  const handleArchiveRestoreChecklist = async (checklist: ComplianceChecklistDto) => {
    setWorking(true);
    try {
      const nextStatus = checklist.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED';
      await complianceApiClient.updateChecklist(checklist.checklistId, { status: nextStatus });
      onNotice(
        nextStatus === 'ARCHIVED'
          ? `Archived checklist "${checklist.title}".`
          : `Restored checklist "${checklist.title}" to active tracking.`,
      );
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update checklist archive status.');
    } finally {
      setWorking(false);
    }
  };

  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedChecklistId || !newItemTitle.trim()) return;
    setWorking(true);
    try {
      const res = await complianceApiClient.addChecklistItem(selectedChecklistId, {
        title: newItemTitle.trim(),
        priority: newItemPriority,
        ...(newItemDueDate ? { dueDate: newItemDueDate } : {}),
        ...(newItemAssignee.trim() ? { assigneeName: newItemAssignee.trim() } : {}),
      });
      setNewItemTitle('');
      setNewItemDueDate('');
      setNewItemAssignee('');
      onChecklistItemsUpdated([...checklistItems, res.item]);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not add checklist item.');
    } finally {
      setWorking(false);
    }
  };

  const handleStatusChange = async (item: ComplianceChecklistItemDto, nextStatus: string) => {
    setWorking(true);
    try {
      const res = await complianceApiClient.updateChecklistItem(item.checklistId, item.itemId, {
        status: nextStatus,
      });
      onChecklistItemsUpdated(
        checklistItems.map((row) => (row.itemId === item.itemId ? res.item : row)),
      );
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update checklist item status.');
    } finally {
      setWorking(false);
    }
  };

  const startEditItem = (item: ComplianceChecklistItemDto) => {
    setEditingItemId(item.itemId);
    setEditAssignee(item.assigneeName ?? '');
    setEditEvidence(item.completionEvidence ?? '');
    setEditDueDate(item.dueDate ?? '');
    setEditLinkedDocId(item.linkedDocId ?? '');
  };

  const handleSaveItemDetails = async (item: ComplianceChecklistItemDto) => {
    setWorking(true);
    try {
      const res = await complianceApiClient.updateChecklistItem(item.checklistId, item.itemId, {
        ...(editAssignee.trim() ? { assigneeName: editAssignee.trim() } : {}),
        ...(editEvidence.trim() ? { completionEvidence: editEvidence.trim() } : {}),
        ...(editDueDate ? { dueDate: editDueDate } : {}),
        ...(editLinkedDocId ? { linkedDocId: editLinkedDocId } : {}),
      });
      onChecklistItemsUpdated(
        checklistItems.map((row) => (row.itemId === item.itemId ? res.item : row)),
      );
      setEditingItemId(null);
      onNotice(`Updated details for "${item.title}".`);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update checklist item details.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="space-y-4">
        <form
          onSubmit={handleCreateChecklist}
          className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-3"
        >
          <h2 className="text-sm font-semibold">Generate Checklist from Profile</h2>
          {profiles.length > 0 && (
            <select
              aria-label="Profile for checklist"
              value={activeProfileId}
              onChange={(e) => setProfileId(e.target.value)}
              className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
            >
              {profiles.map((p) => (
                <option key={p.profileId} value={p.profileId}>
                  {p.businessName} ({p.countryCode})
                </option>
              ))}
            </select>
          )}
          <input
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Checklist title"
            className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
          />
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={includeConditional}
              onChange={(e) => setIncludeConditional(e.target.checked)}
            />
            Include conditional threshold items
          </label>
          <button
            type="submit"
            disabled={busy || working || profiles.length === 0}
            className="w-full rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            Generate Dynamic Checklist
          </button>
        </form>

        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setStatusFilter('ACTIVE')}
            className={`flex-1 rounded-[4px] border py-1.5 cursor-pointer ${
              statusFilter === 'ACTIVE'
                ? 'bg-[#3B2F2A] text-[#FAF7F2] border-[#3B2F2A] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                : 'border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20'
            }`}
          >
            Active ({checklists.filter((c) => c.status !== 'ARCHIVED').length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('ARCHIVED')}
            className={`flex-1 rounded-[4px] border py-1.5 cursor-pointer ${
              statusFilter === 'ARCHIVED'
                ? 'bg-[#3B2F2A] text-[#FAF7F2] border-[#3B2F2A] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                : 'border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20'
            }`}
          >
            Archived ({checklists.filter((c) => c.status === 'ARCHIVED').length})
          </button>
        </div>

        <div className="space-y-2">
          {visibleChecklists.map((c) => {
            const pct = c.totalItems > 0 ? Math.round((c.completedItems / c.totalItems) * 100) : 0;
            const active = c.checklistId === selectedChecklistId;
            return (
              <div
                key={c.checklistId}
                className={`rounded-[6px] border p-3.5 space-y-2 ${
                  active
                    ? 'border-[#7D622D] bg-[#F2E8D6]/70 dark:bg-[#3B221E]'
                    : 'border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectChecklist(c.checklistId)}
                  className="w-full text-left cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">{c.title}</span>
                    <StatusBadge label={c.status} tone={statusTone(c.status)} />
                  </div>
                  <div className="w-full h-1.5 rounded bg-[#3B2F2A]/10 dark:bg-[#F2E8D6]/10 overflow-hidden">
                    <div
                      className="h-full bg-[#5A6B4F] dark:bg-[#C8A96B]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                    {c.completedItems}/{c.totalItems} complete ({pct}%)
                  </p>
                </button>
                <button
                  type="button"
                  disabled={busy || working}
                  onClick={() => void handleArchiveRestoreChecklist(c)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#7D622D] dark:text-[#C8A96B] hover:underline cursor-pointer"
                >
                  {c.status === 'ARCHIVED' ? (
                    <>
                      <RotateCcw className="h-3 w-3" /> Restore Checklist
                    </>
                  ) : (
                    <>
                      <Archive className="h-3 w-3" /> Archive Checklist
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-2 rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">
            {selectedChecklist ? `${selectedChecklist.title} — Tasks` : 'Checklist Tasks'}
          </h2>
          {selectedChecklist && (
            <span className="text-xs font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
              {selectedChecklist.completedItems}/{selectedChecklist.totalItems} resolved
            </span>
          )}
        </div>

        {!selectedChecklistId ? (
          <EmptyStateCard
            icon={<CheckSquare className="h-5 w-5" />}
            title="No Checklist Selected"
            description="Save a Business Profile and generate a dynamic checklist to track preparation tasks."
          />
        ) : (
          <>
            <form onSubmit={handleAddItem} className="grid sm:grid-cols-12 gap-2">
              <input
                value={newItemTitle}
                onChange={(e) => setNewItemTitle(e.target.value)}
                placeholder="Add custom compliance task..."
                className="sm:col-span-5 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
              />
              <select
                aria-label="New task priority"
                value={newItemPriority}
                onChange={(e) => setNewItemPriority(e.target.value as 'HIGH' | 'MEDIUM' | 'LOW')}
                className="sm:col-span-2 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2 py-2 text-xs"
              >
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
              <input
                type="date"
                aria-label="New task due date"
                value={newItemDueDate}
                onChange={(e) => setNewItemDueDate(e.target.value)}
                className="sm:col-span-2 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2 py-2 text-xs"
              />
              <input
                value={newItemAssignee}
                onChange={(e) => setNewItemAssignee(e.target.value)}
                placeholder="Assignee"
                className="sm:col-span-2 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy || working || !newItemTitle.trim()}
                className="sm:col-span-1 inline-flex items-center justify-center rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-2.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
                aria-label="Add checklist item"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </form>

            <div className="space-y-2.5">
              {checklistItems.map((item) => {
                const isEditing = editingItemId === item.itemId;
                const linkedDoc = documents.find((d) => d.docId === item.linkedDocId);
                return (
                  <div
                    key={item.itemId}
                    className="rounded-[4px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/15 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-medium">{item.title}</p>
                          <StatusBadge label={item.priority} tone={statusTone(item.priority)} />
                        </div>
                        {item.notes && (
                          <p className="text-[11px] text-[#3B2F2A]/72 dark:text-[#F2E8D6]/72 break-words">
                            {item.notes}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-3 text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                          {item.assigneeName && <span>Assignee: {item.assigneeName}</span>}
                          {item.dueDate && <span>Due: {item.dueDate}</span>}
                          {linkedDoc && <span>Vault Doc: {linkedDoc.title}</span>}
                          {item.completionEvidence && <span>Evidence: {item.completionEvidence}</span>}
                        </div>
                        {item.requiredDocuments && item.requiredDocuments.length > 0 && (
                          <p className="text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                            <strong>Required Docs:</strong> {item.requiredDocuments.join(' · ')}
                          </p>
                        )}
                        {item.dependsOnRequirementIds && item.dependsOnRequirementIds.length > 0 && (
                          <p className="text-[11px] font-mono-tabular opacity-75">
                            Depends on: {item.dependsOnRequirementIds.join(', ')}
                          </p>
                        )}
                        {item.missingInfoHints && item.missingInfoHints.length > 0 && (
                          <p className="text-[11px] text-[#8C3F31] dark:text-[#F0ADA0]">
                            <strong>Needs check:</strong> {item.missingInfoHints.join(' ')}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Status for ${item.title}`}
                          value={item.status}
                          disabled={busy || working}
                          onChange={(e) => void handleStatusChange(item, e.target.value)}
                          className="rounded-[4px] border border-[#C8A96B]/45 bg-[#FAF7F2] dark:bg-[#2B221E] px-2 py-1 text-[11px] font-medium"
                        >
                          {CHECKLIST_ITEM_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {formatEnumLabel(st)}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => (isEditing ? setEditingItemId(null) : startEditItem(item))}
                          className="text-[11px] underline text-[#7D622D] dark:text-[#C8A96B] cursor-pointer"
                        >
                          {isEditing ? 'Close' : 'Details'}
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="grid sm:grid-cols-2 gap-2 pt-2 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
                        <input
                          value={editAssignee}
                          onChange={(e) => setEditAssignee(e.target.value)}
                          placeholder="Assignee name"
                          className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="date"
                          value={editDueDate}
                          onChange={(e) => setEditDueDate(e.target.value)}
                          className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                        />
                        <input
                          value={editEvidence}
                          onChange={(e) => setEditEvidence(e.target.value)}
                          placeholder="Completion evidence / acknowledgement note"
                          className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                        />
                        <select
                          value={editLinkedDocId}
                          onChange={(e) => setEditLinkedDocId(e.target.value)}
                          className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-1.5 text-xs"
                        >
                          <option value="">Link vault document (optional)</option>
                          {documents.map((d) => (
                            <option key={d.docId} value={d.docId}>
                              {d.title} ({d.fileName})
                            </option>
                          ))}
                        </select>
                        <div className="sm:col-span-2 flex justify-end">
                          <button
                            type="button"
                            disabled={working}
                            onClick={() => void handleSaveItemDetails(item)}
                            className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            Save Task Details
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface DocumentVaultAndPrepPanelProps {
  readonly activeBusinessId: string | null;
  readonly documents: readonly ComplianceDocumentDto[];
  readonly documentCatalog: readonly ComplianceDocumentRequirementTemplateDto[];
  readonly checklists: readonly ComplianceChecklistDto[];
  readonly storageStatus: ComplianceStorageStatusDto | null;
  readonly busy: boolean;
  readonly onRequestDelete: (doc: ComplianceDocumentDto) => void;
  readonly onPreviewDoc: (doc: ComplianceDocumentDto, versionNumber?: number) => Promise<void>;
  readonly onDownloadDoc: (doc: ComplianceDocumentDto, versionNumber?: number) => Promise<void>;
  readonly onReload: () => Promise<void>;
  readonly onError: (msg: string) => void;
  readonly onNotice: (msg: string) => void;
}

export function DocumentVaultAndPrepPanel({
  activeBusinessId,
  documents,
  documentCatalog,
  checklists,
  storageStatus,
  busy,
  onRequestDelete,
  onPreviewDoc,
  onDownloadDoc,
  onReload,
  onError,
  onNotice,
}: DocumentVaultAndPrepPanelProps) {
  // Default to Metadata Vault (100% functional internally); isolate External Binary Transfer (Deferred)
  const [uploadMode, setUploadMode] = useState<'metadata' | 'binary'>('metadata');
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('INCORPORATION');
  const [docFileName, setDocFileName] = useState('');
  const [docMimeType, setDocMimeType] = useState('application/pdf');
  const [docSizeKb, setDocSizeKb] = useState('250');
  const [docIssuedDate, setDocIssuedDate] = useState('');
  const [docExpiryDate, setDocExpiryDate] = useState('');
  const [docRenewalRequired, setDocRenewalRequired] = useState(false);
  const [docChecklistId, setDocChecklistId] = useState('');
  const [docPrepNotes, setDocPrepNotes] = useState('');
  const [docVisibility, setDocVisibility] = useState<'PRIVATE' | 'BUSINESS_MEMBERS'>('PRIVATE');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docRetentionUntil, setDocRetentionUntil] = useState('');
  const [docChangeNote, setDocChangeNote] = useState('');

  const [inspectedDoc, setInspectedDoc] = useState<ComplianceDocumentDto | null>(null);
  const [docVersions, setDocVersions] = useState<ComplianceDocumentVersionDto[]>([]);
  const [docAccessLogs, setDocAccessLogs] = useState<ComplianceDocumentAccessLogDto[]>([]);
  const [shareRecipientUid, setShareRecipientUid] = useState('');
  const [archiveReason, setArchiveReason] = useState('');
  const [archiveRetentionUntil, setArchiveRetentionUntil] = useState('');
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replaceNote, setReplaceNote] = useState('');
  const [working, setWorking] = useState(false);

  const prefillFromTemplate = (tpl: ComplianceDocumentRequirementTemplateDto) => {
    setUploadMode('metadata');
    setDocTitle(tpl.title);
    setDocCategory(tpl.category);
    setDocFileName(`${tpl.templateId}.pdf`);
    setDocPrepNotes(`Preparation checklist: ${tpl.preparationInstructions[0] ?? ''} | Renewal: ${tpl.renewalGuidance}`);
    onNotice(`Prefilled metadata form from "${tpl.title}" preparation guide.`);
  };

  const handleCreateDocument = async (e: FormEvent) => {
    e.preventDefault();
    setWorking(true);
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
          ...(docIssuedDate ? { issuedDate: docIssuedDate } : {}),
          ...(docExpiryDate ? { expiryDate: docExpiryDate } : {}),
          ...(docRetentionUntil ? { retentionUntil: docRetentionUntil } : {}),
          ...(docChangeNote.trim() ? { changeNote: docChangeNote.trim() } : {}),
        });
        setSelectedFile(null);
        setDocChangeNote('');
        setDocRetentionUntil('');
        onNotice(`Uploaded "${res.document.title}" (v${res.version.versionNumber}).`);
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
          ...(docIssuedDate ? { issuedDate: docIssuedDate } : {}),
          ...(docExpiryDate ? { expiryDate: docExpiryDate } : {}),
          ...(docChecklistId ? { checklistId: docChecklistId } : {}),
          renewalRequired: docRenewalRequired,
          ...(docPrepNotes.trim() ? { preparationNotes: docPrepNotes.trim() } : {}),
        });
        onNotice('Document metadata stored privately in your compliance vault.');
      }
      setDocTitle('');
      setDocFileName('');
      setDocIssuedDate('');
      setDocExpiryDate('');
      setDocPrepNotes('');
      setDocChecklistId('');
      setDocRenewalRequired(false);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not store document.');
    } finally {
      setWorking(false);
    }
  };

  const handleInspectDocument = async (doc: ComplianceDocumentDto) => {
    setInspectedDoc(doc);
    setWorking(true);
    try {
      const [vers, logs] = await Promise.all([
        complianceApiClient.listDocumentVersions(doc.docId),
        complianceApiClient.listDocumentAccessLogs(doc.docId),
      ]);
      setDocVersions(vers);
      setDocAccessLogs(logs);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load document history.');
    } finally {
      setWorking(false);
    }
  };

  const handleReplaceVersion = async (e: FormEvent) => {
    e.preventDefault();
    if (!inspectedDoc || !replaceFile) return;
    setWorking(true);
    try {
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
      onNotice(`Uploaded replacement version v${res.version.versionNumber}.`);
      await handleInspectDocument(res.document);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not upload replacement version.');
    } finally {
      setWorking(false);
    }
  };

  const handleShareDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!inspectedDoc || !shareRecipientUid.trim()) return;
    setWorking(true);
    try {
      const updated = await complianceApiClient.shareDocument(
        inspectedDoc.docId,
        shareRecipientUid.trim(),
      );
      setShareRecipientUid('');
      setInspectedDoc(updated);
      onNotice('Authorised recipient added.');
      await handleInspectDocument(updated);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not share document.');
    } finally {
      setWorking(false);
    }
  };

  const handleRevokeShare = async (docId: string, recipientUid: string) => {
    setWorking(true);
    try {
      const updated = await complianceApiClient.revokeDocumentShare(docId, recipientUid);
      setInspectedDoc(updated);
      onNotice('Recipient access revoked.');
      await handleInspectDocument(updated);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not revoke access.');
    } finally {
      setWorking(false);
    }
  };

  const handleArchiveDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!inspectedDoc || archiveReason.trim().length < 3) return;
    setWorking(true);
    try {
      const updated = await complianceApiClient.archiveDocument(
        inspectedDoc.docId,
        archiveReason.trim(),
        archiveRetentionUntil || undefined,
      );
      setArchiveReason('');
      setArchiveRetentionUntil('');
      setInspectedDoc(updated);
      onNotice('Document archived with history preserved.');
      await handleInspectDocument(updated);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not archive document.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Deferred External Binary Storage Notice */}
      <div className="rounded-[6px] border border-[#C8A96B]/50 bg-[#F2E8D6]/55 dark:bg-[#2B221E]/80 p-4 flex items-start gap-3 text-xs">
        <Info className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold">
            Internal Document Metadata Vault Active · External Binary Storage Transfer (Backblaze B2) Deferred
          </p>
          <p className="text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
            Creating, tagging, linking to checklists, tracking expiry/renewals, sharing, archiving, and auditing private document metadata work fully end-to-end below. Direct browser binary file upload/download to Backblaze B2 is preserved intact in the isolated External Binary Transfer mode and remains deferred pending external bucket CORS configuration.
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left column: Private Document Vault Form + Records */}
        <div className="space-y-4">
          <form
            onSubmit={handleCreateDocument}
            className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Private Document Vault</h2>
              <div className="inline-flex rounded-[4px] border border-[#C8A96B]/40 overflow-hidden text-[11px]">
                <button
                  type="button"
                  onClick={() => setUploadMode('metadata')}
                  className={`px-2.5 py-1 cursor-pointer ${
                    uploadMode === 'metadata'
                      ? 'bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                      : ''
                  }`}
                >
                  Metadata Vault (Active)
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMode('binary')}
                  className={`px-2.5 py-1 cursor-pointer ${
                    uploadMode === 'binary'
                      ? 'bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                      : ''
                  }`}
                >
                  External Binary (Deferred)
                </button>
              </div>
            </div>

            {uploadMode === 'binary' && storageStatus && (
              <div className="rounded-[4px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-3 py-2 text-[11px] space-y-1">
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span>External Provider: {storageStatus.provider}</span>
                  <StatusBadge label="EXTERNAL_DEFERRED" tone="bronze" />
                </div>
                <p className="font-mono-tabular opacity-85">
                  Bucket: {storageStatus.bucket || 'Not configured'} · Probe: {storageStatus.connectivityStatus ?? storageStatus.liveProbeStatus}
                </p>
              </div>
            )}

            <input
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Document title (e.g., Certificate of Incorporation)"
              className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
            />

            {uploadMode === 'metadata' ? (
              <div className="grid sm:grid-cols-3 gap-2">
                <input
                  required
                  value={docFileName}
                  onChange={(e) => setDocFileName(e.target.value)}
                  placeholder="Filename (coi.pdf)"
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
                  <option value="text/plain">TXT</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={51200}
                  value={docSizeKb}
                  onChange={(e) => setDocSizeKb(e.target.value)}
                  placeholder="Est. Size (KB)"
                  className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <label className="flex items-center justify-between gap-2 rounded-[4px] border border-dashed border-[#C8A96B]/60 px-3 py-2.5 text-xs cursor-pointer hover:bg-[#F2E8D6]/40 dark:hover:bg-[#3B221E]/40">
                  <span className="inline-flex items-center gap-2 truncate">
                    <Upload className="h-3.5 w-3.5 shrink-0 text-[#7D622D] dark:text-[#C8A96B]" />
                    {selectedFile
                      ? `${selectedFile.name} (${Math.max(1, Math.round(selectedFile.size / 1024))} KB)`
                      : 'Choose file (external Backblaze B2 transfer — deferred)'}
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
                    className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-3 gap-2">
              <select
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value)}
                className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
              >
                {DOCUMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {formatEnumLabel(c)}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={docIssuedDate}
                onChange={(e) => setDocIssuedDate(e.target.value)}
                aria-label="Issued date"
                title="Issued Date"
                className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2 py-2 text-xs"
              />
              <input
                type="date"
                value={docExpiryDate}
                onChange={(e) => setDocExpiryDate(e.target.value)}
                aria-label="Expiry date"
                title="Expiry Date"
                className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2 py-2 text-xs"
              />
            </div>

            {uploadMode === 'metadata' && (
              <>
                <div className="grid sm:grid-cols-2 gap-2">
                  <select
                    aria-label="Associate with checklist"
                    value={docChecklistId}
                    onChange={(e) => setDocChecklistId(e.target.value)}
                    className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
                  >
                    <option value="">Link to checklist (optional)</option>
                    {checklists.map((c) => (
                      <option key={c.checklistId} value={c.checklistId}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-2 text-xs px-1">
                    <input
                      type="checkbox"
                      checked={docRenewalRequired}
                      onChange={(e) => setDocRenewalRequired(e.target.checked)}
                    />
                    Periodic renewal required
                  </label>
                </div>
                <textarea
                  rows={2}
                  value={docPrepNotes}
                  onChange={(e) => setDocPrepNotes(e.target.value)}
                  placeholder="Preparation notes, authority verification steps, or local filing location..."
                  className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
                />
              </>
            )}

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
              disabled={busy || working}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {uploadMode === 'binary' ? <Upload className="h-3.5 w-3.5" /> : <FileLock2 className="h-3.5 w-3.5" />}
              {uploadMode === 'binary' ? 'Attempt External Binary Upload' : 'Save Metadata Record'}
            </button>
          </form>

          {/* Stored Documents List */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Vault Records ({documents.length})</h3>
            {documents.length === 0 ? (
              <EmptyStateCard
                icon={<FileLock2 className="h-5 w-5" />}
                title="Vault Empty"
                description="Use the form above or click any template in the Required-Document Preparation Catalogue to start organising your compliance paperwork."
              />
            ) : (
              documents.map((doc) => {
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
                          {doc.renewalRequired && <StatusBadge label="RENEWAL" tone="bronze" />}
                        </div>
                        <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B] truncate">
                          {doc.fileName} · {hasBinary ? 'BINARY VAULT' : 'METADATA VAULT'} · {doc.visibility}
                          {doc.expiryDate ? ` · Exp: ${doc.expiryDate}` : ''}
                        </p>
                        {doc.preparationNotes && (
                          <p className="text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                            {doc.preparationNotes}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${doc.title}`}
                        onClick={() => onRequestDelete(doc)}
                        className="p-1.5 rounded-[4px] text-[#8C3F31] hover:bg-[#B45B4A]/10 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {hasBinary && (
                        <button
                          type="button"
                          onClick={() => void onDownloadDoc(doc)}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#C8A96B]/45 px-2 py-1 text-[11px] cursor-pointer"
                        >
                          <Download className="h-3 w-3" /> Download
                        </button>
                      )}
                      {canPreview && (
                        <button
                          type="button"
                          onClick={() => void onPreviewDoc(doc)}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#C8A96B]/45 px-2 py-1 text-[11px] cursor-pointer"
                        >
                          <Eye className="h-3 w-3" /> Preview
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleInspectDocument(doc)}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 px-2 py-1 text-[11px] cursor-pointer"
                      >
                        <History className="h-3 w-3" /> Manage / Share / Archive
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {inspectedDoc && (
            <div className="rounded-[6px] border border-[#C8A96B]/50 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">{inspectedDoc.title} — Lifecycle &amp; Access</h3>
                  <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                    {inspectedDoc.storageObjectPath ?? 'Private metadata record (no external binary object)'}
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
                    disabled={working || !shareRecipientUid.trim()}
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

              <form onSubmit={handleArchiveDoc} className="space-y-2 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pt-3">
                <p className="text-xs font-semibold inline-flex items-center gap-1.5">
                  <Archive className="h-3.5 w-3.5" /> Archive &amp; Retention Hold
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
                    className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={working || archiveReason.trim().length < 3}
                  className="rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#F2E8D6]/25 px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  Archive Record
                </button>
              </form>

              <form onSubmit={handleReplaceVersion} className="space-y-2 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pt-3">
                <p className="text-xs font-semibold inline-flex items-center gap-1.5">
                  <Upload className="h-3.5 w-3.5" /> External Binary Version Replacement (Deferred)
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
                  disabled={working || !replaceFile}
                  className="rounded-[4px] border border-[#C8A96B]/50 px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  Upload New Version
                </button>
              </form>

              <div className="space-y-1.5 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pt-3 text-[11px]">
                <p className="text-xs font-semibold">Versions ({docVersions.length}) &amp; Access Logs ({docAccessLogs.length})</p>
                {docVersions.map((v) => (
                  <div key={v.versionId} className="flex items-center justify-between gap-2 font-mono-tabular">
                    <span>v{v.versionNumber} · {v.fileName}</span>
                    <button
                      type="button"
                      onClick={() => void onDownloadDoc(inspectedDoc, v.versionNumber)}
                      className="underline text-[#7D622D] dark:text-[#C8A96B] cursor-pointer"
                    >
                      Download
                    </button>
                  </div>
                ))}
                {docAccessLogs.slice(0, 6).map((log) => (
                  <p key={log.accessId} className="opacity-80">
                    <span className="font-mono-tabular font-semibold">{log.action}</span>: {log.summary}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right column: Required-Document Preparation Catalogue */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
              Required-Document Preparation Guides ({documentCatalog.length})
            </h2>
          </div>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Structured preparation checklists and non-legal template outlines linked to official compliance requirements. Click "Prefill Metadata Record" to track any document in your private vault.
          </p>
          {documentCatalog.length === 0 ? (
            <EmptyStateCard
              icon={<BookOpen className="h-5 w-5" />}
              title="No Templates for Selected Country"
              description="Switch the jurisdiction filter to India (IN) or All Jurisdictions to view curated document preparation guides."
            />
          ) : (
            documentCatalog.map((tpl) => (
              <div
                key={tpl.templateId}
                className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{tpl.title}</p>
                    <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                      {tpl.countryCode} · {formatEnumLabel(tpl.category)} · Verified {tpl.lastVerifiedDate}
                    </p>
                  </div>
                  <StatusBadge label={tpl.verificationStatus} tone={statusTone(tpl.verificationStatus)} />
                </div>
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-[11px] uppercase tracking-wide text-[#7D622D] dark:text-[#C8A96B]">
                    Preparation Steps
                  </p>
                  <ul className="list-disc pl-4 text-[11px] space-y-0.5 text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
                    {tpl.preparationInstructions.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-[11px] uppercase tracking-wide text-[#7D622D] dark:text-[#C8A96B]">
                    Non-Legal Template Outline
                  </p>
                  <ul className="list-disc pl-4 text-[11px] space-y-0.5 text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
                    {tpl.templateOutline.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>
                <p className="text-[11px] text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                  <strong>Renewal Guidance:</strong> {tpl.renewalGuidance}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 text-[11px]">
                  <button
                    type="button"
                    onClick={() => prefillFromTemplate(tpl)}
                    className="rounded-[4px] border border-[#C8A96B]/55 px-2.5 py-1 font-medium hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E] cursor-pointer"
                  >
                    Prefill Metadata Record
                  </button>
                  <a
                    href={tpl.officialSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                  >
                    Official Guidance <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
