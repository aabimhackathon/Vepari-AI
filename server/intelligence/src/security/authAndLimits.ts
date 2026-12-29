import type { IntelligenceErrorPayload } from '../contracts/types.js';

const DEFAULT_FIREBASE_PROJECT_ID = 'gen-lang-client-0356651259';

/**
 * Strict outbound HTTPS host allowlist for Phase 03 intelligence requests.
 * Prevents arbitrary URL proxying and private-network access by construction.
 */
export const ALLOWED_INTELLIGENCE_HOSTS = new Set<string>([
  'api.worldbank.org',
  'search.worldbank.org',
  'api.mospi.gov.in',
  'pib.gov.in',
  'www.federalreserve.gov',
  'www.ecb.europa.eu',
  'www.bis.org',
  'www.wto.org',
  'news.un.org',
  'www.rbi.org.in',
  'www.sebi.gov.in',
  'www.imf.org',
  'api.stlouisfed.org',
  'api.data.gov.in',
  'api.gdeltproject.org',
  'gnews.io',
  'newsdata.io',
]);

export class IntelligenceError extends Error {
  readonly payload: IntelligenceErrorPayload;
  readonly httpStatus: number;

  constructor(payload: IntelligenceErrorPayload, httpStatus: number) {
    super(sanitizeErrorMessage(payload.message));
    this.payload = {
      ...payload,
      message: sanitizeErrorMessage(payload.message),
    };
    this.httpStatus = httpStatus;
  }
}

export function isPrivateOrReservedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(lower) || /^192\.168\./.test(lower) || /^169\.254\./.test(lower)) {
    return true;
  }
  const match172 = /^172\.(\d{1,3})\./.exec(lower);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function assertAllowedOutboundUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new IntelligenceError(
      { code: 'INVALID_PARAMETER', message: 'Invalid outbound intelligence provider URL.' },
      400,
    );
  }
  if (parsed.protocol !== 'https:') {
    throw new IntelligenceError(
      { code: 'INVALID_PARAMETER', message: 'Only HTTPS outbound intelligence URLs are permitted.' },
      400,
    );
  }
  if (isPrivateOrReservedHost(parsed.hostname)) {
    throw new IntelligenceError(
      { code: 'FORBIDDEN', message: 'Private or loopback network destinations are blocked.' },
      403,
    );
  }
  if (!ALLOWED_INTELLIGENCE_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new IntelligenceError(
      {
        code: 'FORBIDDEN',
        message: `Outbound host "${parsed.hostname}" is not in the Phase 03 intelligence allowlist.`,
      },
      403,
    );
  }
  return parsed;
}

/**
 * Validate an external article/document link returned from upstream providers before exposing to UI.
 * Upgrades well-known official http:// URLs ONLY when specifically whitelisted (e.g. worldbank.org);
 * rejects javascript:, data:, vbscript:, file:, and loopback/private hosts.
 */
export function sanitizeExternalReferenceUrl(
  rawUrl: string | null | undefined,
  options?: { readonly upgradeHttpForHosts?: readonly string[] },
): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2000) return null;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (isPrivateOrReservedHost(host)) return null;

    if (parsed.protocol === 'http:' && options?.upgradeHttpForHosts?.some((h) => host === h || host.endsWith(`.${h}`))) {
      parsed.protocol = 'https:';
    }
    if (parsed.protocol !== 'https:') return null;

    // Normalize redundant double slashes in official paths (e.g. ecb.europa.eu//press/...)
    parsed.pathname = parsed.pathname.replace(/\/{2,}/g, '/');
    return parsed.toString();
  } catch {
    return null;
  }
}

interface RateBucket {
  readonly count: number;
  readonly resetAtMs: number;
}

export class EndpointRateLimiter {
  private readonly maxKeys: number;
  private readonly buckets = new Map<string, RateBucket>();

  constructor(maxKeys: number = 2_000) {
    this.maxKeys = maxKeys;
  }

