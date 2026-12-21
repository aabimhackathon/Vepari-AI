export type NotificationCategory =
  | 'BUSINESS_ACTIVITY'
  | 'CREDIT_PAYMENT_REMINDER'
  | 'CUSTOMER_PAYMENT_REMINDER'
  | 'BUSINESS_UPDATE'
  | 'INVENTORY_ALERT'
  | 'SYSTEM_ANNOUNCEMENT'
  | 'SECURITY_ALERT'
  | 'ACCOUNT_NOTICE';

const SENSITIVE_PATTERNS: readonly RegExp[] = [
  /\b[A-Z]{5}\d{4}[A-Z]\b/i, // PAN
  /\b\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z0-9][A-Z0-9]\b/i, // GSTIN
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, // Aadhaar-like 12-digit cluster
];

export function validateSafeNotificationPayload(payload: {
  readonly title: string;
  readonly bodySummary: string;
  readonly deepLinkPath?: string;
}): { ok: true } | { ok: false; message: string } {
  const combined = `${payload.title} ${payload.bodySummary}`;
  for (const pattern of SENSITIVE_PATTERNS) {
    if (pattern.test(combined)) {
      return {
        ok: false,
        message: 'Notification text must never contain PAN, GSTIN, Aadhaar, or sensitive tax identifiers.',
      };
    }
  }
  if (payload.deepLinkPath !== undefined) {
    if (!payload.deepLinkPath.startsWith('/') || payload.deepLinkPath.startsWith('//')) {
      return {
        ok: false,
        message: 'Notification deepLinkPath must be a safe internal relative route starting with /.',
      };
    }
  }
  if (payload.title.trim().length < 3 || payload.title.trim().length > 140) {
    return { ok: false, message: 'Notification title must be 3–140 characters.' };
  }
  if (payload.bodySummary.trim().length < 5 || payload.bodySummary.trim().length > 320) {
    return { ok: false, message: 'Notification summary must be 5–320 characters.' };
  }
  return { ok: true };
}
