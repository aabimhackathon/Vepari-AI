import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, CheckCheck, ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { BusinessIntelligenceProfileForm } from '../../components/monitoring/BusinessIntelligenceProfileForm.tsx';
import { MonitoringRulesManager } from '../../components/monitoring/MonitoringRulesManager.tsx';
import { NotificationSettingsPanel } from '../../components/monitoring/NotificationSettingsPanel.tsx';
import { SectorIntelligenceDashboard } from '../../components/monitoring/SectorIntelligenceDashboard.tsx';
import {
  EmptyStateCard,
  StatusBadge,
  TabStrip,
  WorkspacePageHeader,
} from '../../components/workspace/WorkspacePrimitives.tsx';
import {
  fetchMonitoringCatalog,
  fetchMonitoringNotifications,
  fetchMonitoringOverview,
  generateMonitoringDigest,
  isSafeExternalHttpsUrl,
  markMonitoringNotificationRead,
  type DigestBatchDto,
  type MonitoringOverviewDto,
  type NotificationRecordDto,
  type SectorGroupDto,
} from '../../services/monitoring/monitoringApiClient.ts';

type MonitoringTab = 'sector' | 'rules' | 'inbox' | 'settings' | 'profile';

export default function MonitoringPage() {
  const { activeBusinessId, activeMembership } = useAuth();
  const businessId = activeBusinessId ?? 'default-workspace';

  const [tab, setTab] = useState<MonitoringTab>('sector');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<MonitoringOverviewDto | null>(null);
  const [sectors, setSectors] = useState<readonly SectorGroupDto[]>([]);

  // Notification Centre state (View C)
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'important'>('all');
  const [notifCategory, setNotifCategory] = useState('all');
  const [notifications, setNotifications] = useState<readonly NotificationRecordDto[]>([]);
  const [digest, setDigest] = useState<DigestBatchDto | null>(null);
  const [digestMessage, setDigestMessage] = useState<string | null>(null);
  const [digestBusy, setDigestBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [catRes, ovRes] = await Promise.all([
      fetchMonitoringCatalog(),
      fetchMonitoringOverview(businessId),
    ]);
    setLoading(false);

    if (catRes.ok && catRes.data) {
      setSectors(catRes.data.sectors);
    }
    if (!ovRes.ok || !ovRes.data) {
      setOverview(null);
      setError(ovRes.error?.message ?? 'Monitoring gateway unavailable.');
      return;
    }
    setOverview(ovRes.data);
    setNotifications(ovRes.data.recentNotifications);
    setDigest(ovRes.data.latestDigest);
  }, [businessId]);

  const loadFilteredInbox = useCallback(async () => {
    const res = await fetchMonitoringNotifications(businessId, {
      filter: notifFilter,
      category: notifCategory,
      page: 1,
    });
    if (res.ok && res.data) {
      setNotifications(res.data.items);
    }
  }, [businessId, notifCategory, notifFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (tab === 'inbox' && overview) {
      void loadFilteredInbox();
    }
  }, [tab, overview, loadFilteredInbox]);

  async function handleMarkRead(notificationId?: string) {
    const res = await markMonitoringNotificationRead(businessId, notificationId);
    if (res.ok) {
      await loadAll();
      await loadFilteredInbox();
    }
  }

  async function handleGenerateDigest(cadence: 'daily_digest' | 'weekly_digest') {
    setDigestBusy(true);
    setDigestMessage(null);
    const res = await generateMonitoringDigest(businessId, cadence);
    setDigestBusy(false);
    if (!res.ok || !res.data) {
      setDigestMessage(res.error?.message ?? 'Unable to generate digest.');
      return;
    }
    if (res.data.suppressed || !res.data.digest) {
      setDigest(null);
      setDigestMessage('Digest suppressed cleanly because there are zero new matching items in this window.');
      return;
    }
    setDigest(res.data.digest);
    setDigestMessage(
      `Generated ${cadence === 'daily_digest' ? 'daily' : 'weekly'} digest with ${res.data.digest.totalItems} item(s).`,
    );
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Phase 04 · Sector Intelligence & Monitoring"
        title="Sector Monitoring & Personalised Alerts"
        subtitle={`Explainable relevance scoring, configurable monitoring rules, and multi-channel alert governance for ${activeMembership?.legalName ?? 'your active business'}.`}
        actions={
          <div className="flex items-center gap-2">
            {overview && (
              <StatusBadge
                label={`${overview.unreadCount} UNREAD`}
                tone={overview.unreadCount > 0 ? 'bronze' : 'olive'}
              />
            )}
            <Link
              to="/app/industry-directory"
              className="neo-btn-secondary inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            >
              Industry Taxonomy
            </Link>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadAll()}
              className="neo-btn-secondary inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Refresh
            </button>
          </div>
        }
      />

      <TabStrip<MonitoringTab>
        ariaLabel="Phase 04 monitoring workspace sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'sector', label: 'Sector Intelligence' },
          { id: 'rules', label: `My Monitoring (${overview?.rules.length ?? 0})` },
          { id: 'inbox', label: `Notification Centre (${overview?.unreadCount ?? 0})` },
          { id: 'settings', label: 'Notification Settings' },
          { id: 'profile', label: 'Business Profile' },
        ]}
      />

      {loading && !overview ? (
        <div className="neo-inset-well rounded-[8px] p-10 flex items-center justify-center gap-2 text-sm text-[#7D622D] dark:text-[#C8A96B]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading sector monitoring profile and alert rules…</span>
        </div>
      ) : error && !overview ? (
        <EmptyStateCard
          title="Monitoring Gateway Unavailable"
          description={error}
          action={
            <button
              type="button"
              onClick={() => void loadAll()}
              className="neo-btn-primary rounded-[4px] px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          }
        />
      ) : overview ? (
        <>
          {tab === 'sector' && (
            <SectorIntelligenceDashboard
              businessId={businessId}
              primarySector={overview.profile.primarySector}
              sectors={sectors}
              onEvaluated={() => void loadAll()}
            />
          )}

          {tab === 'rules' && (
            <MonitoringRulesManager
              businessId={businessId}
              rules={overview.rules}
              presets={overview.presets}
              sectors={sectors}
              onChanged={() => void loadAll()}
            />
          )}

          {tab === 'inbox' && (
            <div className="space-y-5">
              <div className="neo-card rounded-[8px] p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter notifications by state"
                    value={notifFilter}
                    onChange={(e) => setNotifFilter(e.target.value as 'all' | 'unread' | 'important')}
                    className="neo-inset-well rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
                  >
                    <option value="all">All Notifications</option>
                    <option value="unread">Unread Only</option>
                    <option value="important">High Urgency / High Relevance</option>
                  </select>
                  <select
                    aria-label="Filter notifications by category"
                    value={notifCategory}
                    onChange={(e) => setNotifCategory(e.target.value)}
                    className="neo-inset-well rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
                  >
                    <option value="all">All Categories</option>
                    <option value="economy">Economy</option>
                    <option value="government_and_policy">Government &amp; Policy</option>
                    <option value="business_and_industry">Business &amp; Industry</option>
                    <option value="financial_and_regulatory">Financial &amp; Regulatory</option>
                    <option value="global_developments">Global Developments</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={digestBusy}
                    onClick={() => void handleGenerateDigest('daily_digest')}
                    className="neo-btn-secondary rounded-[4px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    Daily Digest Preview
                  </button>
                  <button
                    type="button"
                    disabled={digestBusy}
                    onClick={() => void handleGenerateDigest('weekly_digest')}
                    className="neo-btn-secondary rounded-[4px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    Weekly Digest Preview
                  </button>
                  <button
                    type="button"
                    disabled={overview.unreadCount === 0}
                    onClick={() => void handleMarkRead(undefined)}
                    className="neo-btn-primary inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark All Read
                  </button>
                </div>
              </div>

              {digestMessage && (
                <div role="status" className="rounded-[6px] border border-[#C8A96B]/40 bg-[#C8A96B]/10 px-4 py-3 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]">
                  {digestMessage}
                </div>
              )}

              {digest && digest.entries.length > 0 && (
                <div className="neo-card rounded-[8px] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                      {digest.cadence === 'daily_digest' ? 'Daily' : 'Weekly'} Digest Summary ({digest.totalItems})
                    </h3>
                    <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                      {digest.timezone}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {digest.entries.map((entry) => (
                      <div key={entry.notificationId} className="neo-inset-well rounded-[4px] p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{entry.headline}</p>
                          <p className="text-[11px] font-mono-tabular opacity-75">
                            {entry.sourceName} &middot; Score {entry.relevanceScore}/100
                          </p>
                        </div>
                        {isSafeExternalHttpsUrl(entry.sourceUrl) && (
                          <a
                            href={entry.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-[#7D622D] dark:text-[#C8A96B] hover:underline whitespace-nowrap"
                          >
                            Source
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {notifications.length === 0 ? (
                <EmptyStateCard
                  icon={<Bell className="h-5 w-5" />}
                  title="No Monitoring Notifications Yet"
                  description="Run Evaluate Monitoring Rules in Sector Intelligence to match live Phase 03 updates against your rules."
                />
              ) : (
                <div className="space-y-3">
                  {notifications.map((n) => (
                    <div key={n.id} className="neo-card rounded-[8px] p-4 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge
                              label={n.urgency.toUpperCase()}
                              tone={n.urgency === 'high' ? 'terracotta' : 'bronze'}
                            />
                            <StatusBadge
                              label={n.isRead ? 'READ' : 'UNREAD'}
                              tone={n.isRead ? 'neutral' : 'olive'}
                            />
                            <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                              Score {n.relevanceScore}/100 &middot; {n.sourceName}
                            </span>
                          </div>
                          <h3 className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                            {n.title}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isSafeExternalHttpsUrl(n.sourceUrl) && (
                            <a
                              href={n.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="neo-btn-secondary inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 text-[11px] font-semibold"
                            >
                              Verify <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          {!n.isRead && (
                            <button
                              type="button"
                              onClick={() => void handleMarkRead(n.id)}
                              className="neo-btn-secondary inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                            >
                              <Check className="h-3 w-3" /> Mark Read
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">{n.summary}</p>
                      {n.whyMatched.length > 0 && (
                        <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                          Why matched: {n.whyMatched.join(' ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'settings' && (
            <NotificationSettingsPanel
              businessId={businessId}
              preferences={overview.preferences}
              channels={overview.channels}
              pushSubscriptions={overview.pushSubscriptions}
              onSaved={() => void loadAll()}
              onPushUpdated={() => void loadAll()}
            />
          )}

          {tab === 'profile' && (
            <BusinessIntelligenceProfileForm
              businessId={businessId}
              profile={overview.profile}
              sectors={sectors}
              onSaved={() => void loadAll()}
            />
          )}
        </>
      ) : null}
    </div>
  );
}
