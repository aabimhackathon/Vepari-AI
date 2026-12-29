import crypto from 'node:crypto';
import type {
  DigestBatch,
  DigestEntryItem,
  MonitoringRule,
  NotificationChannel,
  NotificationPreferences,
  NotificationRecord,
  NotificationUrgency,
} from '../contracts/types.js';
import { requireSafeSourceUrl } from '../security/monitoringSecurity.js';

export interface LocalTimeParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getLocalTimeParts(date: Date, timezone: string): LocalTimeParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const lookup = (type: string): string =>
    parts.find((p) => p.type === type)?.value ?? '0';

  const rawHour = Number(lookup('hour'));
  return {
    year: Number(lookup('year')),
    month: Number(lookup('month')),
    day: Number(lookup('day')),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(lookup('minute')),
    dayOfWeek: WEEKDAY_MAP[lookup('weekday')] ?? 0,
  };
}

/**
 * Evaluates whether `now` falls inside the configured quiet hours in the user's
 * local IANA timezone. Handles both same-day windows (e.g. 13:00–15:00) and
 * overnight windows wrapping past midnight (e.g. 22:00–07:00).
 */
export function isWithinQuietHours(options: {
  readonly preferences: NotificationPreferences;
  readonly urgency: NotificationUrgency;
  readonly now?: Date;
}): boolean {
  const { preferences, urgency } = options;
  const q = preferences.quietHours;
  if (!q.enabled) return false;
  if (q.bypassForHighUrgency && urgency === 'high') return false;

  const now = options.now ?? new Date();
  const local = getLocalTimeParts(now, preferences.timezone);
  const currentMin = local.hour * 60 + local.minute;
  const startMin = q.startHourLocal * 60 + q.startMinuteLocal;
  const endMin = q.endHourLocal * 60 + q.endMinuteLocal;

  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return currentMin >= startMin && currentMin < endMin;
  }
  // Overnight wrap (e.g., 22:00 to 07:00)
  return currentMin >= startMin || currentMin < endMin;
}

export function computeNotificationDedupKey(options: {
  readonly businessId: string;
  readonly ownerUid: string;
  readonly intelligenceRecordId: string;
}): string {
  return crypto
    .createHash('sha256')
    .update(`${options.businessId}:${options.ownerUid}:${options.intelligenceRecordId}`)
    .digest('hex')
    .slice(0, 32);
}

export function isRuleInCooldown(rule: MonitoringRule, nowMs: number = Date.now()): boolean {
  if (!rule.lastTriggeredAt) return false;
  const lastMs = Date.parse(rule.lastTriggeredAt);
  if (!Number.isFinite(lastMs)) return false;
  const cooldownMs = rule.cooldownMinutes * 60 * 1000;
  return nowMs - lastMs < cooldownMs;
}

const VERIFICATION_WEIGHT: Record<string, number> = {
  officially_confirmed: 5,
  reported_reputable: 3,
  proposed_or_consultation: 2,
  forecast_or_projection: 2,
  preliminary_unverified: 1,
  historical: 1,
};

const URGENCY_WEIGHT: Record<NotificationUrgency, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Groups matching notifications into a concise daily or weekly digest, ranking
 * official high-importance items first and returning `null` if zero qualifying
 * items exist (empty digests are strictly suppressed).
 */
