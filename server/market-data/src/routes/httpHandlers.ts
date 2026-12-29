import crypto from 'node:crypto';
import type { ApiResponse } from '../contracts/types.js';
import {
  EndpointRateLimiter,
  MarketDataError,
  sanitizeErrorMessage,
  sharedRateLimiter,
  verifyFirebaseIdToken,
} from '../security/authAndLimits.js';
import {
  MarketDataService,
  sharedMarketDataService,
} from '../services/marketDataService.js';
import { validateBoundedInteger } from '../validation/marketValidation.js';

export interface MarketHttpRequest {
  readonly method: string;
  readonly pathname: string;
  readonly searchParams: URLSearchParams;
  readonly headers: Readonly<Record<string, string | undefined>>;
  readonly clientIp: string;
}

export interface MarketHttpResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: ApiResponse<unknown>;
}

const BASE_SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

function makeResponse<T>(
  status: number,
  body: ApiResponse<T>,
  cacheControl: string = 'no-store',
  extraHeaders?: Readonly<Record<string, string>>,
): MarketHttpResponse {
  return {
    status,
    headers: {
      ...BASE_SECURITY_HEADERS,
      'Cache-Control': cacheControl,
      ...extraHeaders,
    },
    body,
  };
}

/**
 * Framework-agnostic HTTP handler for strictly allowlisted /api/market/* endpoints.
 *
 * Security controls:
 * - GET-only (no arbitrary mutations or URL forwarding)
 * - Strict route allowlist
 * - Per-client sliding-window rate limiting
 * - Firebase ID-token verification for /api/market/private/*
 * - Secret-redacted error responses
 */
