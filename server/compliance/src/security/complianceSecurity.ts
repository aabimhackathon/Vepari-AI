import crypto from 'node:crypto';
import {
  EndpointRateLimiter,
  assertSafeHttpsUrl as networkAssertSafeHttpsUrl,
  assertValidId as networkAssertValidId,
  assertVerifiedEmail as networkAssertVerifiedEmail,
  extractBearerToken,
  isIsoDateString,
  resolveCorsOrigin,
  resolveFirebaseProjectConfig,
  sanitizePlainText,
  sanitizeStringList,
  verifyFirebaseIdToken,
  NetworkError,
  type VerifiedFirebaseCaller,
} from '../../../../server/network/dist/security/networkSecurity.js';
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
  type ComplianceDeadlineRecord,
  type ComplianceErrorPayload,
  type ComplianceRenewalRecord,
} from '../contracts/types.js';

export type { VerifiedFirebaseCaller };
export {
  EndpointRateLimiter,
  extractBearerToken,
  isIsoDateString,
  resolveCorsOrigin,
  resolveFirebaseProjectConfig,
  sanitizePlainText,
  sanitizeStringList,
};

export const sharedComplianceRateLimiter = new EndpointRateLimiter();

export class ComplianceError extends Error {
  readonly payload: ComplianceErrorPayload;
  readonly httpStatus: number;

  constructor(payload: ComplianceErrorPayload, httpStatus: number) {
    super(payload.message);
    this.name = 'ComplianceError';
    this.payload = payload;
    this.httpStatus = httpStatus;
  }
}

export function generateComplianceId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'cmp';
  return `${safePrefix}_${crypto.randomBytes(10).toString('hex')}`;
}

export function assertValidId(raw: unknown, label: string): string {
  try {
    return networkAssertValidId(raw, label);
  } catch (err) {
    if (err instanceof NetworkError) {
      throw new ComplianceError(
        { code: 'VALIDATION_ERROR', message: err.payload.message, field: label },
        400,
      );
    }
    throw err;
  }
}

export function assertSafeHttpsUrl(
  rawUrl: unknown,
  label: string,
  options?: { readonly allowEmpty?: boolean },
): string {
  try {
    return networkAssertSafeHttpsUrl(rawUrl, label, options);
  } catch (err) {
    if (err instanceof NetworkError) {
      throw new ComplianceError(
        { code: 'VALIDATION_ERROR', message: err.payload.message, field: label },
        400,
      );
    }
    throw err;
  }
}

export function assertVerifiedEmail(caller: VerifiedFirebaseCaller): void {
  try {
    networkAssertVerifiedEmail(caller);
  } catch {
    throw new ComplianceError(
      {
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Please verify your email address before accessing compliance workspace actions.',
      },
      403,
    );
  }
}

export async function verifyComplianceCaller(
  authHeader: string | undefined,
  options?: {
    readonly expectedProjectId?: string;
    readonly webApiKey?: string;
    readonly lookupFetcher?: typeof fetch;
  },
): Promise<{
  readonly caller: VerifiedFirebaseCaller;
  readonly idToken: string;
}> {
  const token = extractBearerToken(authHeader);
  if (!token || token.startsWith('demo-') || token.startsWith('mock-')) {
    throw new ComplianceError(
      {
        code: 'UNAUTHENTICATED',
        message: 'A valid Firebase ID token is required to access compliance APIs.',
      },
      401,
    );
  }

  const verified = await verifyFirebaseIdToken(authHeader, options);
  if (!verified.caller || !verified.idToken || verified.error) {
    throw new ComplianceError(
      {
        code: 'UNAUTHENTICATED',
        message: verified.error?.message ?? 'Invalid or expired Firebase ID token.',
      },
      401,
    );
  }

  return { caller: verified.caller, idToken: verified.idToken };
}

export function validateDocumentMetadata(input: {
  readonly fileName: unknown;
  readonly mimeType: unknown;
  readonly fileSizeBytes: unknown;
  readonly storageRefUrl?: unknown;
}): {
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly storageRefUrl?: string;
} {
  const rawName = sanitizePlainText(input.fileName, 180);
  if (!rawName || rawName.includes('..') || rawName.includes('/') || rawName.includes('\\')) {
    throw new ComplianceError(
      {
        code: 'VALIDATION_ERROR',
        message: 'fileName must be a safe base filename without path separators.',
        field: 'fileName',
      },
      400,
    );
  }

  const mimeType = sanitizePlainText(input.mimeType, 100).toLowerCase();
  if (!ALLOWED_DOCUMENT_MIME_TYPES.has(mimeType)) {
    throw new ComplianceError(
      {
        code: 'VALIDATION_ERROR',
        message: 'Unsupported document MIME type. Allowed: PDF, PNG, JPEG, WebP, CSV, TXT, DOCX, XLSX.',
        field: 'mimeType',
      },
      400,
    );
  }

  const fileSizeBytes = Number(input.fileSizeBytes);
  if (!Number.isInteger(fileSizeBytes) || fileSizeBytes < 1 || fileSizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
    throw new ComplianceError(
      {
        code: 'VALIDATION_ERROR',
        message: `fileSizeBytes must be an integer between 1 and ${MAX_DOCUMENT_SIZE_BYTES}.`,
        field: 'fileSizeBytes',
      },
      400,
    );
  }

  const storageRefUrl =
    input.storageRefUrl !== undefined && input.storageRefUrl !== ''
      ? assertSafeHttpsUrl(input.storageRefUrl, 'storageRefUrl', { allowEmpty: false })
      : undefined;

  return { fileName: rawName, mimeType, fileSizeBytes, ...(storageRefUrl ? { storageRefUrl } : {}) };
}

