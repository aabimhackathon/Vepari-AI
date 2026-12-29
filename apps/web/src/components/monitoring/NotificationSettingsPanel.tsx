import { useState } from 'react';
import { BellRing, Check, Loader2 } from 'lucide-react';
import type {
  ChannelCapabilityDto,
  NotificationChannelDto,
  NotificationFrequencyDto,
  NotificationPreferencesDto,
  WebPushSubscriptionDto,
} from '../../services/monitoring/monitoringApiClient.ts';
import {
  requestExplicitWebPushSubscription,
  updateMonitoringPreferences,
} from '../../services/monitoring/monitoringApiClient.ts';
import { StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

interface Props {
  readonly businessId: string;
  readonly preferences: NotificationPreferencesDto;
  readonly channels: readonly ChannelCapabilityDto[];
  readonly pushSubscriptions: readonly WebPushSubscriptionDto[];
  readonly onSaved: (next: NotificationPreferencesDto) => void;
  readonly onPushUpdated: () => void;
}

const CATEGORY_OPTIONS = [
  { id: 'economy', label: 'Economy & Indicators' },
  { id: 'government_and_policy', label: 'Government & MSME Policy' },
  { id: 'business_and_industry', label: 'Business & Sector News' },
  { id: 'financial_and_regulatory', label: 'Tax, Banking & Regulatory' },
  { id: 'global_developments', label: 'Global Trade & Multilateral' },
] as const;

export function NotificationSettingsPanel({
  businessId,
  preferences,
  channels,
  pushSubscriptions,
  onSaved,
  onPushUpdated,
}: Props) {
  const [enabledChannels, setEnabledChannels] = useState<readonly NotificationChannelDto[]>(
    preferences.enabledChannels,
  );
  const [mutedCategories, setMutedCategories] = useState<readonly string[]>(
    preferences.mutedCategories,
  );
  const [frequency, setFrequency] = useState<NotificationFrequencyDto>(preferences.frequency);
  const [minScore, setMinScore] = useState(preferences.minimumRelevanceScore);
  const [timezone, setTimezone] = useState(preferences.timezone);
  const [quietEnabled, setQuietEnabled] = useState(preferences.quietHours.enabled);
  const [quietStartHour, setQuietStartHour] = useState(preferences.quietHours.startHourLocal);
  const [quietEndHour, setQuietEndHour] = useState(preferences.quietHours.endHourLocal);
  const [bypassHigh, setBypassHigh] = useState(preferences.quietHours.bypassForHighUrgency);
  const [saving, setSaving] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggleChannel(channel: NotificationChannelDto) {
    if (channel === 'in_app') return; // In-app remains baseline active channel
    setEnabledChannels((prev) =>
      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel],
    );
  }

  function toggleMutedCategory(cat: string) {
    setMutedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);

    const res = await updateMonitoringPreferences(businessId, {
      enabledChannels,
      mutedCategories,
      frequency,
      minimumRelevanceScore: minScore,
      timezone,
      quietHours: {
        enabled: quietEnabled,
        startHourLocal: quietStartHour,
        startMinuteLocal: 0,
        endHourLocal: quietEndHour,
        endMinuteLocal: 0,
        bypassForHighUrgency: bypassHigh,
      },
    });
    setSaving(false);
    if (!res.ok || !res.data) {
      setError(res.error?.message ?? 'Unable to save notification settings.');
      return;
    }
    onSaved(res.data.preferences);
    setFeedback('Notification preferences and quiet-hours schedule saved.');
  }

  async function handleEnableBrowserPush() {
    setPushBusy(true);
    setError(null);
    setFeedback(null);
    const res = await requestExplicitWebPushSubscription(businessId);
    setPushBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setFeedback(res.message);
    onPushUpdated();
  }

  function badgeTone(status: string): 'olive' | 'bronze' | 'terracotta' | 'neutral' {
    if (status === 'ACTIVE') return 'olive';
    if (status === 'ACTIVE_WITH_LIMITATIONS' || status === 'REQUIRES_CREDENTIALS') return 'bronze';
    if (status === 'UNAVAILABLE' || status === 'BLOCKED_BY_EXTERNAL_DEPENDENCY') return 'terracotta';
    return 'neutral';
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="rounded-[6px] border border-[#9E4C3C]/40 bg-[#B45B4A]/10 px-4 py-3 text-xs text-[#8C3F31] dark:text-[#F0ADA0]">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="rounded-[6px] border border-[#5A6B4F]/40 bg-[#5A6B4F]/10 px-4 py-3 text-xs text-[#3F4D36] dark:text-[#C5D8B7]">
          {feedback}
        </div>
      )}

      {/* Channel Operational Capability Matrix */}
      <div className="neo-card rounded-[8px] p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Delivery Channels &amp; Live Operational Status
          </h2>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Transparent operational classification for every notification delivery channel.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {channels.map((ch) => (
            <div key={ch.channel} className="neo-inset-well rounded-[6px] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                  {ch.label}
                </span>
                <StatusBadge label={ch.status} tone={badgeTone(ch.status)} />
              </div>
              <p className="text-xs text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
                {ch.description}
              </p>
              <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                Limitations: {ch.limitations}
              </p>
              {ch.requiredCredentials.length > 0 && (
                <p className="text-[11px] font-mono-tabular text-[#3B2F2A]/70 dark:text-[#F2E8D6]/70">
                  Server env keys: {ch.requiredCredentials.join(', ')}
                </p>
              )}
              {ch.channel === 'web_push' && (
                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono-tabular text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                    Active subscriptions: {pushSubscriptions.filter((s) => s.isActive).length}
                  </span>
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={() => void handleEnableBrowserPush()}
                    className="neo-btn-secondary inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {pushBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <BellRing className="h-3.5 w-3.5" />
                    )}
                    Request Push Permission
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Preferences & Quiet Hours Form */}
      <form onSubmit={(e) => void handleSave(e)} className="neo-card rounded-[8px] p-5 space-y-5">
        <h2 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
          Delivery Cadence, Quiet Hours &amp; Relevance Threshold
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="pref-freq" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
              Alert Cadence
            </label>
            <select
              id="pref-freq"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as NotificationFrequencyDto)}
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
            >
              <option value="immediate">Immediate (In-App)</option>
              <option value="daily_digest">Daily Digest Grouping</option>
              <option value="weekly_digest">Weekly Digest Grouping</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-min-score" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
              Min Relevance Score (15–95)
            </label>
            <input
              id="pref-min-score"
              type="number"
              min={15}
              max={95}
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs font-mono-tabular text-[#3B2F2A] dark:text-[#F2E8D6]"
            />
          </div>

          <div>
            <label htmlFor="pref-tz" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
              Quiet-Hours Timezone
            </label>
            <select
              id="pref-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs font-mono-tabular text-[#3B2F2A] dark:text-[#F2E8D6]"
            >
              <option value="Asia/Kolkata">Asia/Kolkata</option>
              <option value="Asia/Dubai">Asia/Dubai</option>
              <option value="Asia/Singapore">Asia/Singapore</option>
              <option value="Europe/London">Europe/London</option>
              <option value="America/New_York">America/New_York</option>
              <option value="UTC">UTC</option>
            </select>
          </div>

          <div className="flex items-end">
            <label className="neo-inset-well w-full rounded-[4px] px-3 py-2 flex items-center justify-between text-xs cursor-pointer">
              <span>Quiet hours enabled</span>
              <input
                type="checkbox"
                checked={quietEnabled}
                onChange={(e) => setQuietEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#C8A96B]"
              />
            </label>
          </div>
        </div>

        {quietEnabled && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pref-qstart" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
                Quiet Hours Start (0–23h)
              </label>
              <input
                id="pref-qstart"
                type="number"
                min={0}
                max={23}
                value={quietStartHour}
                onChange={(e) => setQuietStartHour(Number(e.target.value))}
                className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs font-mono-tabular text-[#3B2F2A] dark:text-[#F2E8D6]"
              />
            </div>
            <div>
              <label htmlFor="pref-qend" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
                Quiet Hours End (0–23h)
              </label>
              <input
                id="pref-qend"
                type="number"
                min={0}
                max={23}
                value={quietEndHour}
                onChange={(e) => setQuietEndHour(Number(e.target.value))}
                className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs font-mono-tabular text-[#3B2F2A] dark:text-[#F2E8D6]"
              />
            </div>
            <div className="flex items-end">
              <label className="neo-inset-well w-full rounded-[4px] px-3 py-2 flex items-center justify-between text-xs cursor-pointer">
                <span>Allow high-urgency bypass</span>
                <input
                  type="checkbox"
                  checked={bypassHigh}
                  onChange={(e) => setBypassHigh(e.target.checked)}
                  className="h-4 w-4 accent-[#C8A96B]"
                />
              </label>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Channel Opt-Ins
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {channels.map((ch) => {
              const checked = enabledChannels.includes(ch.channel);
              const disabled = ch.channel === 'in_app' || ch.status === 'NOT_IMPLEMENTED';
              return (
                <label
                  key={ch.channel}
                  className="neo-inset-well rounded-[4px] px-3 py-2 flex items-center justify-between text-xs cursor-pointer"
                >
                  <span>{ch.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={() => toggleChannel(ch.channel)}
                    className="h-3.5 w-3.5 accent-[#C8A96B]"
                  />
                </label>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B]">
            Mute Categories (Optional)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {CATEGORY_OPTIONS.map((cat) => (
              <label
                key={cat.id}
                className="neo-inset-well rounded-[4px] px-3 py-2 flex items-center justify-between text-xs cursor-pointer"
              >
                <span>Mute {cat.label}</span>
                <input
                  type="checkbox"
                  checked={mutedCategories.includes(cat.id)}
                  onChange={() => toggleMutedCategory(cat.id)}
                  className="h-3.5 w-3.5 accent-[#C8A96B]"
                />
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="neo-btn-primary inline-flex items-center gap-2 rounded-[4px] px-5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          Save Notification Settings
        </button>
      </form>
    </div>
  );
}
