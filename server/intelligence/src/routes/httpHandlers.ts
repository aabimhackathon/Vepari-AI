import crypto from 'node:crypto';
import type {
  ApiResponse,
  ImportanceLevel,
  IntelligenceCategory,
  IntelligenceContentType,
  VerificationStatus,
} from '../contracts/types.js';
import {
  EndpointRateLimiter,
  IntelligenceError,
  sanitizeErrorMessage,
  sharedIntelligenceRateLimiter,
  verifyFirebaseIdToken,
} from '../security/authAndLimits.js';
import {
  IntelligenceService,
  sharedIntelligenceService,
} from '../services/intelligenceService.js';
import {
  validateBoundedInteger,
  validateIsoDateParam,
  validateSearchQuery,
} from '../validation/xmlAndDataValidation.js';

export interface IntelligenceHttpRequest {
  readonly method: string;
  readonly pathname: string;
  readonly searchParams: URLSearchParams;
  readonly headers: Readonly<Record<string, string | undefined>>;
  readonly clientIp: string;
}

export interface IntelligenceHttpResponse {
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
): IntelligenceHttpResponse {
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

const VALID_CATEGORIES = new Set<string>([
  'all',
  'economy',
  'government_and_policy',
  'business_and_industry',
  'financial_and_regulatory',
  'global_developments',
]);

const VALID_CONTENT_TYPES = new Set<string>([
  'all',
  'official_announcement',
  'policy_notification',
  'statistical_release',
  'consultation_or_draft',
  'institutional_report',
  'business_news',
  'speech_or_interview',
]);

const VALID_VERIFICATIONS = new Set<string>([
  'all',
  'officially_confirmed',
  'reported_reputable',
  'proposed_or_consultation',
  'preliminary_unverified',
  'forecast_or_projection',
  'historical',
]);

const VALID_IMPORTANCE = new Set<string>(['all', 'high', 'medium', 'low']);

/**
 * Framework-agnostic GET-only HTTP handler for /api/intelligence/* endpoints.
 */
export async function handleIntelligenceRequest(
  req: IntelligenceHttpRequest,
  deps?: {
    readonly service?: IntelligenceService;
    readonly rateLimiter?: EndpointRateLimiter;
    readonly verifyToken?: typeof verifyFirebaseIdToken;
  },
): Promise<IntelligenceHttpResponse> {
  const requestId = crypto.randomUUID();
  const retrievedAt = new Date().toISOString();
  const service = deps?.service ?? sharedIntelligenceService;
  const rateLimiter = deps?.rateLimiter ?? sharedIntelligenceRateLimiter;
  const verifyToken = deps?.verifyToken ?? verifyFirebaseIdToken;

  if (req.method.toUpperCase() !== 'GET') {
    return makeResponse(405, {
      ok: false,
      data: null,
      error: { code: 'INVALID_PARAMETER', message: 'Only HTTP GET is supported on intelligence endpoints.' },
      meta: { retrievedAt, cached: false, stale: false, requestId },
    });
  }

  const rawPath = req.pathname.replace(/\/+$/, '');
  const subPath = rawPath.startsWith('/api/intelligence/')
    ? rawPath.slice('/api/intelligence/'.length)
    : rawPath === '/api/intelligence'
      ? 'overview'
      : null;

  if (subPath === null || subPath.includes('..') || subPath.includes('://')) {
    return makeResponse(404, {
      ok: false,
      data: null,
      error: { code: 'NOT_FOUND', message: 'Unknown intelligence endpoint.' },
      meta: { retrievedAt, cached: false, stale: false, requestId },
    });
  }

  // Sliding-window rate limit (45 req/min general; 25 req/min search/analyze)
  const isExpensive = subPath === 'feed' || subPath === 'analyze';
  const rateLimit = rateLimiter.check(
    req.clientIp || 'unknown',
    subPath,
    isExpensive ? 25 : 45,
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
          message: 'Too many intelligence requests. Please slow down and try again shortly.',
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        },
        meta: { retrievedAt, cached: false, stale: false, requestId },
      },
      'no-store',
      { 'Retry-After': String(rateLimit.retryAfterSeconds) },
    );
  }

  // Block SSRF / URL-override / key injection parameters
  for (const forbidden of ['url', 'endpoint', 'host', 'target', 'proxy', 'redirect', 'apikey', 'key', 'callback', 'webhook']) {
    if (req.searchParams.has(forbidden)) {
      return makeResponse(400, {
        ok: false,
        data: null,
        error: {
          code: 'INVALID_PARAMETER',
          message: `Query parameter "${forbidden}" is not permitted on intelligence endpoints.`,
        },
        meta: { retrievedAt, cached: false, stale: false, requestId },
      });
    }
  }

  try {
    // Private authenticated endpoints require verified Firebase ID token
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

      if (subPath === 'private/briefing') {
        const businessId = req.searchParams.get('businessId');
        if (businessId && !/^[a-zA-Z0-9_-]{3,80}$/.test(businessId)) {
          throw new IntelligenceError(
            { code: 'INVALID_PARAMETER', message: 'Invalid businessId format.' },
            400,
          );
        }
        const overview = await service.getOverview();
        return makeResponse(
          200,
          {
            ok: true,
            data: {
              authenticatedUid: verified.caller.uid,
              scopedBusinessId: businessId ?? null,
              aiCapabilityStatus: overview.aiCapabilityStatus,
              topDevelopments: overview.recentDevelopments.slice(0, 6),
              indiaMacroCount: overview.featuredIndicators.india.length,
              globalMacroCount: overview.featuredIndicators.global.length,
              note: 'Personalised sector watchlists and automated briefings belong to Phase 04 & Phase 20.',
            },
            error: null,
            meta: { retrievedAt, cached: false, stale: overview.featuredIndicators.stale, requestId },
          },
          'no-store',
        );
      }

      return makeResponse(404, {
        ok: false,
        data: null,
        error: { code: 'NOT_FOUND', message: 'Unknown private intelligence endpoint.' },
        meta: { retrievedAt, cached: false, stale: false, requestId },
      });
    }

    switch (subPath) {
      case 'overview': {
        const overview = await service.getOverview();
        return makeResponse(
          200,
          {
            ok: true,
            data: overview,
            error: null,
            meta: { retrievedAt, cached: false, stale: overview.featuredIndicators.stale, requestId },
          },
          'public, max-age=300, s-maxage=900, stale-while-revalidate=3600',
        );
      }

      case 'feed': {
        const q = validateSearchQuery(req.searchParams.get('q'));
        const country = req.searchParams.get('country') ?? undefined;
        const region = req.searchParams.get('region') ?? undefined;
        const category = req.searchParams.get('category') ?? 'all';
        const contentType = req.searchParams.get('contentType') ?? 'all';
        const verificationStatus = req.searchParams.get('verificationStatus') ?? 'all';
        const importance = req.searchParams.get('importance') ?? 'all';
        const publisher = req.searchParams.get('publisher') ?? undefined;
        const dateFromRaw = req.searchParams.get('dateFrom');
        const dateToRaw = req.searchParams.get('dateTo');
        const dateFrom = dateFromRaw ? validateIsoDateParam(dateFromRaw) : undefined;
        const dateTo = dateToRaw ? validateIsoDateParam(dateToRaw) : undefined;

        if ((dateFromRaw && !dateFrom) || (dateToRaw && !dateTo)) {
          throw new IntelligenceError(
            { code: 'INVALID_PARAMETER', message: 'dateFrom and dateTo must be valid YYYY-MM-DD dates.' },
            400,
          );
        }
        if (!VALID_CATEGORIES.has(category)) {
          throw new IntelligenceError({ code: 'INVALID_PARAMETER', message: 'Invalid category filter.' }, 400);
        }
        if (!VALID_CONTENT_TYPES.has(contentType)) {
          throw new IntelligenceError({ code: 'INVALID_PARAMETER', message: 'Invalid contentType filter.' }, 400);
        }
        if (!VALID_VERIFICATIONS.has(verificationStatus)) {
          throw new IntelligenceError({ code: 'INVALID_PARAMETER', message: 'Invalid verificationStatus filter.' }, 400);
        }
        if (!VALID_IMPORTANCE.has(importance)) {
          throw new IntelligenceError({ code: 'INVALID_PARAMETER', message: 'Invalid importance filter.' }, 400);
        }

        const page = validateBoundedInteger(req.searchParams.get('page'), 1, 1, 50);
        const pageSize = validateBoundedInteger(req.searchParams.get('pageSize'), 12, 1, 25);

        const result = await service.queryFeed({
          q,
          country,
          region,
          category: category as IntelligenceCategory | 'all',
          contentType: contentType as IntelligenceContentType | 'all',
          verificationStatus: verificationStatus as VerificationStatus | 'all',
          importance: importance as ImportanceLevel | 'all',
          publisher,
          dateFrom: dateFrom ?? undefined,
          dateTo: dateTo ?? undefined,
          page,
          pageSize,
        });

        return makeResponse(
          200,
          { ok: true, data: result, error: null, meta: { retrievedAt, cached: false, stale: result.stale, requestId } },
          'public, max-age=180, s-maxage=600',
        );
      }

      case 'indicators': {
        const country = req.searchParams.get('country') ?? 'IN';
        const data = await service.getCountryIndicators(country);
        return makeResponse(
          200,
          { ok: true, data, error: null, meta: { retrievedAt, cached: false, stale: data.stale, requestId } },
          'public, max-age=900, s-maxage=3600',
        );
      }

      case 'policies': {
        const country = req.searchParams.get('country') ?? undefined;
        const data = await service.getPolicies(country);
        return makeResponse(
          200,
          { ok: true, data, error: null, meta: { retrievedAt, cached: false, stale: data.stale, requestId } },
          'public, max-age=300, s-maxage=1800',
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

      case 'countries': {
        return makeResponse(
          200,
          {
            ok: true,
            data: { countries: service.getSupportedCountries() },
            error: null,
            meta: { retrievedAt, cached: true, stale: false, requestId },
          },
          'public, max-age=86400',
        );
      }

      case 'analyze': {
        const id = req.searchParams.get('id') ?? '';
        const analysis = await service.analyzeRecordById(id);
        return makeResponse(
          200,
          { ok: true, data: analysis, error: null, meta: { retrievedAt, cached: true, stale: false, requestId } },
          'public, max-age=300',
        );
      }

      default:
        return makeResponse(404, {
          ok: false,
          data: null,
          error: { code: 'NOT_FOUND', message: 'Unknown intelligence endpoint.' },
          meta: { retrievedAt, cached: false, stale: false, requestId },
        });
    }
  } catch (error) {
    if (error instanceof IntelligenceError) {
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
        error: {
          code: 'INTERNAL_ERROR',
          message: sanitizeErrorMessage('Unexpected intelligence gateway error.'),
        },
        meta: { retrievedAt, cached: false, stale: false, requestId },
      },
      'no-store',
    );
  }
}