export async function handleMarketDataRequest(
  req: MarketHttpRequest,
  deps?: {
    readonly service?: MarketDataService;
    readonly rateLimiter?: EndpointRateLimiter;
    readonly verifyToken?: typeof verifyFirebaseIdToken;
  },
): Promise<MarketHttpResponse> {
  const requestId = crypto.randomUUID();
  const retrievedAt = new Date().toISOString();
  const service = deps?.service ?? sharedMarketDataService;
  const rateLimiter = deps?.rateLimiter ?? sharedRateLimiter;
  const verifyToken = deps?.verifyToken ?? verifyFirebaseIdToken;

  if (req.method.toUpperCase() !== 'GET') {
    return makeResponse(405, {
      ok: false,
      data: null,
      error: { code: 'INVALID_PARAMETER', message: 'Only HTTP GET is supported on market-data endpoints.' },
      meta: { retrievedAt, cached: false, stale: false, requestId },
    });
  }

  // Normalize subpath strictly under /api/market/
  const rawPath = req.pathname.replace(/\/+$/, '');
  const subPath = rawPath.startsWith('/api/market/')
    ? rawPath.slice('/api/market/'.length)
    : rawPath === '/api/market'
      ? 'overview'
      : null;

  if (subPath === null || subPath.includes('..') || subPath.includes('://')) {
    return makeResponse(404, {
      ok: false,
      data: null,
      error: { code: 'NOT_FOUND', message: 'Unknown market-data endpoint.' },
      meta: { retrievedAt, cached: false, stale: false, requestId },
    });
  }

  // Rate limiting (60 req/min on general public endpoints; 30 req/min on convert/history)
  const isExpensive = subPath === 'fx/history' || subPath === 'crypto/search';
  const rateLimit = rateLimiter.check(
    req.clientIp || 'unknown',
    subPath,
    isExpensive ? 30 : 60,
    60_000,
  );
  if (!rateLimit.allowed) {
    return makeResponse(
      429,
      {
        ok: false,
        data: null,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many market-data requests. Please slow down and try again shortly.',
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        },
        meta: { retrievedAt, cached: false, stale: false, requestId },
      },
      'no-store',
      { 'Retry-After': String(rateLimit.retryAfterSeconds) },
    );
  }

  try {
    // Private endpoints require verified Firebase ID token
    if (subPath.startsWith('private/')) {
      const authHeader = req.headers.authorization ?? req.headers.Authorization;
      const verified = await verifyToken(authHeader);
      if (!verified.caller) {
        return makeResponse(
          verified.error?.code === 'PROVIDER_OUTAGE' ? 503 : 401,
          {
            ok: false,
            data: null,
            error: verified.error ?? {
              code: 'UNAUTHORIZED',
              message: 'Valid Firebase Bearer token required.',
            },
            meta: { retrievedAt, cached: false, stale: false, requestId },
          },
          'no-store',
        );
      }

      if (subPath === 'private/session') {
        return makeResponse(
          200,
          {
            ok: true,
            data: {
              authenticated: true,
              uid: verified.caller.uid,
              emailVerified: verified.caller.emailVerified,
              note: 'Persistent business watchlists and personalised sector alerts belong to Phase 04.',
            },
            error: null,
            meta: { retrievedAt, cached: false, stale: false, requestId },
          },
          'no-store',
        );
      }

      return makeResponse(404, {
        ok: false,
        data: null,
        error: { code: 'NOT_FOUND', message: 'Unknown private market-data endpoint.' },
        meta: { retrievedAt, cached: false, stale: false, requestId },
      });
    }

    // Reject arbitrary URL/host/provider override injection attempts
    for (const forbidden of ['url', 'endpoint', 'host', 'target', 'proxy', 'redirect', 'apikey', 'key']) {
      if (req.searchParams.has(forbidden)) {
        return makeResponse(400, {
          ok: false,
          data: null,
          error: {
            code: 'INVALID_PARAMETER',
            message: `Query parameter "${forbidden}" is not permitted on market-data endpoints.`,
          },
          meta: { retrievedAt, cached: false, stale: false, requestId },
        });
      }
    }

    switch (subPath) {
      case 'overview': {
        const overview = await service.getOverview();
        const stale = overview.fx.rates.some((r) => r.envelope.freshness === 'stale');
        const cached = overview.fx.rates.length > 0 && overview.fx.rates.every((r) => r.cacheHit);
        return makeResponse(
          200,
          { ok: true, data: overview, error: null, meta: { retrievedAt, cached, stale, requestId } },
          'public, max-age=300, s-maxage=900, stale-while-revalidate=3600',
        );
      }

      case 'providers': {
        return makeResponse(
          200,
          {
            ok: true,
            data: {
              providers: service.getProviderRegister(),
              health: service.getProviderHealth(),
            },
            error: null,
            meta: { retrievedAt, cached: true, stale: false, requestId },
          },
          'public, max-age=300',
        );
      }

      case 'currencies': {
        return makeResponse(
          200,
          {
            ok: true,
            data: { currencies: service.getSupportedCurrencies() },
            error: null,
            meta: { retrievedAt, cached: true, stale: false, requestId },
          },
          'public, max-age=86400',
        );
      }

      case 'fx/latest': {
        const base = req.searchParams.get('base') ?? 'INR';
        const quotesParam = req.searchParams.get('quotes');
        const quotes = quotesParam
          ? quotesParam
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;
        const rates = await service.getFxLatest(base, quotes);
        const stale = rates.some((r) => r.envelope.freshness === 'stale');
        const cached = rates.length > 0 && rates.every((r) => r.cacheHit);
        return makeResponse(
          200,
          { ok: true, data: { base: base.trim().toUpperCase(), rates }, error: null, meta: { retrievedAt, cached, stale, requestId } },
          'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600',
        );
      }

      case 'fx/rate': {
        const base = req.searchParams.get('base') ?? '';
        const quote = req.searchParams.get('quote') ?? '';
        const date = req.searchParams.get('date');
        const rate = await service.getFxRate(base, quote, date);
        return makeResponse(
          200,
          {
            ok: true,
            data: rate,
            error: null,
            meta: {
              retrievedAt,
              cached: rate.cacheHit,
              stale: rate.envelope.freshness === 'stale',
              requestId,
            },
          },
          date ? 'public, max-age=86400, s-maxage=86400' : 'public, max-age=300, s-maxage=1800',
        );
      }

      case 'fx/convert': {
        const from = req.searchParams.get('from') ?? '';
        const to = req.searchParams.get('to') ?? '';
        const amount = req.searchParams.get('amount') ?? '';
        const date = req.searchParams.get('date');
        const result = await service.convertFxAmount(from, to, amount, date);
        return makeResponse(
          200,
          {
            ok: true,
            data: result,
            error: null,
            meta: {
              retrievedAt,
              cached: result.rate.cacheHit,
              stale: result.rate.envelope.freshness === 'stale',
              requestId,
            },
          },
          'public, max-age=300',
        );
      }

      case 'fx/history': {
        const base = req.searchParams.get('base') ?? '';
        const quote = req.searchParams.get('quote') ?? '';
        const from = req.searchParams.get('from') ?? '';
        const to = req.searchParams.get('to') ?? '';
        const history = await service.getFxHistory(base, quote, from, to);
        return makeResponse(
          200,
          {
            ok: true,
            data: history,
            error: null,
            meta: {
              retrievedAt,
              cached: history.cacheHit,
              stale: history.freshness === 'stale',
              requestId,
            },
          },
          'public, max-age=3600, s-maxage=86400',
        );
      }

      case 'crypto/markets': {
        const vsCurrency = req.searchParams.get('vs') === 'inr' ? 'inr' : 'usd';
        const page = validateBoundedInteger(req.searchParams.get('page'), 1, 1, 10);
        const perPage = validateBoundedInteger(req.searchParams.get('perPage'), 20, 1, 50);
        const result = await service.getCryptoMarkets({ vsCurrency, page, perPage });
        return makeResponse(
          200,
          {
            ok: true,
            data: { vsCurrency: vsCurrency.toUpperCase(), page, perPage, assets: result.assets },
            error: null,
            meta: { retrievedAt, cached: result.cacheHit, stale: result.stale, requestId },
          },
          'public, max-age=120, s-maxage=300',
        );
      }

      case 'crypto/asset': {
        const id = req.searchParams.get('id') ?? '';
        const asset = await service.getCryptoAsset(id);
        return makeResponse(
          200,
          {
            ok: true,
            data: asset,
            error: null,
            meta: { retrievedAt, cached: true, stale: asset.envelope.freshness === 'stale', requestId },
          },
          'public, max-age=120, s-maxage=300',
        );
      }

      case 'crypto/search': {
        const q = req.searchParams.get('q') ?? '';
        const assets = await service.searchCrypto(q);
        return makeResponse(
          200,
          {
            ok: true,
            data: { query: q.trim(), assets },
            error: null,
            meta: { retrievedAt, cached: true, stale: false, requestId },
          },
          'public, max-age=60',
        );
      }

      case 'securities/indices': {
        return makeResponse(
          200,
          {
            ok: true,
            data: {
              marketSessions: service.getMarketSessions(),
              indices: [],
              status: 'blocked_by_external_dependency',
              message:
                'Real-time NSE/BSE and licensed global index values require exchange-authorised vendor agreements. Zero values are fabricated.',
            },
            error: null,
            meta: { retrievedAt, cached: true, stale: false, requestId },
          },
          'public, max-age=300',
        );
      }

      case 'securities/quote': {
        const symbol = req.searchParams.get('symbol') ?? '';
        const quote = await service.getSecurityQuote(symbol);
        return makeResponse(
          200,
          {
            ok: true,
            data: quote,
            error: null,
            meta: {
              retrievedAt,
              cached: true,
              stale: quote.envelope.freshness === 'stale',
              requestId,
            },
          },
          'public, max-age=300, s-maxage=3600',
        );
      }

      default:
        return makeResponse(404, {
          ok: false,
          data: null,
          error: { code: 'NOT_FOUND', message: 'Unknown market-data endpoint.' },
          meta: { retrievedAt, cached: false, stale: false, requestId },
        });
    }
  } catch (error) {
    if (error instanceof MarketDataError) {
      return makeResponse(
        error.httpStatus,
        {
          ok: false,
          data: null,
          error: error.payload,
          meta: { retrievedAt, cached: false, stale: false, requestId },
        },
        'no-store',
        error.payload.retryAfterSeconds
          ? { 'Retry-After': String(error.payload.retryAfterSeconds) }
          : undefined,
      );
    }

    return makeResponse(
      500,
      {
        ok: false,
        data: null,
        error: { code: 'INTERNAL_ERROR', message: sanitizeErrorMessage('Unexpected market-data gateway error.') },
        meta: { retrievedAt, cached: false, stale: false, requestId },
      },
      'no-store',
    );
  }
}
