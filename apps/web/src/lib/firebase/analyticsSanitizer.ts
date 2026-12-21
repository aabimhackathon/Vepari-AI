export type VepariAnalyticsEventName =
  | 'app_opened'
  | 'onboarding_started'
  | 'onboarding_completed'
  | 'login_completed'
  | 'feature_accessed'
  | 'navigation_clicked'
  | 'language_changed'
  | 'notification_received'
  | 'notification_opened';

const BLOCKED_PARAM_KEYS = new Set([
  'email',
  'phone',
  'mobile',
  'pan',
  'gstin',
  'aadhaar',
  'password',
  'token',
  'amount',
  'balance',
  'account_number',
  'customer_name',
  'bank_details',
]);

const PII_VALUE_PATTERNS: readonly RegExp[] = [
  /[^\s@]+@[^\s@]+\.[^\s@]+/,
  /\b[A-Z]{5}\d{4}[A-Z]\b/i,
  /\b\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z0-9][A-Z0-9]\b/i,
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  /\b[6-9]\d{9}\b/,
];

export function containsSensitivePiiValue(value: string): boolean {
  return PII_VALUE_PATTERNS.some((pattern) => pattern.test(value));
}

export function sanitizeAnalyticsParams(
  params?: Record<string, string | number | boolean>,
): Record<string, string | number | boolean> {
  if (!params) return {};
  const safe: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    const lower = key.toLowerCase();
    if (BLOCKED_PARAM_KEYS.has(lower)) {
      continue;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim().slice(0, 80);
      if (containsSensitivePiiValue(trimmed)) {
        continue;
      }
      safe[key] = trimmed;
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      if (Number.isFinite(value) || typeof value === 'boolean') {
        safe[key] = value;
      }
    }
  }
  return safe;
}
