import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NetworkErrorPayload } from '../contracts/types.js';
import {
  EndpointRateLimiter,
  isPrivateOrReservedHost,
  sanitizeErrorMessage,
  verifyFirebaseIdToken as baseVerifyFirebaseIdToken,
  type VerifiedFirebaseCaller,
} from '../../../../server/intelligence/dist/security/authAndLimits.js';

export type { VerifiedFirebaseCaller };
export { EndpointRateLimiter, isPrivateOrReservedHost, sanitizeErrorMessage };

export const sharedNetworkRateLimiter = new EndpointRateLimiter(3_000);

interface FirebaseAppletConfig {
  readonly projectId?: string;
  readonly firestoreDatabaseId?: string;
  readonly apiKey?: string;
}

let cachedAppletConfig: FirebaseAppletConfig | null | undefined;

export function loadFirebaseAppletConfig(): FirebaseAppletConfig | null {
  if (cachedAppletConfig !== undefined) return cachedAppletConfig;
  const candidates = [
    resolve(process.cwd(), 'firebase-applet-config.json'),
    resolve(dirname(fileURLToPath(import.meta.url)), '../../../../firebase-applet-config.json'),
  ];
  for (const filePath of candidates) {
    try {
      const raw = readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        cachedAppletConfig = parsed as FirebaseAppletConfig;
        return cachedAppletConfig;
      }
    } catch {
      // Try next candidate path
    }
  }
  cachedAppletConfig = null;
  return null;
}

export function resolveFirebaseProjectConfig(): {
  readonly projectId: string;
  readonly databaseId: string;
  readonly webApiKey: string | null;
} {
  const fileConfig = loadFirebaseAppletConfig();
  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    fileConfig?.projectId ||
    ''
  ).trim();
  const databaseId = (
    process.env.FIRESTORE_DATABASE_ID ||
    fileConfig?.firestoreDatabaseId ||
    ''
  ).trim();
  const webApiKey = (
    process.env.FIREBASE_WEB_API_KEY ||
    fileConfig?.apiKey ||
    ''
  ).trim() || null;

  return { projectId, databaseId, webApiKey };
}

export class NetworkError extends Error {
  readonly payload: NetworkErrorPayload;
  readonly httpStatus: number;

  constructor(payload: NetworkErrorPayload, httpStatus: number) {
    super(sanitizeErrorMessage(payload.message));
    this.payload = {
      ...payload,
      message: sanitizeErrorMessage(payload.message),
    };
    this.httpStatus = httpStatus;
  }
}

export function sanitizePlainText(raw: unknown, maxLength: number = 1000): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/vbscript:/gi, '')
    .replace(/data\s*:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeStringList(
  raw: unknown,
  options: { readonly maxItems: number; readonly maxItemLength?: number },
): string[] {
  if (!Array.isArray(raw)) return [];
  const maxItemLength = options.maxItemLength ?? 120;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    const clean = sanitizePlainText(entry, maxItemLength);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= options.maxItems) break;
  }
  return out;
}

const VALID_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export function isValidIdentifier(raw: unknown): raw is string {
  return typeof raw === 'string' && VALID_ID_PATTERN.test(raw.trim());
}

export function assertValidId(raw: unknown, label: string): string {
  const clean = typeof raw === 'string' ? raw.trim() : '';
  if (!VALID_ID_PATTERN.test(clean)) {
    throw new NetworkError(
      {
        code: 'INVALID_PARAMETER',
        message: `${label} must be 1–128 alphanumeric, underscore, or hyphen characters.`,
      },
      400,
    );
  }
  return clean;
}

function isPrivateIpv6Host(hostname: string): boolean {
  const clean = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return (
    clean === '::1' ||
    clean === '::' ||
    clean.startsWith('fc') ||
    clean.startsWith('fd') ||
    clean.startsWith('fe80:') ||
    clean.startsWith('::ffff:127.') ||
    clean.startsWith('::ffff:10.') ||
    clean.startsWith('::ffff:192.168.') ||
    clean.startsWith('::ffff:169.254.')
  );
}