export function buildDigestBatch(options: {
  readonly businessId: string;
  readonly ownerUid: string;
  readonly cadence: 'daily_digest' | 'weekly_digest';
  readonly notifications: readonly NotificationRecord[];
  readonly timezone: string;
  readonly now?: Date;
}): DigestBatch | null {
  const now = options.now ?? new Date();
  const windowHours = options.cadence === 'daily_digest' ? 24 : 24 * 7;
  const windowStart = new Date(now.getTime() - windowHours * 60 * 60 * 1000);

  const qualifying = options.notifications.filter((n) => {
    if (n.businessId !== options.businessId || n.ownerUid !== options.ownerUid) return false;
    if (n.deliveryStatus === 'cancelled') return false;
    const createdMs = Date.parse(n.createdAt);
    return Number.isFinite(createdMs) && createdMs >= windowStart.getTime() && createdMs <= now.getTime();
  });

  if (qualifying.length === 0) {
    return null;
  }

  const sorted = [...qualifying].sort((a, b) => {
    const verDiff =
      (VERIFICATION_WEIGHT[b.verificationStatus] ?? 0) -
      (VERIFICATION_WEIGHT[a.verificationStatus] ?? 0);
    if (verDiff !== 0) return verDiff;
    const urgDiff = URGENCY_WEIGHT[b.urgency] - URGENCY_WEIGHT[a.urgency];
    if (urgDiff !== 0) return urgDiff;
    return b.relevanceScore - a.relevanceScore;
  });

  const entries: DigestEntryItem[] = sorted.slice(0, 25).map((n) => ({
    notificationId: n.id,
    intelligenceRecordId: n.intelligenceRecordId,
    headline: n.title,
    sourceName: n.sourceName,
    sourceUrl: requireSafeSourceUrl(n.sourceUrl),
    category: n.category,
    verificationStatus: n.verificationStatus,
    urgency: n.urgency,
    relevanceScore: n.relevanceScore,
    publishedAt: n.publishedAt,
    whyMatched: n.whyMatched,
  }));

  return {
    id: `digest-${crypto.randomUUID().slice(0, 12)}`,
    businessId: options.businessId,
    ownerUid: options.ownerUid,
    cadence: options.cadence,
    windowStartIso: windowStart.toISOString(),
    windowEndIso: now.toISOString(),
    timezone: options.timezone,
    totalItems: qualifying.length,
    entries,
    generatedAt: now.toISOString(),
  };
}

export interface RetryResult<T> {
  readonly ok: boolean;
  readonly attempts: number;
  readonly result: T | null;
  readonly permanentFailure: boolean;
  readonly errorMessage: string | null;
}

export class PermanentDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PermanentDeliveryError';
  }
}

export class TransientDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TransientDeliveryError';
  }
}

/**
 * Executes a delivery channel call with bounded retries and exponential backoff.
 * Immediately halts on PermanentDeliveryError (e.g., 4xx / invalid subscription)
 * instead of endlessly retrying.
 */
export async function executeWithBoundedBackoff<T>(
  operation: (attemptNumber: number) => Promise<T>,
  options?: {
    readonly maxAttempts?: number;
    readonly baseDelayMs?: number;
    readonly sleep?: (ms: number) => Promise<void>;
  },
): Promise<RetryResult<T>> {
  const maxAttempts = Math.min(5, Math.max(1, options?.maxAttempts ?? 3));
  const baseDelayMs = Math.max(0, options?.baseDelayMs ?? 150);
  const sleep =
    options?.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  let attempt = 0;
  let lastError: string | null = null;

  while (attempt < maxAttempts) {
    attempt += 1;
    try {
      const value = await operation(attempt);
      return {
        ok: true,
        attempts: attempt,
        result: value,
        permanentFailure: false,
        errorMessage: null,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (err instanceof PermanentDeliveryError) {
        return {
          ok: false,
          attempts: attempt,
          result: null,
          permanentFailure: true,
          errorMessage: lastError,
        };
      }
      if (attempt < maxAttempts && baseDelayMs > 0) {
        const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
        await sleep(delayMs);
      }
    }
  }

  return {
    ok: false,
    attempts: attempt,
    result: null,
    permanentFailure: false,
    errorMessage: lastError ?? 'Delivery failed after bounded retry budget.',
  };
}

export function isChannelEnabled(
  preferences: NotificationPreferences,
  channel: NotificationChannel,
): boolean {
  return preferences.enabledChannels.includes(channel);
}
