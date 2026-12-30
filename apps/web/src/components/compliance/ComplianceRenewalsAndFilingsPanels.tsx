import { useState, type FormEvent } from 'react';
import {
  Bell,
  Clock,
  ExternalLink,
  FileCheck2,
  History,
  Info,
  RefreshCw,
} from 'lucide-react';
import { EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';
import {
  complianceApiClient,
  type ComplianceDocumentDto,
  type ComplianceFilingDto,
  type CompliancePortalDto,
  type ComplianceRenewalDto,
} from '../../services/compliance/complianceApiClient.ts';
import {
  FILING_CATEGORIES,
  FILING_STATUSES,
  RENEWAL_CATEGORIES,
  formatEnumLabel,
  parseCsvList,
  statusTone,
} from './complianceUiHelpers.ts';

interface ExpiryAndRenewalsPanelProps {
  readonly activeBusinessId: string | null;
  readonly renewals: readonly ComplianceRenewalDto[];
  readonly documents: readonly ComplianceDocumentDto[];
  readonly busy: boolean;
  readonly onReload: () => Promise<void>;
  readonly onError: (msg: string) => void;
  readonly onNotice: (msg: string) => void;
}

export function ExpiryAndRenewalsPanel({
  activeBusinessId,
  renewals,
  documents,
  busy,
  onReload,
  onError,
  onNotice,
}: ExpiryAndRenewalsPanelProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('LICENCE_RENEWAL');
  const [docId, setDocId] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [scheduleCsv, setScheduleCsv] = useState('60, 30, 7');
  const [stepsCsv, setStepsCsv] = useState('Verify active portal fee, Prepare updated compliance proof, Download renewed certificate');
  const [notes, setNotes] = useState('');
  const [working, setWorking] = useState(false);

  const [renewingId, setRenewingId] = useState<string | null>(null);
  const [nextExpiryDate, setNextExpiryDate] = useState('');
  const [renewalNote, setRenewalNote] = useState('');

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setWorking(true);
    try {
      const parsedSchedule = scheduleCsv
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 365);
      const leadDays = parsedSchedule.length > 0 ? Math.max(...parsedSchedule) : 30;
      await complianceApiClient.createRenewal({
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        ...(docId ? { docId } : {}),
        category,
        title: title.trim(),
        expiryDate,
        reminderDaysBefore: leadDays,
        reminderScheduleDays: parsedSchedule.length > 0 ? parsedSchedule : [30, 7],
        checklistSteps: parseCsvList(stepsCsv),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      setTitle('');
      setDocId('');
      setExpiryDate('');
      setNotes('');
      onNotice('Expiry & renewal schedule saved. In-app reminders are active.');
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not schedule renewal reminder.');
    } finally {
      setWorking(false);
    }
  };

  const handleUpdateStatus = async (renewal: ComplianceRenewalDto, status: string) => {
    setWorking(true);
    try {
      await complianceApiClient.updateRenewal(renewal.renewalId, { status });
      onNotice(`Marked "${renewal.title}" as ${formatEnumLabel(status)}.`);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update renewal status.');
    } finally {
      setWorking(false);
    }
  };

  const handleCompleteRenewal = async (renewal: ComplianceRenewalDto) => {
    setWorking(true);
    try {
      await complianceApiClient.updateRenewal(renewal.renewalId, {
        status: 'RENEWED',
        ...(nextExpiryDate ? { expiryDate: nextExpiryDate } : {}),
        ...(renewalNote.trim() ? { renewalNote: renewalNote.trim() } : {}),
      });
      setRenewingId(null);
      setNextExpiryDate('');
      setRenewalNote('');
      onNotice(`Recorded renewal history for "${renewal.title}".`);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not record renewal completion.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-[6px] border border-[#C8A96B]/45 bg-[#F2E8D6]/50 dark:bg-[#2B221E]/75 p-4 flex items-start gap-3 text-xs">
        <Bell className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B] shrink-0 mt-0.5" />
        <p className="text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
          <strong>Notification Delivery Notice:</strong> Expiry and renewal alerts are persisted as <strong>internal in-app notifications</strong> visible on the Overview Dashboard. External email, SMS, and push notification delivery remain deferred.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleCreate}
          className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3"
        >
          <h2 className="text-base font-semibold">Track Expiry or Licence Renewal</h2>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g., FSSAI State Licence Renewal / Fire NOC)"
            className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
          />
          <div className="grid sm:grid-cols-2 gap-2">
            <select
              aria-label="Renewal category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
            >
              {RENEWAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {formatEnumLabel(c)}
                </option>
              ))}
            </select>
            <select
              aria-label="Link vault document"
              value={docId}
              onChange={(e) => setDocId(e.target.value)}
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
            >
              <option value="">Link vault document (optional)</option>
              {documents.map((d) => (
                <option key={d.docId} value={d.docId}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium">Expiry Date</span>
              <input
                required
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-2 text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium">Reminder Schedule (days before)</span>
              <input
                value={scheduleCsv}
                onChange={(e) => setScheduleCsv(e.target.value)}
                placeholder="60, 30, 7"
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] font-medium">Renewal Checklist Steps (comma-separated)</span>
            <textarea
              rows={2}
              value={stepsCsv}
              onChange={(e) => setStepsCsv(e.target.value)}
              className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
            />
          </label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Authority / portal remarks (optional)"
            className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={busy || working}
            className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            Save Renewal Schedule
          </button>
        </form>

        <div className="space-y-3">
          <h2 className="text-base font-semibold">Tracked Renewals ({renewals.length})</h2>
          {renewals.length === 0 ? (
            <EmptyStateCard
              icon={<Clock className="h-5 w-5" />}
              title="No Renewals Scheduled"
              description="Add document expiries, licences, or registrations to receive automatic internal status tracking and renewal history."
            />
          ) : (
            renewals.map((r) => (
              <div
                key={r.renewalId}
                className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-semibold">{r.title}</p>
                      {r.category && <StatusBadge label={formatEnumLabel(r.category)} tone="neutral" />}
                    </div>
                    <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                      Expiry: {r.expiryDate} · Alerts: {(r.reminderScheduleDays ?? [r.reminderDaysBefore]).join('d, ')}d before
                    </p>
                  </div>
                  <StatusBadge label={r.status} tone={statusTone(r.status)} />
                </div>

                {r.checklistSteps && r.checklistSteps.length > 0 && (
                  <ul className="list-disc pl-4 text-[11px] text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80 space-y-0.5">
                    {r.checklistSteps.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {r.status !== 'RENEWAL_IN_PROGRESS' && r.status !== 'RENEWED' && (
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => void handleUpdateStatus(r, 'RENEWAL_IN_PROGRESS')}
                      className="rounded-[4px] border border-[#C8A96B]/50 px-2.5 py-1 text-[11px] cursor-pointer"
                    >
                      Start Renewal
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRenewingId(renewingId === r.renewalId ? null : r.renewalId);
                      setNextExpiryDate('');
                      setRenewalNote('');
                    }}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#5A6B4F]/50 px-2.5 py-1 text-[11px] cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" /> Record Renewed
                  </button>
                  {r.status !== 'DISMISSED' && (
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => void handleUpdateStatus(r, 'DISMISSED')}
                      className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 px-2.5 py-1 text-[11px] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  )}
                </div>

                {renewingId === r.renewalId && (
                  <div className="rounded-[4px] bg-[#F2E8D6]/50 dark:bg-[#2B221E] p-3 space-y-2 text-xs">
                    <p className="font-semibold">Record Renewal Completion</p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={nextExpiryDate}
                        onChange={(e) => setNextExpiryDate(e.target.value)}
                        aria-label="New expiry date"
                        className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2 py-1.5 text-xs"
                      />
                      <input
                        value={renewalNote}
                        onChange={(e) => setRenewalNote(e.target.value)}
                        placeholder="Receipt / reference note"
                        className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => void handleCompleteRenewal(r)}
                      className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      Confirm Renewal
                    </button>
                  </div>
                )}

                {r.renewalHistory && r.renewalHistory.length > 0 && (
                  <div className="border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pt-2 text-[11px] space-y-1">
                    <p className="font-semibold flex items-center gap-1">
                      <History className="h-3 w-3" /> Renewal History ({r.renewalHistory.length})
                    </p>
                    {r.renewalHistory.map((h, i) => (
                      <p key={i} className="font-mono-tabular opacity-80">
                        {h.renewedAt.slice(0, 10)}: {h.previousExpiryDate} → {h.nextExpiryDate}
                        {h.note ? ` (${h.note})` : ''}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

interface FilingsAndApplicationsPanelProps {
  readonly activeBusinessId: string | null;
  readonly filings: readonly ComplianceFilingDto[];
  readonly portals: readonly CompliancePortalDto[];
  readonly documents: readonly ComplianceDocumentDto[];
  readonly busy: boolean;
  readonly onReload: () => Promise<void>;
  readonly onError: (msg: string) => void;
  readonly onNotice: (msg: string) => void;
}

export function FilingsAndApplicationsPanel({
  activeBusinessId,
  filings,
  portals,
  documents,
  busy,
  onReload,
  onError,
  onNotice,
}: FilingsAndApplicationsPanelProps) {
  const [recordType, setRecordType] = useState<'FILING' | 'APPLICATION'>('FILING');
  const [filingCategory, setFilingCategory] = useState('TAX');
  const [title, setTitle] = useState('');
  const [authorityName, setAuthorityName] = useState('');
  const [portalUrl, setPortalUrl] = useState('https://www.gst.gov.in/');
  const [periodLabel, setPeriodLabel] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [submittedDate, setSubmittedDate] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [expectedResponseDate, setExpectedResponseDate] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [requiredDocsCsv, setRequiredDocsCsv] = useState('');
  const [linkedDocId, setLinkedDocId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [working, setWorking] = useState(false);

  const [editingFilingId, setEditingFilingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<string>('PREPARING');
  const [editRef, setEditRef] = useState('');
  const [editFollowUp, setEditFollowUp] = useState('');
  const [editRemarks, setEditRemarks] = useState('');
  const [editRejectionReason, setEditRejectionReason] = useState('');
  const [editStatusNote, setEditStatusNote] = useState('');

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setWorking(true);
    try {
      await complianceApiClient.createFiling({
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        recordType,
        filingCategory,
        title: title.trim(),
        authorityName: authorityName.trim(),
        ...(portalUrl.trim() ? { portalUrl: portalUrl.trim() } : {}),
        ...(periodLabel.trim() ? { periodLabel: periodLabel.trim() } : {}),
        ...(dueDate ? { dueDate } : {}),
        ...(submittedDate ? { submittedDate } : {}),
        ...(followUpDate ? { followUpDate } : {}),
        ...(expectedResponseDate ? { expectedResponseDate } : {}),
        ...(referenceNumber.trim() ? { referenceNumber: referenceNumber.trim() } : {}),
        ...(requiredDocsCsv.trim() ? { requiredDocuments: parseCsvList(requiredDocsCsv) } : {}),
        ...(linkedDocId ? { linkedDocIds: [linkedDocId] } : {}),
        ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
        status: referenceNumber.trim() || submittedDate ? 'SUBMITTED_BY_USER' : 'PREPARING',
      });
      setTitle('');
      setAuthorityName('');
      setPeriodLabel('');
      setDueDate('');
      setSubmittedDate('');
      setFollowUpDate('');
      setExpectedResponseDate('');
      setReferenceNumber('');
      setRequiredDocsCsv('');
      setLinkedDocId('');
      setRemarks('');
      onNotice('Government filing/application record saved with status history.');
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not create filing record.');
    } finally {
      setWorking(false);
    }
  };

  const openEditFiling = (f: ComplianceFilingDto) => {
    setEditingFilingId(f.filingId);
    setEditStatus(f.status);
    setEditRef(f.referenceNumber ?? '');
    setEditFollowUp(f.followUpDate ?? '');
    setEditRemarks(f.remarks ?? '');
    setEditRejectionReason(f.rejectionReason ?? '');
    setEditStatusNote('');
  };

  const handleSaveFilingUpdate = async (filingId: string) => {
    setWorking(true);
    try {
      await complianceApiClient.updateFiling(filingId, {
        status: editStatus,
        ...(editRef.trim() ? { referenceNumber: editRef.trim() } : {}),
        ...(editFollowUp ? { followUpDate: editFollowUp } : {}),
        ...(editRemarks.trim() ? { remarks: editRemarks.trim() } : {}),
        ...(editStatus === 'REJECTED' && editRejectionReason.trim()
          ? { rejectionReason: editRejectionReason.trim() }
          : {}),
        ...(editStatusNote.trim() ? { statusNote: editStatusNote.trim() } : {}),
      });
      setEditingFilingId(null);
      onNotice('Filing status and history updated.');
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update filing record.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-[6px] border border-[#C8A96B]/45 bg-[#F2E8D6]/50 dark:bg-[#2B221E]/75 p-4 flex items-start gap-3 text-xs">
        <Info className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B] shrink-0 mt-0.5" />
        <p className="text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
          <strong>Manual Submission Workflow:</strong> VEPARI AI tracks your government filings and applications, reference numbers (<strong>USER_RECORDED_REF</strong>), follow-up dates, and status history. Direct automated submission to government portals is not performed; launch the verified official portal link to submit manually.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleCreate}
          className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3"
        >
          <h2 className="text-base font-semibold">Record Filing or Application</h2>
          <div className="grid sm:grid-cols-2 gap-2">
            <select
              aria-label="Record type"
              value={recordType}
              onChange={(e) => setRecordType(e.target.value as 'FILING' | 'APPLICATION')}
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
            >
              <option value="FILING">Statutory Filing / Return</option>
              <option value="APPLICATION">Licence / Registration Application</option>
            </select>
            <select
              aria-label="Filing category"
              value={filingCategory}
              onChange={(e) => setFilingCategory(e.target.value)}
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
            >
              {FILING_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {formatEnumLabel(c)}
                </option>
              ))}
            </select>
          </div>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g., GSTR-3B Monthly Return / FSSAI State Application)"
            className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
          />
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              required
              value={authorityName}
              onChange={(e) => setAuthorityName(e.target.value)}
              placeholder="Authority (e.g., GSTN / MCA / FSSAI)"
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
            />
            <input
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              placeholder="Period / FY (e.g., FY 2026-27 Q1)"
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              value={portalUrl}
              onChange={(e) => setPortalUrl(e.target.value)}
              placeholder="Official HTTPS portal URL"
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
            />
            <select
              aria-label="Prefill from official portal"
              value=""
              onChange={(e) => {
                const prt = portals.find((p) => p.portalId === e.target.value);
                if (prt) {
                  setPortalUrl(prt.officialUrl);
                  if (!authorityName) setAuthorityName(prt.authorityName);
                }
              }}
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
            >
              <option value="">Quick-fill official portal...</option>
              {portals.map((p) => (
                <option key={p.portalId} value={p.portalId}>
                  {p.name} ({p.countryCode})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="block space-y-1">
              <span className="text-[10px] opacity-75">Due Date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2 py-1.5 text-[11px]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[10px] opacity-75">Submitted</span>
              <input
                type="date"
                value={submittedDate}
                onChange={(e) => setSubmittedDate(e.target.value)}
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2 py-1.5 text-[11px]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[10px] opacity-75">Follow-Up</span>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2 py-1.5 text-[11px]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[10px] opacity-75">Expected Resp.</span>
              <input
                type="date"
                value={expectedResponseDate}
                onChange={(e) => setExpectedResponseDate(e.target.value)}
                className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2 py-1.5 text-[11px]"
              />
            </label>
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="Reference / ARN / SRN (optional)"
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
            />
            <select
              aria-label="Link supporting vault document"
              value={linkedDocId}
              onChange={(e) => setLinkedDocId(e.target.value)}
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
            >
              <option value="">Attach vault document (optional)</option>
              {documents.map((d) => (
                <option key={d.docId} value={d.docId}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <input
            value={requiredDocsCsv}
            onChange={(e) => setRequiredDocsCsv(e.target.value)}
            placeholder="Required documents checklist (comma-separated)"
            className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Remarks or authority query notes..."
            className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={busy || working}
            className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            Save Filing / Application
          </button>
        </form>

        <div className="space-y-3">
          <h2 className="text-base font-semibold">Tracked Filings &amp; Applications ({filings.length})</h2>
          {filings.length === 0 ? (
            <EmptyStateCard
              icon={<FileCheck2 className="h-5 w-5" />}
              title="No Filings Recorded"
              description="Track statutory filings, licence applications, acknowledgements, and follow-up dates here."
            />
          ) : (
            filings.map((f) => {
              const isEditing = editingFilingId === f.filingId;
              return (
                <div
                  key={f.filingId}
                  className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold">{f.title}</p>
                        {f.recordType && <StatusBadge label={f.recordType} tone="neutral" />}
                      </div>
                      <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                        {f.authorityName}
                        {f.periodLabel ? ` · ${f.periodLabel}` : ''}
                        {f.dueDate ? ` · Due: ${f.dueDate}` : ''}
                        {f.followUpDate ? ` · Follow-up: ${f.followUpDate}` : ''}
                      </p>
                    </div>
                    <StatusBadge label={f.status} tone={statusTone(f.status)} />
                  </div>

                  {f.referenceNumber && (
                    <p className="text-[11px] font-mono-tabular">
                      Ref: <strong>{f.referenceNumber}</strong> · Verification: {f.authorityVerificationStatus}
                    </p>
                  )}
                  {f.rejectionReason && (
                    <p className="text-[11px] text-[#8C3F31] dark:text-[#F0ADA0]">
                      <strong>Rejection Reason:</strong> {f.rejectionReason}
                    </p>
                  )}
                  {f.remarks && (
                    <p className="text-[11px] text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">{f.remarks}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <div className="flex items-center gap-2">
                      <StatusBadge label={f.authorityVerificationStatus} tone="neutral" />
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingFilingId(null) : openEditFiling(f))}
                        className="underline text-[#7D622D] dark:text-[#C8A96B] cursor-pointer"
                      >
                        {isEditing ? 'Cancel Update' : 'Update Status / Ref'}
                      </button>
                    </div>
                    {f.portalUrl && (
                      <a
                        href={f.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                      >
                        Open Official Portal <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  {isEditing && (
                    <div className="rounded-[4px] bg-[#F2E8D6]/50 dark:bg-[#2B221E] p-3 space-y-2 text-xs">
                      <div className="grid sm:grid-cols-2 gap-2">
                        <select
                          aria-label="Update filing status"
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                          className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#251D19] px-2 py-1.5 text-xs"
                        >
                          {FILING_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {formatEnumLabel(st)}
                            </option>
                          ))}
                        </select>
                        <input
                          value={editRef}
                          onChange={(e) => setEditRef(e.target.value)}
                          placeholder="Reference / ARN / SRN"
                          className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        <input
                          type="date"
                          value={editFollowUp}
                          onChange={(e) => setEditFollowUp(e.target.value)}
                          aria-label="Follow up date"
                          className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2 py-1.5 text-xs"
                        />
                        <input
                          value={editStatusNote}
                          onChange={(e) => setEditStatusNote(e.target.value)}
                          placeholder="Status history note"
                          className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      {editStatus === 'REJECTED' && (
                        <input
                          value={editRejectionReason}
                          onChange={(e) => setEditRejectionReason(e.target.value)}
                          placeholder="Rejection reason from authority"
                          className="w-full rounded-[4px] border border-[#9E4C3C]/50 bg-transparent px-2.5 py-1.5 text-xs"
                        />
                      )}
                      <input
                        value={editRemarks}
                        onChange={(e) => setEditRemarks(e.target.value)}
                        placeholder="Updated remarks"
                        className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={working}
                        onClick={() => void handleSaveFilingUpdate(f.filingId)}
                        className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Save Filing Update
                      </button>
                    </div>
                  )}

                  {f.statusHistory && f.statusHistory.length > 0 && (
                    <div className="border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pt-2 text-[11px] space-y-0.5">
                      <p className="font-semibold flex items-center gap-1">
                        <History className="h-3 w-3" /> Status Timeline ({f.statusHistory.length})
                      </p>
                      {f.statusHistory.map((h, i) => (
                        <p key={i} className="font-mono-tabular opacity-80">
                          {h.changedAt.slice(0, 10)} · {h.status}
                          {h.note ? ` — ${h.note}` : ''}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
