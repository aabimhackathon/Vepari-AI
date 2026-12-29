import type { MarketErrorPayload } from '../contracts/types.js';

const DEFAULT_FIREBASE_PROJECT_ID = 'gen-lang-client-0356651259';

/**
 * Strict allowlist of outbound hosts for server-side market-data requests.
 * Prevents arbitrary URL forwarding / SSRF by construction.
 */
export const ALLOWED_PROVIDER_HOSTS = new Set<string>([
  'api.frankfurter.dev',
  'pro-api.coingecko.com',
  'www.alphavantage.co',
]);

export function assertAllowedOutboundUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    const err = new Error('Invalid outbound provider URL.');
    (err as Error & { code?: string }).code = 'INVALID_PARAMETER';
    throw err;
  }
  if (parsed.protocol !== 'https:') {
    const err = new Error('Only HTTPS outbound provider URLs are permitted.');
    (err as Error & { code?: string }).code = 'INVALID_PARAMETER';
    throw err;
  }
  if (!ALLOWED_PROVIDER_HOSTS.has(parsed.hostname.toLowerCase())) {
    const err = new Error(`Outbound host is not in the market-data allowlist: ${parsed.hostname}`);
    (err as Error & { code?: string }).code = 'FORBIDDEN';
    throw err;
  }
  return parsed;
}

interface RateBucket {
  readonly count: number;
  readonly resetAtMs: number;
}

/**
 * Bounded sliding-window per-client/per-endpoint rate limiter.
 */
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
        // Evict oldest entry to keep memory bounded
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

export const sharedRateLimiter = new EndpointRateLimiter();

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

/**
 * Verify a Firebase ID token for private market-data endpoints.
 *
 * Uses structural/audience/expiry validation followed by Google Identity Toolkit
 * accounts:lookup verification (when FIREBASE_WEB_API_KEY is configured) so
 * forged or revoked tokens are strictly rejected without needing a service account key.
 */
export async function verifyFirebaseIdToken(
  authHeader: string | undefined,
  options?: {
    readonly expectedProjectId?: string;
    readonly webApiKey?: string;
    readonly lookupFetcher?: typeof fetch;
  },
): Promise<{ readonly caller: VerifiedFirebaseCaller | null; readonly error: MarketErrorPayload | null }> {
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

/**
 * Redact potential secrets/keys/URLs from error messages before returning to callers.
 */
export function sanitizeErrorMessage(raw: unknown): string {
  const message = raw instanceof Error ? raw.message : String(raw ?? 'Unexpected error');
  return message
    .replace(/([?&](?:apikey|api_key|key|token|x-cg-pro-api-key)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/CG-[0-9A-Za-z_-]{12,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .slice(0, 240);
}

export class MarketDataError extends Error {
  readonly payload: MarketErrorPayload;
  readonly httpStatus: number;

  constructor(payload: MarketErrorPayload, httpStatus: number) {
    super(sanitizeErrorMessage(payload.message));
    this.payload = {
      ...payload,
      message: sanitizeErrorMessage(payload.message),
    };
    this.httpStatus = httpStatus;
  }
}
