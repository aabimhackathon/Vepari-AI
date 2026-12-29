import { createHash } from 'node:crypto';
import type { MentorshipErrorPayload } from '../contracts/types.js';
import {
  EndpointRateLimiter,
  assertSafeHttpsUrl as baseAssertSafeHttpsUrl,
  assertValidId as baseAssertValidId,
  buildAllowedCorsOrigins,
  extractBearerToken,
  isIsoDateString,
  isPrivateOrReservedHost,
  isValidIdentifier,
  loadFirebaseAppletConfig,
  resolveCorsOrigin,
  resolveFirebaseProjectConfig,
  sanitizeErrorMessage,
  sanitizePlainText,
  sanitizeStringList,
  sortedPair,
  verifyFirebaseIdToken as baseVerifyFirebaseIdToken,
  type VerifiedFirebaseCaller,
} from '../../../../server/network/dist/security/networkSecurity.js';

export type { VerifiedFirebaseCaller };
export {
  EndpointRateLimiter,
  buildAllowedCorsOrigins,
  extractBearerToken,
  isIsoDateString,
  isPrivateOrReservedHost,
  isValidIdentifier,
  loadFirebaseAppletConfig,
  resolveCorsOrigin,
  resolveFirebaseProjectConfig,
  sanitizeErrorMessage,
  sanitizePlainText,
  sanitizeStringList,
  sortedPair,
};

export const sharedMentorshipRateLimiter = new EndpointRateLimiter(3_000);

export class MentorshipError extends Error {
  readonly payload: MentorshipErrorPayload;
  readonly httpStatus: number;

  constructor(payload: MentorshipErrorPayload, httpStatus: number) {
    super(sanitizeErrorMessage(payload.message));
    this.payload = {
      ...payload,
      message: sanitizeErrorMessage(payload.message),
    };
    this.httpStatus = httpStatus;
  }
}

export function assertValidId(raw: unknown, label: string): string {
  try {
    return baseAssertValidId(raw, label);
  } catch {
    throw new MentorshipError(
      {
        code: 'INVALID_PARAMETER',
        message: `${label} must be 1–128 alphanumeric, underscore, or hyphen characters.`,
      },
      400,
    );
  }
}

export function assertSafeHttpsUrl(
  rawUrl: unknown,
  label: string,
  options?: { readonly allowEmpty?: boolean },
): string {
  try {
    return baseAssertSafeHttpsUrl(rawUrl, label, options);
  } catch (err) {
    const status = (err as { httpStatus?: number }).httpStatus === 403 ? 403 : 400;
    const msg = err instanceof Error ? err.message : `${label} must be a valid HTTPS URL.`;
    throw new MentorshipError(
      {
        code: status === 403 ? 'FORBIDDEN' : 'INVALID_PARAMETER',
        message: msg,
      },
      status,
    );
  }
}

export function mentorshipHash(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex').slice(0, 40);
}

export function relationshipDocId(menteeUid: string, mentorUid: string, requestId: string): string {
  return `rel_${mentorshipHash(`${menteeUid}:${mentorUid}:${requestId}`)}`;
}

export function feedbackDocId(relationshipId: string, authorUid: string): string {
  return `fb_${mentorshipHash(`${relationshipId}:${authorUid}`)}`;
}

export function programmeApplicationDocId(programmeId: string, applicantUid: string): string {
  return `papp_${mentorshipHash(`${programmeId}:${applicantUid}`)}`;
}

export async function verifyFirebaseIdToken(
  authHeader: string | undefined,
  options?: {
    readonly expectedProjectId?: string;
    readonly webApiKey?: string;
    readonly lookupFetcher?: typeof fetch;
  },
): Promise<{
  readonly caller: VerifiedFirebaseCaller | null;
  readonly idToken: string | null;
  readonly error: MentorshipErrorPayload | null;
}> {
  const result = await baseVerifyFirebaseIdToken(authHeader, options);
  if (result.error || !result.caller) {
    return {
      caller: null,
      idToken: null,
      error: {
        code: result.error?.code === 'INTERNAL_ERROR' ? 'INTERNAL_ERROR' : 'UNAUTHORIZED',
        message: result.error?.message ?? 'Authentication required.',
      },
    };
  }
  return {
    caller: result.caller,
    idToken: result.idToken,
    error: null,
  };
}

export function assertVerifiedEmail(caller: VerifiedFirebaseCaller): void {
  if (!caller.emailVerified) {
    throw new MentorshipError(
      {
        code: 'FORBIDDEN',
        message: 'Verified email address required for Phase 10 Mentorship actions.',
      },
      403,
    );
  }
}

export function assertValidTimezone(raw: unknown): string {
  const clean = sanitizePlainText(raw, 80);
  if (!clean) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: 'A valid IANA timezone identifier is required.' },
      400,
    );
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone: clean });
    return clean;
  } catch {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: `Invalid IANA timezone: ${clean}` },
      400,
    );
  }
}

export function assertValidIsoTimestamp(raw: unknown, label: string): string {
  if (typeof raw !== 'string' || raw.trim().length < 10 || raw.trim().length > 40) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: `${label} must be a valid ISO-8601 timestamp.` },
      400,
    );
  }
  const parsed = new Date(raw.trim());
  if (Number.isNaN(parsed.getTime())) {
    throw new MentorshipError(
      { code: 'INVALID_PARAMETER', message: `${label} is not a valid date/time.` },
      400,
    );
  }
  return parsed.toISOString();
}

export function buildMentorshipIcs(params: {
  readonly sessionId: string;
  readonly title: string;
  readonly agenda?: string;
  readonly scheduledStartIso: string;
  readonly durationMinutes: number;
  readonly meetingLink?: string;
  readonly timezone: string;
}): string {
  const start = new Date(params.scheduledStartIso);
  const end = new Date(start.getTime() + params.durationMinutes * 60_000);
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
  const esc = (s: string) => s.replace(/[\\;,]/g, (ch) => `\\${ch}`).replace(/\r?\n/g, '\\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Vepari AI//Phase 10 Mentorship//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${esc(params.sessionId)}@vepari.ai`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(params.title)}`,
    `DESCRIPTION:${esc(`Timezone: ${params.timezone}${params.agenda ? `\\n${params.agenda}` : ''}`)}`,
    ...(params.meetingLink ? [`URL:${esc(params.meetingLink)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}
