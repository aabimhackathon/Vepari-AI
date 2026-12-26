import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CheckCircle2, FilePlus2, FileText, ShieldCheck, Trash2 } from 'lucide-react';
import { IndianEntityType } from '@vepari/statutory-rules';
import { VepariRoleCode } from '@vepari/auth-contracts';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  hasBusinessPermission,
  type BusinessDocumentMetadata,
} from '../../services/businesses/businessService.ts';
import {
  ALL_BUSINESS_ROLES,
  DOCUMENT_TEMPLATES,
  computeDocumentExpiryStatus,
  createVaultDocument,
  deleteVaultDocument,
  getChecklistForEntity,
  getIndicativeComplianceCalendar,
  listVaultDocuments,
  updateVaultDocument,
  type DocumentCategory,
  type DocumentTemplateSpec,
} from '../../services/paperwork/paperworkService.ts';
import {
  ConfirmDialog,
  DataTable,
  EmptyStateCard,
  PrintableSheet,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';

type PaperworkTab = 'vault' | 'checklists' | 'templates' | 'calendar' | 'sharing';

const CATEGORIES: readonly DocumentCategory[] = [
  'COMPLIANCE',
  'LICENCE',
  'IDENTITY',
  'AGREEMENT',
  'INVOICE',
  'OTHER',
];

function makeDocId(): string {
  return `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export default function PaperworkPage() {
  const { activeBusinessId, activeMembership, activeRole } = useAuth();
  const [tab, setTab] = useState<PaperworkTab>('vault');
  const [docs, setDocs] = useState<BusinessDocumentMetadata[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add / Edit form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('COMPLIANCE');
  const [docNumber, setDocNumber] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [checklistKey, setChecklistKey] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BusinessDocumentMetadata | null>(null);

  // Templates
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplateSpec>(DOCUMENT_TEMPLATES[0]);
  const [templateValues, setTemplateValues] = useState<Record<string, string>>({});

  const canWrite = activeRole ? hasBusinessPermission(activeRole, 'DOCUMENT_WRITE') : false;
  const canDelete = activeRole === VepariRoleCode.OWNER || activeRole === VepariRoleCode.CO_FOUNDER;
  const entityType = activeMembership?.entityType ?? IndianEntityType.SOLE_PROPRIETORSHIP;

  const load = useCallback(async () => {
    if (!activeBusinessId) {
      setDocs([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const items = await listVaultDocuments(activeBusinessId, 60, activeRole ?? undefined);
      setDocs(items);
    } catch {
      setError('Unable to load vault documents for this business.');
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId, activeRole]);

  useEffect(() => {
    void load();
  }, [load]);

  const checklist = useMemo(() => getChecklistForEntity(entityType), [entityType]);
  const calendar = useMemo(() => getIndicativeComplianceCalendar(entityType), [entityType]);

  const satisfiedKeys = useMemo(() => {
    const set = new Set<string>();
    for (const d of docs) {
      if (d.checklistKey && d.status !== 'ARCHIVED') set.add(d.checklistKey);
    }
    return set;
  }, [docs]);

  const expiringCount = useMemo(
    () =>
      docs.filter((d) => {
        const s = computeDocumentExpiryStatus(d.expiryDate, d.status);
        return s === 'EXPIRING_SOON' || s === 'EXPIRED';
      }).length,
    [docs],
  );

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!activeBusinessId || !canWrite) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await createVaultDocument(activeBusinessId, {
        documentId: makeDocId(),
        title,
        category,
        docNumber,
        issuer,
        issueDate: issueDate || undefined,
        expiryDate: expiryDate || undefined,
        checklistKey: checklistKey || undefined,
        notes,
        version: 1,
        sharedWithRoles: [VepariRoleCode.OWNER, VepariRoleCode.CO_FOUNDER, VepariRoleCode.ACCOUNTANT_CA],
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setTitle('');
      setDocNumber('');
      setIssuer('');
      setIssueDate('');
      setExpiryDate('');
      setChecklistKey('');
      setNotes('');
      setFeedback('Document metadata saved to vault.');
      await load();
    } catch {
      setError('Failed to save document metadata. Check permissions.');
    } finally {
      setSaving(false);
    }
  }

  async function handleBumpVersion(docItem: BusinessDocumentMetadata) {
    if (!activeBusinessId || !docItem.id || !canWrite) return;
    setError(null);
    try {
      await updateVaultDocument(activeBusinessId, docItem.id, {
        version: (docItem.version ?? 1) + 1,
      });
      setFeedback(`Updated "${docItem.title}" to v${(docItem.version ?? 1) + 1}.`);
      await load();
    } catch {
      setError('Could not update document version.');
    }
  }

  async function handleArchiveToggle(docItem: BusinessDocumentMetadata) {
    if (!activeBusinessId || !docItem.id || !canWrite) return;
    const nextStatus = docItem.status === 'ARCHIVED' ? 'VALID' : 'ARCHIVED';
    try {
      await updateVaultDocument(activeBusinessId, docItem.id, { status: nextStatus });
      await load();
    } catch {
      setError('Could not update document status.');
    }
  }

  async function handleToggleShareRole(docItem: BusinessDocumentMetadata, role: VepariRoleCode) {
    if (!activeBusinessId || !docItem.id || !canWrite) return;
    const current = new Set(docItem.sharedWithRoles ?? []);
    if (current.has(role)) current.delete(role);
    else current.add(role);
    try {
      await updateVaultDocument(activeBusinessId, docItem.id, {
        sharedWithRoles: Array.from(current),
      });
      await load();
    } catch {
      setError('Could not update role sharing permissions.');
    }
  }

  async function confirmDelete() {
    if (!activeBusinessId || !deleteTarget?.id) return;
    try {
      await deleteVaultDocument(activeBusinessId, deleteTarget.id);
      setDeleteTarget(null);
      setFeedback('Document record removed from vault.');
      await load();
    } catch {
      setError('Only Owners and Co-Founders can delete vault records.');
    }
  }

  if (!activeBusinessId) {
    return (
      <div className="space-y-6">
        <WorkspacePageHeader
          eyebrow="Operate · Paperwork"
          title="Paperwork Vault"
          subtitle="Structured document metadata, statutory checklists, printable templates, and indicative compliance timelines."
        />
        <EmptyStateCard
          icon={<FileText className="h-5 w-5" />}
          title="Select or create a business first"
          description="Your Paperwork Vault is isolated per company. Create a business or accept an invite to begin."
          action={
            <Link to="/app/onboarding" className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px]">
              Start Onboarding
            </Link>
          }
        />
      </div>
    );
  }

  const completedChecklistCount = checklist.filter((c) => satisfiedKeys.has(c.key)).length;

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Operate · Paperwork Pillar"
        title="Paperwork Vault & Compliance"
        subtitle={`Active entity: ${activeMembership?.legalName ?? activeBusinessId} (${entityType.replace(/_/g, ' ')}). Metadata-only vault — binary file upload requires Firebase Storage provisioning on your project.`}
        actions={
          <div className="flex items-center gap-2 text-xs font-mono-tabular">
            <StatusBadge label={`${docs.length} RECORDS`} tone="neutral" />
            <StatusBadge label={`${completedChecklistCount}/${checklist.length} CHECKLIST`} tone="olive" />
            {expiringCount > 0 && <StatusBadge label={`${expiringCount} ATTENTION`} tone="terracotta" />}
          </div>
        }
      />

      {error && (
        <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#8C3F31] dark:text-[#F0ADA0]">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#C5D8B7]">
          {feedback}
        </div>
      )}

      <TabStrip<PaperworkTab>
        ariaLabel="Paperwork sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'vault', label: 'Vault' },
          { id: 'checklists', label: `Entity Checklist (${completedChecklistCount}/${checklist.length})` },
          { id: 'templates', label: 'Printable Templates' },
          { id: 'calendar', label: 'Compliance Calendar' },
          { id: 'sharing', label: 'Shared Access' },
        ]}
      />

      {tab === 'vault' && (
        <div className="space-y-6">
          {canWrite && (
            <form onSubmit={(e) => void handleAdd(e)} className="neo-surface-card rounded-[8px] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <FilePlus2 className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
                <h2 className="text-sm font-semibold">Register Document Metadata</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="font-medium">Document Title *</span>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. GST Certificate REG-06"
                    className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium">Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                    className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium">Doc / Registration No.</span>
                  <input
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                    placeholder="Optional reference"
                    className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium">Issuing Authority</span>
                  <input
                    value={issuer}
                    onChange={(e) => setIssuer(e.target.value)}
                    placeholder="e.g. CBIC / MCA"
                    className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium">Issue Date</span>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium">Expiry Date (optional)</span>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium">Link to Checklist Item</span>
                  <select
                    value={checklistKey}
                    onChange={(e) => setChecklistKey(e.target.value)}
                    className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
                  >
                    <option value="">None</option>
                    {checklist.map((item) => (
                      <option key={item.key} value={item.key}>{item.label}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium">Notes / Filing Location</span>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Original in office binder A"
                    className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                  Spark-plan safe: stores verified metadata, version history, expiry alerts, and physical/reference notes without paid blob storage.
                </span>
                <button
                  type="submit"
                  disabled={saving}
                  className="neo-btn-primary px-4 py-2 text-xs font-semibold rounded-[4px] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving…' : 'Add to Vault'}
                </button>
              </div>
            </form>
          )}

          <DataTable
            loading={loading}
            rows={docs}
            rowKey={(d, i) => d.id ?? `${d.title}-${i}`}
            emptyTitle="Vault is empty"
            emptyDescription="Register your PAN, Udyam, GST, licences, or agreements to track expiries and unlock accurate Capital readiness."
            columns={[
              {
                key: 'title',
                header: 'Document',
                render: (d) => (
                  <div className="space-y-0.5">
                    <div className="font-medium">{d.title}</div>
                    <div className="text-xs text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                      {d.docNumber || 'No reference no.'}
                      {d.issuer ? ` · ${d.issuer}` : ''}
                    </div>
                  </div>
                ),
              },
              { key: 'cat', header: 'Category', render: (d) => <StatusBadge label={d.category} tone="neutral" /> },
              { key: 'ver', header: 'Version', render: (d) => <span className="font-mono-tabular text-xs">v{d.version ?? 1}</span> },
              { key: 'exp', header: 'Expiry', render: (d) => <span className="font-mono-tabular text-xs">{d.expiryDate || 'No expiry'}</span> },
              {
                key: 'status',
                header: 'Health',
                render: (d) => <StatusBadge label={computeDocumentExpiryStatus(d.expiryDate, d.status)} />,
              },
              {
                key: 'actions',
                header: 'Actions',
                align: 'right',
                render: (d) =>
                  canWrite && d.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleBumpVersion(d)}
                        className="neo-btn-secondary px-2 py-1 text-[11px] rounded-[4px] cursor-pointer"
                      >
                        +v{(d.version ?? 1) + 1}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleArchiveToggle(d)}
                        className="neo-btn-secondary px-2 py-1 text-[11px] rounded-[4px] cursor-pointer"
                      >
                        {d.status === 'ARCHIVED' ? 'Restore' : 'Archive'}
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(d)}
                          aria-label={`Delete ${d.title}`}
                          className="p-1.5 rounded-[4px] text-[#9E4C3C] hover:bg-[#B45B4A]/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-[#7D622D]">Read-only</span>
                  ),
              },
            ]}
          />
        </div>
      )}

      {tab === 'checklists' && (
        <div className="space-y-4">
          <p className="text-xs text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
            Indicative statutory checklist for <strong>{entityType.replace(/_/g, ' ')}</strong>. Link records in the Vault tab to tick items automatically.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {checklist.map((item) => {
              const done = satisfiedKeys.has(item.key);
              return (
                <div key={item.key} className="neo-surface-card rounded-[8px] p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${done ? 'text-[#5A6B4F] dark:text-[#9CB08E]' : 'text-[#3B2F2A]/25 dark:text-[#F2E8D6]/25'}`}
                      />
                      <span className="text-sm font-semibold">{item.label}</span>
                    </div>
                    <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75 leading-relaxed">{item.guidance}</p>
                    <div className="flex items-center gap-2 pt-1">
                      <StatusBadge label={item.category} tone="neutral" />
                      {item.required && <StatusBadge label="CORE" tone="bronze" />}
                    </div>
                  </div>
                  <div className="shrink-0">
                    {done ? (
                      <StatusBadge label="RECORDED" tone="olive" />
                    ) : canWrite ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTitle(item.label);
                          setCategory(item.category);
                          setChecklistKey(item.key);
                          setTab('vault');
                        }}
                        className="neo-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold rounded-[4px] cursor-pointer"
                      >
                        Add Record
                      </button>
                    ) : (
                      <StatusBadge label="MISSING" tone="terracotta" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-3">
            {DOCUMENT_TEMPLATES.map((tpl) => {
              const active = tpl.id === selectedTemplate.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setSelectedTemplate(tpl);
                    setTemplateValues({});
                  }}
                  className={`w-full text-left rounded-[8px] p-4 border transition-colors cursor-pointer ${
                    active ? 'neo-nav-active border-[#C8A96B]/60' : 'neo-surface-card border-transparent'
                  }`}
                >
                  <div className="text-sm font-semibold">{tpl.title}</div>
                  <p className="text-xs opacity-75 mt-1">{tpl.summary}</p>
                </button>
              );
            })}

            <div className="neo-surface-card rounded-[8px] p-4 space-y-3">
              <h3 className="text-xs font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
                Fill Template Fields
              </h3>
              {selectedTemplate.fields.map((f) => (
                <label key={f.key} className="block space-y-1 text-xs">
                  <span className="font-medium">{f.label}</span>
                  <input
                    value={templateValues[f.key] ?? ''}
                    onChange={(e) => setTemplateValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    className="neo-inset-well w-full px-3 py-1.5 text-sm rounded-[4px]"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8">
            <PrintableSheet title={selectedTemplate.title}>
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#3B2F2A]">
                {selectedTemplate.renderBody(templateValues, activeMembership?.legalName ?? 'Your Business')}
              </pre>
            </PrintableSheet>
          </div>
        </div>
      )}

      {tab === 'calendar' && (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-[6px] border border-[#C8A96B]/40 bg-[#C8A96B]/10 px-4 py-3 text-xs text-[#6B5324] dark:text-[#E5CCA0]">
            <CalendarDays className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Indicative statutory compliance calendar for <strong>{entityType.replace(/_/g, ' ')}</strong>. Dates can change via CBDT/CBIC/MCA circulars — always confirm with your CA/CS.
            </span>
          </div>
          <DataTable
            rows={calendar}
            rowKey={(c) => c.id}
            columns={[
              { key: 'title', header: 'Filing / Obligation', render: (c) => <span className="font-medium">{c.title}</span> },
              { key: 'cat', header: 'Domain', render: (c) => <StatusBadge label={c.category} tone="neutral" /> },
              { key: 'freq', header: 'Frequency', render: (c) => <span className="text-xs font-mono-tabular">{c.frequency}</span> },
              { key: 'due', header: 'Indicative Due Date', render: (c) => <span className="text-xs">{c.dueDateHint}</span> },
              { key: 'note', header: 'Notes', render: (c) => <span className="text-xs opacity-75">{c.note}</span> },
            ]}
          />
        </div>
      )}

      {tab === 'sharing' && (
        <div className="space-y-4">
          <div className="flex items-start gap-2 text-xs text-[#3B2F2A]/78 dark:text-[#F2E8D6]/78">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#5A6B4F] dark:text-[#9CB08E]" />
            <span>
              Control which workspace roles can retrieve specific document records. Enforced on document reads in Firestore Security Rules.
            </span>
          </div>
          {docs.length === 0 ? (
            <EmptyStateCard
              title="No documents to share"
              description="Add documents in the Vault tab first to configure per-role visibility."
            />
          ) : (
            <div className="space-y-3">
              {docs.map((d) => {
                const shared = new Set(d.sharedWithRoles ?? []);
                return (
                  <div key={d.id ?? d.title} className="neo-surface-card rounded-[8px] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{d.title}</span>
                      <StatusBadge label={d.category} tone="neutral" />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_BUSINESS_ROLES.map((role) => {
                        const active = shared.has(role);
                        return (
                          <button
                            key={role}
                            type="button"
                            disabled={!canWrite || !d.id}
                            onClick={() => void handleToggleShareRole(d, role)}
                            className={`px-2.5 py-1 text-[10.5px] font-mono-tabular rounded-[4px] border cursor-pointer disabled:opacity-50 ${
                              active
                                ? 'border-[#5A6B4F]/50 bg-[#5A6B4F]/15 text-[#3F4D36] dark:text-[#C5D8B7]'
                                : 'border-[#3B2F2A]/15 dark:border-[#F2E8D6]/15 opacity-60 hover:opacity-100'
                            }`}
                          >
                            {role.replace(/_/g, ' ')}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete document metadata?"
        description={`This permanently removes "${deleteTarget?.title ?? ''}" from the active business vault.`}
        confirmLabel="Delete"
        destructive
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