export function getTodayUtcDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function daysBetweenUtc(fromIsoDate: string, toIsoDate: string): number {
  const fromMs = Date.parse(`${fromIsoDate}T00:00:00Z`);
  const toMs = Date.parse(`${toIsoDate}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / (24 * 60 * 60 * 1000));
}

export function deriveRenewalStatus(
  renewal: Pick<ComplianceRenewalRecord, 'expiryDate' | 'reminderDaysBefore' | 'status'>,
  asOfDate: string = getTodayUtcDate(),
): ComplianceRenewalRecord['status'] {
  if (renewal.status === 'RENEWED' || renewal.status === 'DISMISSED' || renewal.status === 'RENEWAL_IN_PROGRESS') {
    return renewal.status;
  }
  const daysLeft = daysBetweenUtc(asOfDate, renewal.expiryDate);
  if (daysLeft < 0) return 'OVERDUE';
  if (daysLeft <= renewal.reminderDaysBefore) return 'DUE_SOON';
  return 'UPCOMING';
}

export function deriveDeadlineStatus(
  deadline: Pick<ComplianceDeadlineRecord, 'dueDate' | 'status'>,
  asOfDate: string = getTodayUtcDate(),
): ComplianceDeadlineRecord['status'] {
  if (deadline.status === 'COMPLETED' || deadline.status === 'DISMISSED') {
    return deadline.status;
  }
  const daysLeft = daysBetweenUtc(asOfDate, deadline.dueDate);
  if (daysLeft < 0) return 'OVERDUE';
  if (daysLeft <= 14) return 'DUE_SOON';
  return 'SCHEDULED';
}

export function computeNextRecurrenceDate(
  dueDate: string,
  recurrence: ComplianceDeadlineRecord['recurrence'],
): string | null {
  if (!recurrence || recurrence === 'NONE') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthsToAdd =
    recurrence === 'MONTHLY'
      ? 1
      : recurrence === 'QUARTERLY'
        ? 3
        : recurrence === 'HALF_YEARLY'
          ? 6
          : 12;
  const targetMonthTotal = year * 12 + monthIndex + monthsToAdd;
  const nextYear = Math.floor(targetMonthTotal / 12);
  const nextMonthIndex = targetMonthTotal % 12;
  // Clamp day to last day of target month (e.g., Jan 31 + 1m -> Feb 28/29)
  const lastDayOfTargetMonth = new Date(Date.UTC(nextYear, nextMonthIndex + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  const nextDate = new Date(Date.UTC(nextYear, nextMonthIndex, clampedDay));
  return nextDate.toISOString().slice(0, 10);
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function buildComplianceCalendarIcs(
  deadlines: readonly ComplianceDeadlineRecord[],
  renewals: readonly ComplianceRenewalRecord[],
  options?: { readonly calendarName?: string },
): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VEPARI AI//Compliance Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(options?.calendarName ?? 'VEPARI AI Compliance Calendar')}`,
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  for (const d of deadlines) {
    if (d.status === 'DISMISSED' || d.status === 'COMPLETED') continue;
    const dateCompact = d.dueDate.replace(/-/g, '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeIcsText(d.deadlineId)}@compliance.vepari.ai`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dateCompact}`,
      `SUMMARY:${escapeIcsText(`[${d.category}] ${d.title}`)}`,
      `DESCRIPTION:${escapeIcsText(
        `Provenance: ${d.provenanceType}. Confirm exact statutory date on official government portal.${d.notes ? ` Notes: ${d.notes}` : ''}`,
      )}`,
      'END:VEVENT',
    );
  }

  for (const r of renewals) {
    if (r.status === 'DISMISSED' || r.status === 'RENEWED') continue;
    const dateCompact = r.expiryDate.replace(/-/g, '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeIcsText(r.renewalId)}@compliance.vepari.ai`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dateCompact}`,
      `SUMMARY:${escapeIcsText(`[RENEWAL] ${r.title}`)}`,
      `DESCRIPTION:${escapeIcsText(
        `Expiry reminder (${r.reminderDaysBefore} days lead). Confirm renewal requirements directly with the issuing authority.${r.notes ? ` Notes: ${r.notes}` : ''}`,
      )}`,
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