  check(
    clientId: string,
    endpoint: string,
    limit: number,
    windowMs: number,
    nowMs: number = Date.now(),
  ): { readonly allowed: boolean; readonly retryAfterSeconds: number; readonly remaining: number } {
    const key = `${endpoint}:${clientId}`;
    const existing = this.buckets.get(key);

    if (!existing || nowMs >= existing.resetAtMs) {
      if (this.buckets.size >= this.maxKeys) {
        const firstKey = this.buckets.keys().next().value;
        if (firstKey !== undefined) this.buckets.delete(firstKey);
      }
      this.buckets.set(key, { count: 1, resetAtMs: nowMs + windowMs });
      return { allowed: true, retryAfterSeconds: 0, remaining: Math.max(0, limit - 1) };
    }

    if (existing.count >= limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAtMs - nowMs) / 1000)),
        remaining: 0,
      };
    }

    this.buckets.set(key, { count: existing.count + 1, resetAtMs: existing.resetAtMs });
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: Math.max(0, limit - existing.count - 1),
    };
  }

  reset(): void {
    this.buckets.clear();
  }
}

export const sharedIntelligenceRateLimiter = new EndpointRateLimiter();

export interface VerifiedFirebaseCaller {
  readonly uid: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4;
    const padded = pad === 0 ? normalized : `${normalized}${'='.repeat(4 - pad)}`;
    const json = Buffer.from(padded, 'base64').toString('utf8');
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export async function verifyFirebaseIdToken(
  authHeader: string | undefined,
  options?: {
    readonly expectedProjectId?: string;
    readonly webApiKey?: string;
    readonly lookupFetcher?: typeof fetch;
  },
): Promise<{ readonly caller: VerifiedFirebaseCaller | null; readonly error: IntelligenceErrorPayload | null }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      caller: null,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required. Provide a valid Firebase Bearer token.',
      },
    };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const segments = token.split('.');
  if (segments.length !== 3 || !segments[0] || !segments[1] || !segments[2]) {
    return {
      caller: null,
      error: { code: 'UNAUTHORIZED', message: 'Malformed authentication token.' },
    };
  }

  const payload = decodeBase64UrlJson(segments[1]);
  const expectedProjectId =
    options?.expectedProjectId ?? process.env.FIREBASE_PROJECT_ID ?? DEFAULT_FIREBASE_PROJECT_ID;
  const nowSec = Math.floor(Date.now() / 1000);

  if (
    !payload ||
    payload.aud !== expectedProjectId ||
    payload.iss !== `https://securetoken.google.com/${expectedProjectId}` ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec
  ) {
    return {
      caller: null,
      error: { code: 'UNAUTHORIZED', message: 'Invalid or expired Firebase ID token.' },
    };
  }

  const webApiKey = options?.webApiKey ?? process.env.FIREBASE_WEB_API_KEY;
  if (!webApiKey) {
    return {
      caller: null,
      error: {
        code: 'UNAUTHORIZED',
        message:
          'Server-side Firebase ID-token verification is not configured (set FIREBASE_WEB_API_KEY on the server).',
      },
    };
  }

  const doFetch = options?.lookupFetcher ?? fetch;
  try {
    const res = await doFetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
        signal: AbortSignal.timeout(5_000),
      },
    );
    if (!res.ok) {
      return {
        caller: null,
        error: { code: 'UNAUTHORIZED', message: 'Firebase ID token verification rejected.' },
      };
    }
    const body = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const user = body.users?.[0];
    if (!user?.localId || user.disabled) {
      return {
        caller: null,
        error: { code: 'UNAUTHORIZED', message: 'Authenticated user account is invalid or disabled.' },
      };
    }
    return {
      caller: {
        uid: user.localId,
        email: typeof user.email === 'string' ? user.email : null,
        emailVerified: Boolean(user.emailVerified),
      },
      error: null,
    };
  } catch {
    return {
      caller: null,
      error: { code: 'PROVIDER_OUTAGE', message: 'Unable to verify Firebase ID token at this time.' },
    };
  }
}

export function sanitizeErrorMessage(raw: unknown): string {
  const message = raw instanceof Error ? raw.message : String(raw ?? 'Unexpected error');
  return message
    .replace(/([?&](?:apikey|api_key|key|token)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .slice(0, 240);
}
