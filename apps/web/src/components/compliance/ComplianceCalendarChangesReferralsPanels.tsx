import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { EmptyStateCard, StatusBadge } from '../workspace/WorkspacePrimitives.tsx';
import {
  complianceApiClient,
  type ComplianceAiAssistDto,
  type ComplianceAssessedChangesResponseDto,
  type ComplianceChecklistDto,
  type ComplianceDeadlineDto,
  type ComplianceFilingDto,
  type ComplianceProfileDto,
  type ComplianceReferralDirectoryDto,
  type ComplianceReferralDto,
  type ComplianceRenewalDto,
} from '../../services/compliance/complianceApiClient.ts';
import {
  DEADLINE_CATEGORIES,
  RECURRENCE_OPTIONS,
  REFERRAL_STATUSES,
  formatEnumLabel,
  statusTone,
} from './complianceUiHelpers.ts';

interface ComplianceCalendarPanelProps {
  readonly activeBusinessId: string | null;
  readonly deadlines: readonly ComplianceDeadlineDto[];
  readonly filings: readonly ComplianceFilingDto[];
  readonly renewals: readonly ComplianceRenewalDto[];
  readonly busy: boolean;
  readonly onReload: () => Promise<void>;
  readonly onError: (msg: string) => void;
  readonly onNotice: (msg: string) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export function ComplianceCalendarPanel({
  activeBusinessId,
  deadlines,
  filings,
  renewals,
  busy,
  onReload,
  onError,
  onNotice,
}: ComplianceCalendarPanelProps) {
  const now = new Date();
  const [viewMode, setViewMode] = useState<'monthly' | 'yearly' | 'list'>('monthly');
  const [selectedYear, setSelectedYear] = useState(now.getUTCFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getUTCMonth());
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'UPCOMING' | 'OVERDUE' | 'COMPLETED'>('ALL');

  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [category, setCategory] = useState('FILING');
  const [priority, setPriority] = useState<'HIGH' | 'MEDIUM' | 'LOW'>('HIGH');
  const [recurrence, setRecurrence] = useState<'NONE' | 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL'>('MONTHLY');
  const [reminderDays, setReminderDays] = useState('7');
  const [notes, setNotes] = useState('');
  const [working, setWorking] = useState(false);

  const unifiedEvents = useMemo(() => {
    const list: {
      readonly id: string;
      readonly source: 'DEADLINE' | 'FILING' | 'RENEWAL';
      readonly title: string;
      readonly date: string;
      readonly category: string;
      readonly status: string;
      readonly priority?: string;
      readonly recurrence?: string;
    }[] = [];

    for (const d of deadlines) {
      list.push({
        id: d.deadlineId,
        source: 'DEADLINE',
        title: d.title,
        date: d.dueDate,
        category: d.category,
        status: d.status,
        priority: d.priority,
        recurrence: d.recurrence,
      });
    }
    for (const f of filings) {
      if (f.dueDate) {
        list.push({
          id: `fil-${f.filingId}`,
          source: 'FILING',
          title: `Filing: ${f.title}`,
          date: f.dueDate,
          category: f.filingCategory ?? 'FILING',
          status: f.status,
        });
      }
    }
    for (const r of renewals) {
      list.push({
        id: `ren-${r.renewalId}`,
        source: 'RENEWAL',
        title: `Renewal: ${r.title}`,
        date: r.expiryDate,
        category: 'RENEWAL',
        status: r.status,
      });
    }
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [deadlines, filings, renewals]);

  const filteredDeadlines = useMemo(() => {
    return deadlines.filter((d) => {
      if (statusFilter === 'OVERDUE') return d.status === 'OVERDUE';
      if (statusFilter === 'COMPLETED') return d.status === 'COMPLETED';
      if (statusFilter === 'UPCOMING') return d.status === 'SCHEDULED' || d.status === 'DUE_SOON';
      return true;
    });
  }, [deadlines, statusFilter]);

  const daysInSelectedMonth = useMemo(() => {
    const count = new Date(Date.UTC(selectedYear, selectedMonth + 1, 0)).getUTCDate();
    const prefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
    return Array.from({ length: count }, (_, i) => {
      const day = i + 1;
      const iso = `${prefix}-${String(day).padStart(2, '0')}`;
      return {
        day,
        iso,
        events: unifiedEvents.filter((e) => e.date === iso),
      };
    });
  }, [selectedYear, selectedMonth, unifiedEvents]);

  const yearlyCounts = useMemo(() => {
    return MONTH_NAMES.map((name, idx) => {
      const prefix = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
      const evs = unifiedEvents.filter((e) => e.date.startsWith(prefix));
      return {
        name,
        monthIdx: idx,
        total: evs.length,
        overdue: evs.filter((e) => e.status === 'OVERDUE').length,
        events: evs,
      };
    });
  }, [selectedYear, unifiedEvents]);

  const handleCreateDeadline = async (e: FormEvent) => {
    e.preventDefault();
    setWorking(true);
    try {
      await complianceApiClient.createDeadline({
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        title: title.trim(),
        dueDate,
        category,
        priority,
        recurrence,
        reminderDaysBefore: Number(reminderDays || 7),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      setTitle('');
      setDueDate('');
      setNotes('');
      onNotice('Compliance deadline scheduled on calendar.');
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not add compliance deadline.');
    } finally {
      setWorking(false);
    }
  };

  const handleCompleteDeadline = async (d: ComplianceDeadlineDto) => {
    setWorking(true);
    try {
      const updated = await complianceApiClient.updateDeadline(d.deadlineId, { status: 'COMPLETED' });
      if (updated.nextRecurringDeadline) {
        onNotice(
          `Completed "${d.title}". Auto-scheduled next ${formatEnumLabel(d.recurrence ?? 'RECURRING')} occurrence for ${updated.nextRecurringDeadline.dueDate}.`,
        );
      } else {
        onNotice(`Marked "${d.title}" completed.`);
      }
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update deadline status.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['monthly', 'yearly', 'list'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`rounded-[4px] border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === mode
                  ? 'bg-[#3B2F2A] text-[#FAF7F2] border-[#3B2F2A] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                  : 'border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20'
              }`}
            >
              {mode === 'monthly' ? 'Monthly View' : mode === 'yearly' ? 'Yearly Overview' : 'Deadline List'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Calendar year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-1.5 text-xs font-mono-tabular"
          >
            {[selectedYear - 1, selectedYear, selectedYear + 1].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          {viewMode === 'monthly' && (
            <select
              aria-label="Calendar month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-1.5 text-xs"
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx}>{m}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => {
              void (async () => {
                try {
                  await complianceApiClient.downloadCalendarIcs();
                  onNotice('Exported compliance calendar (.ics).');
                } catch (err) {
                  onError(err instanceof Error ? err.message : 'Could not export compliance calendar.');
                }
              })();
            }}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C8A96B]/55 px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E]"
          >
            <Download className="h-3.5 w-3.5" /> Export .ics
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleCreateDeadline}
          className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3 h-fit"
        >
          <h2 className="text-base font-semibold">Add Compliance Deadline</h2>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., GSTR-3B Monthly Return Due"
            className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-2 text-xs"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2 py-2 text-xs"
            >
              {DEADLINE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Deadline priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'HIGH' | 'MEDIUM' | 'LOW')}
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2 py-2 text-xs"
            >
              <option value="HIGH">High Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="LOW">Low Priority</option>
            </select>
            <select
              aria-label="Deadline recurrence"
              value={recurrence}
              onChange={(e) =>
                setRecurrence(
                  e.target.value as 'NONE' | 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL',
                )
              }
              className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2 py-2 text-xs"
            >
              {RECURRENCE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r === 'NONE' ? 'One-time' : formatEnumLabel(r)}
                </option>
              ))}
            </select>
          </div>
          <input
            type="number"
            min={0}
            max={365}
            value={reminderDays}
            onChange={(e) => setReminderDays(e.target.value)}
            placeholder="In-app reminder days before"
            className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional statutory note"
            className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={busy || working}
            className="w-full rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            Schedule Deadline
          </button>
        </form>

        <div className="lg:col-span-2 space-y-4">
          {viewMode === 'monthly' && (
            <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                  {MONTH_NAMES[selectedMonth]} {selectedYear} — Unified Deadlines, Filings &amp; Renewals
                </h3>
                <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                  {daysInSelectedMonth.reduce((a, d) => a + d.events.length, 0)} events
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-[11px]">
                {daysInSelectedMonth.map((cell) => (
                  <div
                    key={cell.iso}
                    className={`min-h-[68px] rounded-[4px] border p-1.5 space-y-1 ${
                      cell.events.length > 0
                        ? 'border-[#C8A96B]/60 bg-[#F2E8D6]/50 dark:bg-[#3B221E]/60'
                        : 'border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10'
                    }`}
                  >
                    <p className="font-mono-tabular font-semibold opacity-75">{cell.day}</p>
                    {cell.events.slice(0, 2).map((ev) => (
                      <p
                        key={ev.id}
                        title={`${ev.title} (${ev.status})`}
                        className="truncate rounded px-1 py-0.5 text-[10px] bg-[#3B2F2A]/10 dark:bg-[#C8A96B]/20"
                      >
                        {ev.title}
                      </p>
                    ))}
                    {cell.events.length > 2 && (
                      <p className="text-[10px] font-mono-tabular opacity-70">+{cell.events.length - 2} more</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {viewMode === 'yearly' && (
            <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-3">
              <h3 className="text-sm font-semibold">{selectedYear} Annual Compliance Overview</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {yearlyCounts.map((m) => (
                  <button
                    key={m.name}
                    type="button"
                    onClick={() => {
                      setSelectedMonth(m.monthIdx);
                      setViewMode('monthly');
                    }}
                    className="text-left rounded-[4px] border border-[#3B2F2A]/15 dark:border-[#C8A96B]/25 p-3 hover:border-[#7D622D] cursor-pointer space-y-1"
                  >
                    <p className="text-xs font-semibold">{m.name}</p>
                    <p className="text-lg font-mono-tabular font-semibold">{m.total}</p>
                    <p className="text-[10px] text-[#7D622D] dark:text-[#C8A96B]">
                      {m.overdue > 0 ? `${m.overdue} overdue` : 'Click to inspect'}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Actionable Deadlines List (always accessible for completion & recurrence testing) */}
          <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Deadlines &amp; Completion History ({filteredDeadlines.length})</h3>
              <div className="flex flex-wrap gap-1 text-[11px]">
                {(['ALL', 'UPCOMING', 'OVERDUE', 'COMPLETED'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStatusFilter(f)}
                    className={`rounded-[4px] border px-2 py-0.5 cursor-pointer ${
                      statusFilter === f
                        ? 'bg-[#3B2F2A] text-[#FAF7F2] border-[#3B2F2A] dark:bg-[#C8A96B] dark:text-[#1F1815]'
                        : 'border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            {filteredDeadlines.length === 0 ? (
              <EmptyStateCard
                icon={<Calendar className="h-5 w-5" />}
                title="No Matching Deadlines"
                description="Schedule recurring or one-time compliance deadlines to track upcoming obligations and completion history."
              />
            ) : (
              <div className="space-y-2">
                {filteredDeadlines.map((d) => (
                  <div
                    key={d.deadlineId}
                    className="rounded-[4px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/15 p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold">{d.title}</p>
                        {d.priority && <StatusBadge label={d.priority} tone={statusTone(d.priority)} />}
                        {d.recurrence && d.recurrence !== 'NONE' && (
                          <StatusBadge label={formatEnumLabel(d.recurrence)} tone="neutral" />
                        )}
                      </div>
                      <p className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                        Due: {d.dueDate} · {d.category}
                        {d.completedAt ? ` · Completed: ${d.completedAt.slice(0, 10)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={d.status} tone={statusTone(d.status)} />
                      {d.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          disabled={working}
                          onClick={() => void handleCompleteDeadline(d)}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#5A6B4F]/55 px-2.5 py-1 text-[11px] font-medium cursor-pointer hover:bg-[#5A6B4F]/10"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface RegulatoryChangesPanelProps {
  readonly activeBusinessId: string | null;
  readonly assessedChanges: ComplianceAssessedChangesResponseDto | null;
  readonly profiles: readonly ComplianceProfileDto[];
  readonly selectedProfileId: string;
  readonly onChangeProfile: (profileId: string) => Promise<void>;
  readonly onReload: () => Promise<void>;
  readonly onError: (msg: string) => void;
  readonly onNotice: (msg: string) => void;
}

export function RegulatoryChangesPanel({
  activeBusinessId,
  assessedChanges,
  profiles,
  selectedProfileId,
  onChangeProfile,
  onReload,
  onError,
  onNotice,
}: RegulatoryChangesPanelProps) {
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const handleSaveReview = async (
    changeId: string,
    reviewStatus: 'NEW' | 'UNDER_REVIEW' | 'ACKNOWLEDGED' | 'NOT_APPLICABLE',
    existingNotes?: string,
  ) => {
    setSavingId(changeId);
    try {
      const impactNotes = notesDraft[changeId] ?? existingNotes ?? '';
      await complianceApiClient.saveRegulatoryChangeReview(changeId, {
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        reviewStatus,
        ...(impactNotes.trim() ? { impactNotes: impactNotes.trim() } : {}),
      });
      onNotice(`Saved regulatory review status (${formatEnumLabel(reviewStatus)}).`);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save regulatory review.');
    } finally {
      setSavingId(null);
    }
  };

  const changes = assessedChanges?.changes ?? [];

  return (
    <div className="space-y-5">
      <div className="rounded-[6px] border border-[#C8A96B]/45 bg-[#F2E8D6]/50 dark:bg-[#2B221E]/75 p-4 flex items-start gap-3 text-xs">
        <Info className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold">
            Regulatory Change Intelligence · Live Automated External Scraping Deferred
          </p>
          <p className="text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
            {assessedChanges?.monitoringFeedDisclosure ??
              'Curated regulatory advisories are grounded in verified official government portals linked with Phase 03 Official Policy Portal Directory. Automated live scraping of external government gazettes and external email/SMS alerts remain deferred.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">
          Business-Assessed Regulatory Advisories ({changes.length})
        </h2>
        {profiles.length > 0 && (
          <select
            aria-label="Evaluate relevance for profile"
            value={selectedProfileId}
            onChange={(e) => void onChangeProfile(e.target.value)}
            className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-1.5 text-xs"
          >
            {profiles.map((p) => (
              <option key={p.profileId} value={p.profileId}>
                Relevance for: {p.businessName} ({p.countryCode})
              </option>
            ))}
          </select>
        )}
      </div>

      {changes.length === 0 ? (
        <EmptyStateCard
          icon={<Info className="h-5 w-5" />}
          title="No Regulatory Advisories"
          description="No curated advisories match the selected country filter. Switch to India (IN) or All Jurisdictions."
        />
      ) : (
        <div className="space-y-3">
          {changes.map((c) => (
            <div
              key={c.changeId}
              className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{c.title}</p>
                  <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                    {c.authorityName} · {c.countryCode} · Published {c.publishedDate}
                    {c.effectiveDate ? ` · Effective ${c.effectiveDate}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge label={`RELEVANCE: ${c.businessRelevance}`} tone={statusTone(c.businessRelevance)} />
                  <StatusBadge label={c.severity} tone={statusTone(c.severity)} />
                  <StatusBadge label={c.verificationStatus} tone={statusTone(c.verificationStatus)} />
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">{c.summary}</p>
              {c.impactSummary && (
                <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                  <strong>Potential Operational Impact:</strong> {c.impactSummary}
                </p>
              )}

              <div className="rounded-[4px] bg-[#F2E8D6]/45 dark:bg-[#2B221E] p-2.5 text-[11px] space-y-1">
                <p className="font-semibold">Deterministic Relevance Basis:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {c.relevanceReasons.map((r, idx) => (
                    <li key={idx}>{r}</li>
                  ))}
                </ul>
              </div>

              <div className="grid sm:grid-cols-12 gap-2 items-center pt-2 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10">
                <select
                  aria-label={`Review status for ${c.title}`}
                  value={c.reviewStatus}
                  disabled={savingId === c.changeId}
                  onChange={(e) =>
                    void handleSaveReview(
                      c.changeId,
                      e.target.value as 'NEW' | 'UNDER_REVIEW' | 'ACKNOWLEDGED' | 'NOT_APPLICABLE',
                      c.impactNotes,
                    )
                  }
                  className="sm:col-span-3 rounded-[4px] border border-[#C8A96B]/45 bg-[#FAF7F2] dark:bg-[#2B221E] px-2 py-1.5 text-xs"
                >
                  <option value="NEW">New / Unreviewed</option>
                  <option value="UNDER_REVIEW">Under Review</option>
                  <option value="ACKNOWLEDGED">Acknowledged</option>
                  <option value="NOT_APPLICABLE">Not Applicable</option>
                </select>
                <input
                  value={notesDraft[c.changeId] ?? c.impactNotes ?? ''}
                  onChange={(e) =>
                    setNotesDraft((prev) => ({ ...prev, [c.changeId]: e.target.value }))
                  }
                  placeholder="Record internal impact assessment notes..."
                  className="sm:col-span-6 rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={savingId === c.changeId}
                  onClick={() => void handleSaveReview(c.changeId, c.reviewStatus, c.impactNotes)}
                  className="sm:col-span-3 rounded-[4px] border border-[#3B2F2A]/25 dark:border-[#C8A96B]/40 px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E]"
                >
                  Save Review Notes
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-mono-tabular opacity-75">
                  Source: {c.sourceType ?? 'OFFICIAL_PORTAL'} · {c.provenanceType ?? 'OFFICIAL_FACT'}
                </span>
                <a
                  href={c.officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline"
                >
                  Verify on Official Portal <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {assessedChanges && assessedChanges.phase03PolicyPortals.length > 0 && (
        <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-3">
          <h3 className="text-sm font-semibold">
            Phase 03 Linked Official Policy Portals ({assessedChanges.phase03PolicyPortals.length})
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {assessedChanges.phase03PolicyPortals.map((pp) => (
              <a
                key={pp.code}
                href={pp.officialPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-[4px] border border-[#C8A96B]/30 p-3 hover:border-[#7D622D] space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold truncate">{pp.authorityName}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-[#7D622D] dark:text-[#C8A96B]" />
                </div>
                <p className="text-[11px] opacity-75">{pp.ministryOrBody}</p>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface ProfessionalReferralsPanelProps {
  readonly activeBusinessId: string | null;
  readonly directory: ComplianceReferralDirectoryDto | null;
  readonly referrals: readonly ComplianceReferralDto[];
  readonly busy: boolean;
  readonly onReload: () => Promise<void>;
  readonly onError: (msg: string) => void;
  readonly onNotice: (msg: string) => void;
}

export function ProfessionalReferralsPanel({
  activeBusinessId,
  directory,
  referrals,
  busy,
  onReload,
  onError,
  onNotice,
}: ProfessionalReferralsPanelProps) {
  const [category, setCategory] = useState('CHARTERED_ACCOUNTANT');
  const [contactName, setContactName] = useState('');
  const [organisationName, setOrganisationName] = useState('');
  const [connectionSource, setConnectionSource] = useState<'PHASE_09_NETWORK' | 'PHASE_10_MENTORSHIP' | 'USER_RECORDED'>('USER_RECORDED');
  const [connectionRefId, setConnectionRefId] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');
  const [working, setWorking] = useState(false);

  const handlePrefillOrg = (org: ComplianceReferralDirectoryDto['curatedNetworkOrganisations'][number]) => {
    setConnectionSource('PHASE_09_NETWORK');
    setConnectionRefId(org.organisationId);
    setContactName(org.organisationName);
    setOrganisationName(org.organisationName);
    setNotes(`Phase 09 Curated Institution (${org.organisationType}, ${org.jurisdiction}) — ${org.officialWebsite}`);
    onNotice(`Prefilled referral tracker from Phase 09 organisation "${org.organisationName}".`);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setWorking(true);
    try {
      await complianceApiClient.createReferral({
        ...(activeBusinessId ? { businessId: activeBusinessId } : {}),
        category,
        contactName: contactName.trim(),
        ...(organisationName.trim() ? { organisationName: organisationName.trim() } : {}),
        connectionSource,
        ...(connectionRefId.trim() ? { connectionRefId: connectionRefId.trim() } : {}),
        verificationStatus: connectionSource === 'PHASE_09_NETWORK' ? 'CURATED_INSTITUTION' : 'USER_RECORDED',
        status: 'REQUESTED',
        ...(followUpDate ? { followUpDate } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      setContactName('');
      setOrganisationName('');
      setConnectionRefId('');
      setFollowUpDate('');
      setNotes('');
      onNotice('Compliance professional connection saved.');
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save referral record.');
    } finally {
      setWorking(false);
    }
  };

  const handleUpdateStatus = async (ref: ComplianceReferralDto, nextStatus: string) => {
    setWorking(true);
    try {
      await complianceApiClient.updateReferral(ref.referralId, {
        status: nextStatus,
        statusNote: `Updated status to ${formatEnumLabel(nextStatus)}`,
      });
      onNotice(`Updated connection "${ref.contactName}" to ${formatEnumLabel(nextStatus)}.`);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update referral status.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-[6px] border border-[#C8A96B]/45 bg-[#F2E8D6]/50 dark:bg-[#2B221E]/75 p-4 flex items-start gap-3 text-xs">
        <Users className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold">
            Professional Referrals &amp; Ecosystem Connections · External Credential Verification Deferred
          </p>
          <p className="text-[#3B2F2A]/85 dark:text-[#F2E8D6]/85">
            {directory?.disclosure ??
              'VEPARI AI never fabricates individual Chartered Accountants, Company Secretaries, or lawyers. Use structured professional categories, real Phase 09 curated institutions, and Phase 10 mentorship pathways below.'}
          </p>
        </div>
      </div>

      {/* Professional Categories */}
      {directory && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
          {directory.professionalCategories.map((cat) => (
            <div
              key={cat.categoryId}
              className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-2 text-xs"
            >
              <p className="text-sm font-semibold">{cat.name}</p>
              <p className="text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">{cat.scope}</p>
              <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                <strong>When to consult:</strong> {cat.whenToConsult}
              </p>
              <p className="text-[10px] opacity-75">{cat.verificationDisclosure}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Referral Tracker Form & Saved Records */}
        <div className="space-y-4">
          <form
            onSubmit={handleCreate}
            className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3"
          >
            <h2 className="text-base font-semibold">Track Professional Referral / Consultation</h2>
            <div className="grid sm:grid-cols-2 gap-2">
              <select
                aria-label="Professional category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
              >
                {(directory?.professionalCategories ?? []).map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.name}
                  </option>
                ))}
                <option value="OTHER">Other Professional</option>
              </select>
              <select
                aria-label="Connection source"
                value={connectionSource}
                onChange={(e) =>
                  setConnectionSource(
                    e.target.value as 'PHASE_09_NETWORK' | 'PHASE_10_MENTORSHIP' | 'USER_RECORDED',
                  )
                }
                className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
              >
                <option value="USER_RECORDED">User Recorded Contact</option>
                <option value="PHASE_09_NETWORK">Phase 09 Network Institution</option>
                <option value="PHASE_10_MENTORSHIP">Phase 10 Mentorship Pathway</option>
              </select>
            </div>
            <input
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Professional / Firm / Institution Name"
              className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
            />
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                value={organisationName}
                onChange={(e) => setOrganisationName(e.target.value)}
                placeholder="Organisation / Practice (optional)"
                className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
              />
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                aria-label="Follow-up date"
                className="rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-2.5 py-2 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Scope of compliance query (e.g., GST reconciliation, FSSAI audit prep)..."
              className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={busy || working}
              className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              Save Referral Connection
            </button>
          </form>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Saved Referrals &amp; Consultations ({referrals.length})</h3>
            {referrals.length === 0 ? (
              <EmptyStateCard
                icon={<Users className="h-5 w-5" />}
                title="No Saved Referrals Yet"
                description="Track external compliance professionals, Phase 09 chambers/institutions, or Phase 10 mentors here."
              />
            ) : (
              referrals.map((r) => (
                <div
                  key={r.referralId}
                  className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{r.contactName}</p>
                      <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                        {formatEnumLabel(r.category)} · {formatEnumLabel(r.connectionSource)}
                        {r.followUpDate ? ` · Follow-up: ${r.followUpDate}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge label={r.verificationStatus} tone={statusTone(r.verificationStatus)} />
                      <select
                        aria-label={`Referral status for ${r.contactName}`}
                        value={r.status}
                        disabled={working}
                        onChange={(e) => void handleUpdateStatus(r, e.target.value)}
                        className="rounded-[4px] border border-[#C8A96B]/45 bg-[#FAF7F2] dark:bg-[#2B221E] px-2 py-1 text-[11px]"
                      >
                        {REFERRAL_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {formatEnumLabel(st)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {r.notes && <p className="text-[11px] opacity-80">{r.notes}</p>}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Phase 09 Organisations & Phase 10 Mentorship Links */}
        <div className="space-y-4">
          {directory && (
            <>
              <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">
                    Phase 09 Curated Institutions ({directory.curatedNetworkOrganisations.length})
                  </h3>
                  <Link to="/app/network" className="inline-flex items-center gap-1 text-xs text-[#7D622D] dark:text-[#C8A96B] hover:underline">
                    Open Network <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {directory.curatedNetworkOrganisations.map((org) => (
                    <div
                      key={org.organisationId}
                      className="rounded-[4px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/15 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold">{org.organisationName}</p>
                        <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                          {org.organisationType} · {org.countryCode} · {org.jurisdiction}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handlePrefillOrg(org)}
                          className="rounded-[4px] border border-[#C8A96B]/50 px-2 py-1 text-[11px] cursor-pointer"
                        >
                          Track Connection
                        </button>
                        <a
                          href={org.officialWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#7D622D] dark:text-[#C8A96B]"
                          aria-label={`Open ${org.organisationName} website`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Phase 10 Mentorship Categories</h3>
                  <Link to="/app/mentorship" className="inline-flex items-center gap-1 text-xs text-[#7D622D] dark:text-[#C8A96B] hover:underline">
                    Open Mentorship <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="flex flex-wrap gap-2">
                  {directory.mentorshipCategories.map((mc) => (
                    <Link
                      key={mc.id}
                      to={mc.href}
                      className="inline-flex items-center gap-1 rounded-[4px] border border-[#C8A96B]/40 px-2.5 py-1 text-xs hover:bg-[#F2E8D6]/60 dark:hover:bg-[#3B221E]"
                    >
                      {mc.label} <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface ComplianceAssistancePanelProps {
  readonly countryFilter: string;
  readonly profiles: readonly ComplianceProfileDto[];
  readonly checklists: readonly ComplianceChecklistDto[];
  readonly selectedChecklistId: string | null;
  readonly busy: boolean;
  readonly onReload: () => Promise<void>;
  readonly onError: (msg: string) => void;
  readonly onNotice: (msg: string) => void;
}

export function ComplianceAssistancePanel({
  countryFilter,
  profiles,
  checklists,
  selectedChecklistId,
  busy,
  onReload,
  onError,
  onNotice,
}: ComplianceAssistancePanelProps) {
  const [profileId, setProfileId] = useState(profiles[0]?.profileId ?? '');
  const [prompt, setPrompt] = useState('');
  const [aiResult, setAiResult] = useState<ComplianceAiAssistDto | null>(null);
  const [working, setWorking] = useState(false);

  const activeProfileId = profileId || profiles[0]?.profileId || '';
  const activeChecklistId = selectedChecklistId || checklists.find((c) => c.status !== 'ARCHIVED')?.checklistId || '';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (prompt.trim().length < 5) {
      onError('Enter at least 5 characters describing your compliance preparation question.');
      return;
    }
    setWorking(true);
    try {
      const res = await complianceApiClient.askAiHelper({
        prompt: prompt.trim(),
        countryCode: countryFilter === 'ALL' ? 'IN' : countryFilter,
        ...(activeProfileId ? { profileId: activeProfileId } : {}),
      });
      setAiResult(res);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not prepare compliance helper guide.');
    } finally {
      setWorking(false);
    }
  };

  const handleAddHintToChecklist = async (hint: string) => {
    if (!activeChecklistId) {
      onError('Create an active checklist first in the Checklists tab to add tasks directly.');
      return;
    }
    setWorking(true);
    try {
      await complianceApiClient.addChecklistItem(activeChecklistId, {
        title: `Prepare: ${hint}`.slice(0, 160),
        priority: 'MEDIUM',
        notes: 'Added from Deterministic Compliance Preparation Helper.',
      });
      onNotice(`Added "${hint}" to your active compliance checklist.`);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not add item to checklist.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-[6px] border border-[#C8A96B]/45 bg-[#F2E8D6]/50 dark:bg-[#2B221E] p-4 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#7D622D] dark:text-[#C8A96B]" />
          <span className="text-xs font-semibold uppercase tracking-wider">
            Deterministic Compliance Preparation Helper
          </span>
          <StatusBadge label="UNAVAILABLE_NOT_CONFIGURED" tone="bronze" />
        </div>
        <p className="text-xs text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">
          Live generative AI providers are deferred and not configured. This deterministic helper uses your saved Business Profile and verified official government portal records to explain requirements in plain language, flag missing inputs, and outline document/filing preparation steps without providing legal advice.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-3"
      >
        {profiles.length > 0 && (
          <label className="block space-y-1">
            <span className="text-xs font-medium">Business Profile Context</span>
            <select
              aria-label="Profile context for compliance assistance"
              value={activeProfileId}
              onChange={(e) => setProfileId(e.target.value)}
              className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-[#FAF7F2] dark:bg-[#2B221E] px-2.5 py-2 text-xs"
            >
              <option value="">General jurisdiction guidance (no profile)</option>
              {profiles.map((p) => (
                <option key={p.profileId} value={p.profileId}>
                  {p.businessName} ({p.countryCode} · {formatEnumLabel(p.entityType)})
                </option>
              ))}
            </select>
          </label>
        )}
        <textarea
          rows={3}
          required
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Example: Explain my GST, EPFO, and FSSAI filing steps, missing details, and document prerequisites..."
          className="w-full rounded-[4px] border border-[#3B2F2A]/20 dark:border-[#F2E8D6]/20 bg-transparent px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={busy || working}
          className="rounded-[4px] bg-[#3B2F2A] text-[#FAF7F2] dark:bg-[#C8A96B] dark:text-[#1F1815] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          Generate Profile-Aware Preparation Guide
        </button>
      </form>

      {aiResult && (
        <div className="rounded-[6px] border border-[#3B2F2A]/12 dark:border-[#C8A96B]/20 bg-[#FAF7F2] dark:bg-[#251D19] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">
              Preparation Guide
              {aiResult.profileContextUsed
                ? ` — ${aiResult.profileContextUsed.businessName} (${aiResult.profileContextUsed.countryCode})`
                : ''}
            </h3>
            <StatusBadge label={aiResult.mode} tone="neutral" />
          </div>
          <p className="text-xs text-[#3B2F2A]/82 dark:text-[#F2E8D6]/82">{aiResult.statusMessage}</p>

          {aiResult.missingBusinessInformation && aiResult.missingBusinessInformation.length > 0 && (
            <div className="rounded-[4px] border border-[#C8A96B]/50 bg-[#F2E8D6]/55 dark:bg-[#3B221E]/60 p-3 text-xs space-y-1">
              <p className="font-semibold flex items-center gap-1.5 text-[#7D622D] dark:text-[#C8A96B]">
                <AlertTriangle className="h-3.5 w-3.5" /> Missing Business Information
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                {aiResult.missingBusinessInformation.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          {aiResult.applicabilityExplanations && aiResult.applicabilityExplanations.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[#7D622D] dark:text-[#C8A96B]">
                Plain-Language Requirement Explanations
              </h4>
              <div className="grid md:grid-cols-2 gap-2.5">
                {aiResult.applicabilityExplanations.map((ex) => (
                  <div
                    key={ex.requirementId}
                    className="rounded-[4px] border border-[#3B2F2A]/12 dark:border-[#F2E8D6]/15 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{ex.title}</span>
                      <StatusBadge label={ex.applicability} tone={statusTone(ex.applicability)} />
                    </div>
                    <p className="text-[11px] opacity-85">{ex.plainLanguageExplanation}</p>
                    {ex.deadlineRule && (
                      <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">{ex.deadlineRule}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[#7D622D] dark:text-[#C8A96B]">
                Filing Process Overview
              </h4>
              <ol className="list-decimal pl-4 text-xs space-y-1">
                {(aiResult.filingProcessSummary ?? aiResult.preparationSteps).map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
              {aiResult.deadlineGuidance && aiResult.deadlineGuidance.length > 0 && (
                <div className="pt-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#7D622D] dark:text-[#C8A96B] mb-1">
                    Deadline Guidance
                  </h4>
                  <ul className="list-disc pl-4 text-[11px] space-y-1">
                    {aiResult.deadlineGuidance.map((dg, idx) => (
                      <li key={idx}>{dg}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[#7D622D] dark:text-[#C8A96B]">
                Document Preparation Hints
              </h4>
              <ul className="space-y-1.5 text-xs">
                {aiResult.documentChecklistHints.map((h, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-2 rounded-[4px] border border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 px-2.5 py-1.5">
                    <span>{h}</span>
                    {activeChecklistId && (
                      <button
                        type="button"
                        disabled={working}
                        onClick={() => void handleAddHintToChecklist(h)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7D622D] dark:text-[#C8A96B] hover:underline shrink-0 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> Add Task
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {aiResult.verifiedVsUnverifiedNotice && (
            <p className="text-[11px] rounded-[4px] bg-[#F2E8D6]/45 dark:bg-[#2B221E] p-3">
              <strong>Verified vs Unavailable Information:</strong> {aiResult.verifiedVsUnverifiedNotice}
            </p>
          )}

          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[#7D622D] dark:text-[#C8A96B]">
              Verified Official Portal References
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

          <p className="text-[11px] opacity-75 border-t border-[#3B2F2A]/10 dark:border-[#F2E8D6]/10 pt-2">
            {aiResult.disclaimer}
          </p>
        </div>
      )}
    </div>
  );
}
