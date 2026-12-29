import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, Check, FileWarning, Mail, CalendarClock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { hasBusinessPermission } from '../../services/businesses/businessService.ts';
import { listCreditRecordsBounded } from '../../services/accounting/accountingService.ts';
import { computeDocumentExpiryStatus, listVaultDocuments } from '../../services/paperwork/paperworkService.ts';
import { listMyMentorshipBookings } from '../../services/pillars/mentorshipService.ts';
import { listMyNetworkEnquiries } from '../../services/pillars/networkService.ts';
import {
  getMyNotificationPreferences,
  listBusinessNotifications,
  markBusinessNotificationRead,
  saveMyNotificationPreferences,
  type BusinessNotificationRecord,
} from '../../services/notifications/notificationService.ts';
import {
  EmptyStateCard,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
  formatInrFromPaise,
} from '../../components/workspace/WorkspacePrimitives.tsx';

type NotifTab = 'alerts' | 'preferences';

interface ComputedAlert {
  readonly id: string;
  readonly kind: 'CREDIT' | 'DOCUMENT' | 'MENTORSHIP' | 'NETWORK';
  readonly title: string;
  readonly detail: string;
  readonly to: string;
  readonly tone: 'terracotta' | 'bronze' | 'olive';
}

export default function NotificationsPage() {
  const { user, activeBusinessId, activeRole } = useAuth();
  const [tab, setTab] = useState<NotifTab>('alerts');
  const [alerts, setAlerts] = useState<ComputedAlert[]>([]);
  const [persisted, setPersisted] = useState<(BusinessNotificationRecord & { id?: string })[]>([]);
  const [loading, setLoading] = useState(false);

  // Preferences
  const [inApp, setInApp] = useState(true);
  const [news, setNews] = useState(false);
  const [secAlerts, setSecAlerts] = useState(true);
  const [locale, setLocale] = useState('en-IN');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canReadLedger = activeRole ? hasBusinessPermission(activeRole, 'LEDGER_READ') : false;

  const load = useCallback(async () => {
    setLoading(true);
    const today = new Date().toISOString().slice(0, 10);
    const computed: ComputedAlert[] = [];
    try {
      const prefs = await getMyNotificationPreferences().catch(() => null);
      if (prefs) {
        setInApp(prefs.inAppUpdatesEnabled);
        setNews(prefs.productNewsOptIn);
        setSecAlerts(prefs.securityAlertsEnabled);
        setLocale(prefs.localeCode || 'en-IN');
      }

      if (activeBusinessId) {
        const [docs, creds, bizNotifs] = await Promise.all([
          listVaultDocuments(activeBusinessId, 60, activeRole ?? undefined).catch(() => []),
          canReadLedger ? listCreditRecordsBounded(activeBusinessId, undefined, 50).then((r) => r.items).catch(() => []) : Promise.resolve([]),
          listBusinessNotifications(activeBusinessId, 20).then((r) => r.items).catch(() => []),
        ]);
        setPersisted(bizNotifs);

        for (const d of docs) {
          const st = computeDocumentExpiryStatus(d.expiryDate, d.status, today);
          if (st === 'EXPIRED' || st === 'EXPIRING_SOON') {
            computed.push({
              id: `doc_${d.id ?? d.title}`,
              kind: 'DOCUMENT',
              title: st === 'EXPIRED' ? `Expired: ${d.title}` : `Expiring Soon: ${d.title}`,
              detail: d.expiryDate ? `Expiry date: ${d.expiryDate}` : 'Check renewal status in Paperwork Vault.',
              to: '/app/paperwork',
              tone: st === 'EXPIRED' ? 'terracotta' : 'bronze',
            });
          }
        }

        for (const c of creds) {
          if (c.status !== 'SETTLED' && c.outstandingPaise > 0 && c.dueDate < today) {
            computed.push({
              id: `cred_${c.counterpartyName}_${c.dueDate}`,
              kind: 'CREDIT',
              title: `Overdue ${c.direction.toLowerCase()}: ${c.counterpartyName}`,
              detail: `${formatInrFromPaise(c.outstandingPaise)} was due on ${c.dueDate}.`,
              to: '/app/credit',
              tone: 'terracotta',
            });
          }
        }
      }

      if (user) {
        const [bookings, enquiries] = await Promise.all([
          listMyMentorshipBookings(user.uid).catch(() => []),
          listMyNetworkEnquiries(user.uid).catch(() => []),
        ]);
        for (const b of bookings) {
          if (b.status === 'REQUESTED' || b.status === 'CONFIRMED') {
            computed.push({
              id: `mb_${b.id}`,
              kind: 'MENTORSHIP',
              title: `Session (${b.status}): ${b.topic}`,
              detail: `${new Date(b.scheduledStartIso).toLocaleString()} with ${b.mentorUid === user.uid ? b.founderName : b.mentorName}`,
              to: '/app/mentorship',
              tone: b.status === 'CONFIRMED' ? 'olive' : 'bronze',
            });
          }
        }
        for (const enq of enquiries) {
          if (enq.status === 'OPEN' && enq.recipientUid === user.uid) {
            computed.push({
              id: `enq_${enq.id}`,
              kind: 'NETWORK',
              title: `New enquiry: ${enq.subject}`,
              detail: `From ${enq.senderName}`,
              to: '/app/network',
              tone: 'bronze',
            });
          }
        }
      }
      setAlerts(computed);
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId, activeRole, canReadLedger, user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSavePrefs() {
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await saveMyNotificationPreferences({
        inAppUpdatesEnabled: inApp,
        productNewsOptIn: news,
        securityAlertsEnabled: secAlerts,
        localeCode: locale,
      });
      setFeedback('Notification preferences saved to your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save preferences.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Company · Alerts"
        title="Notifications Center"
        subtitle="Real-time alerts computed directly from overdue credit records, expiring vault documents, open network enquiries, and mentorship sessions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/app/monitoring"
              className="neo-btn-secondary rounded-[4px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
            >
              Sector Monitoring &amp; Preferences
            </Link>
            <StatusBadge label={`${alerts.length} ACTIVE`} tone={alerts.length > 0 ? 'bronze' : 'olive'} />
          </div>
        }
      />

      {error && <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-sm text-[#8C3F31] dark:text-[#F0ADA0]">{error}</div>}
      {feedback && <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-sm text-[#3F4D36] dark:text-[#C5D8B7]">{feedback}</div>}

      <TabStrip<NotifTab>
        ariaLabel="Notification tabs"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'alerts', label: `Active Alerts (${alerts.length})` },
          { id: 'preferences', label: 'Preferences' },
        ]}
      />

      {tab === 'alerts' && (
        <div className="space-y-4">
          {!loading && alerts.length === 0 && persisted.length === 0 ? (
            <EmptyStateCard
              icon={<Bell className="h-5 w-5" />}
              title="All clear"
              description="No overdue credit entries, expiring documents, pending enquiries, or upcoming bookings need attention."
            />
          ) : (
            <div className="space-y-3">
              {alerts.map((a) => {
                const Icon =
                  a.kind === 'CREDIT'
                    ? AlertTriangle
                    : a.kind === 'DOCUMENT'
                      ? FileWarning
                      : a.kind === 'MENTORSHIP'
                        ? CalendarClock
                        : Mail;
                return (
                  <Link
                    key={a.id}
                    to={a.to}
                    className="neo-surface-card rounded-[8px] p-4 flex items-start justify-between gap-3 hover:border-[#C8A96B]/50 border border-transparent transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <Icon className="h-4 w-4 shrink-0 mt-0.5 text-[#7D622D] dark:text-[#C8A96B]" />
                      <div>
                        <div className="text-sm font-semibold">{a.title}</div>
                        <div className="text-xs opacity-75">{a.detail}</div>
                      </div>
                    </div>
                    <StatusBadge label={a.kind} tone={a.tone} />
                  </Link>
                );
              })}

              {persisted.map((n, idx) => (
                <div key={n.id ?? idx} className="neo-surface-card rounded-[8px] p-4 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">{n.title}</div>
                    <div className="text-xs opacity-75">{n.bodySummary}</div>
                  </div>
                  {!n.read && activeBusinessId && n.id ? (
                    <button
                      type="button"
                      onClick={() =>
                        void markBusinessNotificationRead(activeBusinessId, n.id!)
                          .then(load)
                          .catch(() => setError('Could not mark notification as read. Please try again.'))
                      }
                      className="neo-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-[4px] cursor-pointer"
                    >
                      <Check className="h-3 w-3" /> Mark Read
                    </button>
                  ) : (
                    <StatusBadge label={n.read ? 'READ' : 'UNREAD'} tone="neutral" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'preferences' && (
        <div className="neo-surface-card rounded-[8px] p-6 max-w-xl space-y-4">
          <p className="text-xs opacity-75">
            Email and background server push fanout are not active under the zero-cost Spark plan. These preferences govern your in-app experience and stored opt-ins.
          </p>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>In-app workspace updates</span>
            <input type="checkbox" checked={inApp} onChange={(e) => setInApp(e.target.checked)} className="h-4 w-4 accent-[#C8A96B]" />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Security & sign-in alerts</span>
            <input type="checkbox" checked={secAlerts} onChange={(e) => setSecAlerts(e.target.checked)} className="h-4 w-4 accent-[#C8A96B]" />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Product updates & announcements opt-in</span>
            <input type="checkbox" checked={news} onChange={(e) => setNews(e.target.checked)} className="h-4 w-4 accent-[#C8A96B]" />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Preferred Locale</span>
            <select value={locale} onChange={(e) => setLocale(e.target.value)} className="neo-inset-well w-full px-3 py-2 text-sm rounded-[4px]">
              <option value="en-IN">English (India)</option>
              <option value="hi-IN">Hindi (India)</option>
              <option value="mr-IN">Marathi (India)</option>
              <option value="ta-IN">Tamil (India)</option>
              <option value="gu-IN">Gujarati (India)</option>
            </select>
          </label>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSavePrefs()}
            className="neo-btn-primary px-5 py-2 text-xs font-semibold rounded-[4px] disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save Preferences'}
          </button>
        </div>
      )}
    </div>
  );
}