export function assertSafeHttpsUrl(
  rawUrl: unknown,
  label: string,
  options?: { readonly allowEmpty?: boolean },
): string {
  if (rawUrl === undefined || rawUrl === null || rawUrl === '') {
    if (options?.allowEmpty) return '';
    throw new NetworkError(
      { code: 'INVALID_PARAMETER', message: `${label} is required and must be a valid HTTPS URL.` },
      400,
    );
  }
  if (typeof rawUrl !== 'string') {
    throw new NetworkError(
      { code: 'INVALID_PARAMETER', message: `${label} must be a valid HTTPS URL string.` },
      400,
    );
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    if (options?.allowEmpty) return '';
    throw new NetworkError(
      { code: 'INVALID_PARAMETER', message: `${label} must be a valid HTTPS URL.` },
      400,
    );
  }
  if (trimmed.length > 500 || /[\u0000-\u001F\u007F]/.test(trimmed)) {
    throw new NetworkError(
      { code: 'INVALID_PARAMETER', message: `${label} exceeds maximum length or contains invalid characters.` },
      400,
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new NetworkError(
      { code: 'INVALID_PARAMETER', message: `${label} is not a valid URL.` },
      400,
    );
  }
  if (parsed.protocol !== 'https:') {
    throw new NetworkError(
      { code: 'INVALID_PARAMETER', message: `${label} must use the https:// protocol.` },
      400,
    );
  }
  if (parsed.username || parsed.password) {
    throw new NetworkError(
      { code: 'INVALID_PARAMETER', message: `${label} must not contain embedded credentials.` },
      400,
    );
  }
  if (isPrivateOrReservedHost(parsed.hostname) || isPrivateIpv6Host(parsed.hostname)) {
    throw new NetworkError(
      { code: 'FORBIDDEN', message: `${label} must not target private, loopback, or reserved addresses.` },
      403,
    );
  }
  return parsed.toString();
}

export function networkPairHash(a: string, b: string): string {
  return createHash('sha256').update(`${a}:${b}`, 'utf8').digest('hex').slice(0, 40);
}

export function networkSortedPairHash(a: string, b: string): string {
  return a < b ? networkPairHash(a, b) : networkPairHash(b, a);
}

export function sortedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export function connectionRequestDocId(uidA: string, uidB: string): string {
  return `req_${networkSortedPairHash(uidA, uidB)}`;
}

export function blockDocId(blockerUid: string, blockedUid: string): string {
  return `blk_${networkPairHash(blockerUid, blockedUid)}`;
}

export function conversationDocId(uidA: string, uidB: string): string {
  return `conv_${networkSortedPairHash(uidA, uidB)}`;
}

export function buildAllowedCorsOrigins(extraOrigins?: readonly string[]): Set<string> {
  const allowed = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);
  const envOrigins = (process.env.NETWORK_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const origin of envOrigins) allowed.add(origin);
  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }
  for (const origin of extraOrigins ?? []) {
    if (origin.trim()) allowed.add(origin.trim());
  }
  return allowed;
}

export function resolveCorsOrigin(
  requestOrigin: string | undefined,
  requestHost: string | undefined,
  extraAllowedOrigins?: readonly string[],
): string | null {
  if (!requestOrigin) return null;
  const trimmed = requestOrigin.trim();
  if (!trimmed || trimmed === 'null') return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (requestHost && parsed.host.toLowerCase() === requestHost.trim().toLowerCase()) {
    return parsed.origin;
  }
  const allowlist = buildAllowedCorsOrigins(extraAllowedOrigins);
  return allowlist.has(parsed.origin) ? parsed.origin : null;
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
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
  readonly error: NetworkErrorPayload | null;
}> {
  const token = extractBearerToken(authHeader);
  if (!token) {
    return {
      caller: null,
      idToken: null,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required. Provide a valid Firebase Bearer ID token.',
      },
    };
  }

  // Strictly reject legacy synthetic demo tokens before any parsing
  if (/^demo[-_]/i.test(token)) {
    return {
      caller: null,
      idToken: null,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Synthetic demo tokens are not accepted.',
      },
    };
  }

  const resolved = resolveFirebaseProjectConfig();
  const projectId = options?.expectedProjectId ?? resolved.projectId;
  const webApiKey = options?.webApiKey ?? resolved.webApiKey ?? undefined;

  if (!projectId || !webApiKey) {
    return {
      caller: null,
      idToken: null,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Server-side Firebase ID-token verification is not configured.',
      },
    };
  }

  const result = await baseVerifyFirebaseIdToken(authHeader, {
    expectedProjectId: projectId,
    webApiKey,
    lookupFetcher: options?.lookupFetcher,
  });

  if (result.error || !result.caller) {
    const code = result.error?.code === 'PROVIDER_OUTAGE' ? 'INTERNAL_ERROR' : 'UNAUTHORIZED';
    return {
      caller: null,
      idToken: null,
      error: {
        code,
        message: result.error?.message ?? 'Invalid or expired Firebase ID token.',
      },
    };
  }

  return {
    caller: result.caller,
    idToken: token,
    error: null,
  };
}

export function assertVerifiedEmail(caller: VerifiedFirebaseCaller): void {
  if (!caller.emailVerified) {
    throw new NetworkError(
      {
        code: 'FORBIDDEN',
        message: 'Verified email address required for Phase 09 Network actions.',
      },
      403,
    );
  }
}

export function isIsoDateString(val: unknown): val is string {
  if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  if (!y || !m || !d) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
