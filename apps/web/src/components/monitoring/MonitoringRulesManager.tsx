import { useState } from 'react';
import { Loader2, Pause, Play, Plus, Trash2 } from 'lucide-react';
import type {
  MonitoringPresetDto,
  MonitoringRuleDto,
  SectorGroupDto,
} from '../../services/monitoring/monitoringApiClient.ts';
import {
  createMonitoringRule,
  deleteMonitoringRule,
  enableMonitoringPresets,
  updateMonitoringRule,
} from '../../services/monitoring/monitoringApiClient.ts';
import { StatusBadge } from '../workspace/WorkspacePrimitives.tsx';

interface Props {
  readonly businessId: string;
  readonly rules: readonly MonitoringRuleDto[];
  readonly presets: readonly MonitoringPresetDto[];
  readonly sectors: readonly SectorGroupDto[];
  readonly onChanged: () => void;
}

export function MonitoringRulesManager({
  businessId,
  rules,
  presets,
  sectors,
  onChanged,
}: Props) {
  const [name, setName] = useState('');
  const [sectorId, setSectorId] = useState(sectors[0]?.id ?? 'manufacturing');
  const [countriesText, setCountriesText] = useState('IN');
  const [keywordsText, setKeywordsText] = useState('');
  const [minScore, setMinScore] = useState(45);
  const [cooldownMinutes, setCooldownMinutes] = useState(120);
  const [officialOnly, setOfficialOnly] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleEnablePreset(presetId: string) {
    setBusyId(presetId);
    setError(null);
    setFeedback(null);
    const res = await enableMonitoringPresets(businessId, [presetId]);
    setBusyId(null);
    if (!res.ok) {
      setError(res.error?.message ?? 'Unable to enable preset rule.');
      return;
    }
    setFeedback('Preset rule activated.');
    onChanged();
  }

  async function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setFeedback(null);

    const countries = countriesText
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[A-Z]{2,3}$/.test(s));
    const keywords = keywordsText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);

    const res = await createMonitoringRule(businessId, {
      name,
      countries,
      sectors: sectorId ? [sectorId] : [],
      keywords,
      minimumRelevanceScore: minScore,
      cooldownMinutes,
      officialSourcesOnly: officialOnly,
      deliveryChannels: ['in_app'],
    });
    setCreating(false);
    if (!res.ok) {
      setError(res.error?.message ?? 'Could not create monitoring rule.');
      return;
    }
    setName('');
    setKeywordsText('');
    setFeedback('Custom monitoring rule created.');
    onChanged();
  }

  async function handleTogglePause(rule: MonitoringRuleDto) {
    setBusyId(rule.id);
    setError(null);
    const res = await updateMonitoringRule(businessId, rule.id, { isPaused: !rule.isPaused });
    setBusyId(null);
    if (!res.ok) {
      setError(res.error?.message ?? 'Failed to update rule state.');
      return;
    }
    onChanged();
  }

  async function handleDelete(ruleId: string) {
    setBusyId(ruleId);
    setError(null);
    const res = await deleteMonitoringRule(businessId, ruleId);
    setBusyId(null);
    if (!res.ok) {
      setError(res.error?.message ?? 'Failed to delete monitoring rule.');
      return;
    }
    onChanged();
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

      {/* One-Click Presets */}
      <div className="neo-card rounded-[8px] p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Recommended Monitoring Presets
          </h2>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Pre-scoped rules bound to approved Phase 03 sources with duplicate suppression and cooldown guards.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {presets.map((preset) => {
            const active = rules.some((r) => r.presetId === preset.presetId && !r.isPaused);
            return (
              <div
                key={preset.presetId}
                className="neo-inset-well rounded-[6px] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                      {preset.name}
                    </span>
                    <StatusBadge label={active ? 'ACTIVE' : 'AVAILABLE'} tone={active ? 'olive' : 'neutral'} />
                  </div>
                  <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                    {preset.description}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono-tabular text-[#7D622D] dark:text-[#C8A96B]">
                    Min score {preset.defaultMinimumRelevanceScore} &middot; Cooldown {preset.defaultCooldownMinutes}m
                  </span>
                  <button
                    type="button"
                    disabled={active || busyId === preset.presetId}
                    onClick={() => void handleEnablePreset(preset.presetId)}
                    className="neo-btn-secondary rounded-[4px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {busyId === preset.presetId ? 'Activating…' : active ? 'Enabled' : 'Enable Preset'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Rule Builder */}
      <form onSubmit={(e) => void handleCreateRule(e)} className="neo-card rounded-[8px] p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Create Custom Monitoring Rule
          </h2>
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            Requires at least one concrete country, sector, or keyword filter (broad catch-all rules are rejected).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label htmlFor="rule-name" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
              Rule Name
            </label>
            <input
              id="rule-name"
              required
              minLength={3}
              maxLength={90}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Textiles PLI & Export Tariffs"
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
            />
          </div>
          <div>
            <label htmlFor="rule-sector" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
              Target Sector
            </label>
            <select
              id="rule-sector"
              value={sectorId}
              onChange={(e) => setSectorId(e.target.value)}
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
            >
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rule-countries" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
              Countries (ISO, comma-separated)
            </label>
            <input
              id="rule-countries"
              value={countriesText}
              onChange={(e) => setCountriesText(e.target.value)}
              placeholder="IN, WLD, AE"
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs font-mono-tabular text-[#3B2F2A] dark:text-[#F2E8D6]"
            />
          </div>
          <div>
            <label htmlFor="rule-keywords" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
              Keywords (comma-separated)
            </label>
            <input
              id="rule-keywords"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="PLI, export, duty drawback"
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs text-[#3B2F2A] dark:text-[#F2E8D6]"
            />
          </div>
          <div>
            <label htmlFor="rule-score" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
              Minimum Score (20–95)
            </label>
            <input
              id="rule-score"
              type="number"
              min={20}
              max={95}
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs font-mono-tabular text-[#3B2F2A] dark:text-[#F2E8D6]"
            />
          </div>
          <div>
            <label htmlFor="rule-cooldown" className="block text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#7D622D] dark:text-[#C8A96B] mb-1">
              Cooldown (Minutes, 15–10080)
            </label>
            <input
              id="rule-cooldown"
              type="number"
              min={15}
              max={10080}
              value={cooldownMinutes}
              onChange={(e) => setCooldownMinutes(Number(e.target.value))}
              className="neo-inset-well w-full rounded-[4px] px-3 py-2 text-xs font-mono-tabular text-[#3B2F2A] dark:text-[#F2E8D6]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={officialOnly}
              onChange={(e) => setOfficialOnly(e.target.checked)}
              className="h-4 w-4 accent-[#C8A96B]"
            />
            <span>Official government, central bank &amp; multilateral releases only</span>
          </label>
          <button
            type="submit"
            disabled={creating}
            className="neo-btn-primary inline-flex items-center gap-2 rounded-[4px] px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Add Monitoring Rule
          </button>
        </div>
      </form>

      {/* Active Rules Table */}
      <div className="neo-card rounded-[8px] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
            Configured Rules ({rules.length})
          </h2>
        </div>

        {rules.length === 0 ? (
          <p className="text-xs text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
            No monitoring rules configured yet. Enable a preset above or add a custom rule.
          </p>
        ) : (
          <div className="space-y-2.5">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className="neo-inset-well rounded-[6px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#3B2F2A] dark:text-[#FAF7F2]">
                      {rule.name}
                    </span>
                    <StatusBadge
                      label={rule.isPaused ? 'PAUSED' : 'ACTIVE'}
                      tone={rule.isPaused ? 'bronze' : 'olive'}
                    />
                    {rule.officialSourcesOnly && (
                      <StatusBadge label="OFFICIAL ONLY" tone="neutral" />
                    )}
                  </div>
                  <p className="text-xs font-mono-tabular text-[#3B2F2A]/75 dark:text-[#F2E8D6]/75">
                    Countries: {rule.countries.join(', ') || 'Any'} &middot; Sectors:{' '}
                    {rule.sectors.join(', ') || 'Any'} &middot; Min Score: {rule.minimumRelevanceScore}{' '}
                    &middot; Triggers: {rule.triggerCount}
                  </p>
                  {rule.keywords.length > 0 && (
                    <p className="text-[11px] text-[#7D622D] dark:text-[#C8A96B]">
                      Keywords: {rule.keywords.join(', ')}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === rule.id}
                    onClick={() => void handleTogglePause(rule)}
                    className="neo-btn-secondary inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {rule.isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    {rule.isPaused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === rule.id}
                    onClick={() => void handleDelete(rule.id)}
                    aria-label={`Delete rule ${rule.name}`}
                    className="neo-btn-secondary inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer text-[#9E4C3C] dark:text-[#F0ADA0] disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
