import type { MonitoringErrorPayload } from '../contracts/types.js';
import {
  EndpointRateLimiter,
  isPrivateOrReservedHost,
  sanitizeErrorMessage,
  sanitizeExternalReferenceUrl,
  verifyFirebaseIdToken,
  type VerifiedFirebaseCaller,
} from '../../../../server/intelligence/dist/security/authAndLimits.js';

export type { VerifiedFirebaseCaller };
export { EndpointRateLimiter, isPrivateOrReservedHost, sanitizeErrorMessage, verifyFirebaseIdToken };

export const sharedMonitoringRateLimiter = new EndpointRateLimiter(3_000);

export class MonitoringError extends Error {
  readonly payload: MonitoringErrorPayload;
  readonly httpStatus: number;

  constructor(payload: MonitoringErrorPayload, httpStatus: number) {
    super(sanitizeErrorMessage(payload.message));
    this.payload = {
      ...payload,
      message: sanitizeErrorMessage(payload.message),
    };
    this.httpStatus = httpStatus;
  }
}

const VALID_ID_PATTERN = /^[a-zA-Z0-9_-]{2,128}$/;

export function assertValidIdentifier(raw: string | null | undefined, label: string): string {
  const clean = typeof raw === 'string' ? raw.trim() : '';
  if (!VALID_ID_PATTERN.test(clean)) {
    throw new MonitoringError(
      { code: 'INVALID_PARAMETER', message: `${label} must be 2–128 alphanumeric, underscore, or hyphen characters.` },
      400,
    );
  }
  return clean;
}

/**
 * Strips control characters, HTML tags, and script/event handler payloads from
 * user-supplied strings (rule names, keywords, business activities, locality labels).
 */
export function sanitizePlainText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeStringList(
  raw: unknown,
  maxItems: number,
  maxLengthPerItem: number,
): readonly string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = sanitizePlainText(item, maxLengthPerItem);
    if (clean.length < 2) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

/**
 * Validates Web Push endpoint URLs against SSRF:
 * - Strictly HTTPS
 * - Never localhost, loopback, RFC1918 private, or cloud metadata IPs
 * - No credentials embedded in URL
 */
export function validateSafePushEndpointUrl(rawUrl: unknown): URL {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length < 12 || rawUrl.trim().length > 1000) {
    throw new MonitoringError(
      { code: 'UNSAFE_URL', message: 'Web Push subscription endpoint URL is invalid or out of bounds.' },
      400,
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new MonitoringError(
      { code: 'UNSAFE_URL', message: 'Malformed Web Push subscription endpoint URL.' },
      400,
    );
  }
  if (parsed.protocol !== 'https:') {
    throw new MonitoringError(
      { code: 'UNSAFE_URL', message: 'Web Push subscription endpoints must use HTTPS.' },
      400,
    );
  }
  if (parsed.username || parsed.password) {
    throw new MonitoringError(
      { code: 'UNSAFE_URL', message: 'Credentials must not be embedded in Web Push endpoint URLs.' },
      400,
    );
  }
  if (isPrivateOrReservedHost(parsed.hostname)) {
    throw new MonitoringError(
      { code: 'UNSAFE_URL', message: 'Private, loopback, or internal network push endpoints are forbidden.' },
      403,
    );
  }
  return parsed;
}

/**
 * Validates external intelligence source links before storing inside notifications or digests.
 */
export function requireSafeSourceUrl(rawUrl: string | null | undefined): string {
  const safe = sanitizeExternalReferenceUrl(rawUrl, {
    upgradeHttpForHosts: ['worldbank.org'],
  });
  if (!safe) {
    throw new MonitoringError(
      { code: 'UNSAFE_URL', message: 'Source URL rejected by strict HTTPS safety validation.' },
      400,
    );
  }
  return safe;
}

export function assertValidIanaTimezone(rawTz: unknown, fallback = 'Asia/Kolkata'): string {
  const candidate = typeof rawTz === 'string' ? rawTz.trim() : '';
  if (!candidate) return fallback;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    throw new MonitoringError(
      { code: 'INVALID_PARAMETER', message: `Unsupported or invalid IANA timezone "${sanitizePlainText(candidate, 60)}".` },
      400,
    );
  }
}
