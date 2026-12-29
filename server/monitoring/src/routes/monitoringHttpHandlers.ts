import crypto from 'node:crypto';
import type { IntelligenceCategory } from '../../../../server/intelligence/dist/contracts/types.js';
import type {
  MonitoringErrorPayload,
  MonitoringPresetId,
} from '../contracts/types.js';
import {
  MonitoringError,
  assertValidIdentifier,
  sanitizeErrorMessage,
  sharedMonitoringRateLimiter,
  verifyFirebaseIdToken,
  type EndpointRateLimiter,
} from '../security/monitoringSecurity.js';
import { MonitoringService, sharedMonitoringService } from '../services/monitoringService.js';

export interface MonitoringHttpRequest {
  readonly method: string;
  readonly pathname: string;
  readonly searchParams: URLSearchParams;
  readonly headers: Record<string, string | undefined>;
  readonly body?: unknown;
  readonly clientIp?: string;
}

export interface MonitoringHttpResponse {
  readonly status: number;
  readonly headers: Record<string, string>;
  readonly body: {
    readonly ok: boolean;
    readonly data: unknown;
    readonly error: MonitoringErrorPayload | null;
    readonly meta: {
      readonly retrievedAt: string;
      readonly requestId: string;
    };
  };
}

function buildResponse(
  status: number,
  data: unknown,
  error: MonitoringErrorPayload | null,
  requestId: string,
  extraHeaders?: Record<string, string>,
): MonitoringHttpResponse {
  return {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(extraHeaders ?? {}),
    },
    body: {
      ok: error === null,
      data,
      error,
      meta: {
        retrievedAt: new Date().toISOString(),
        requestId,
      },
    },
  };
}

function asRecordBody(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {};
  }
  return body as Record<string, unknown>;
}

const VALID_FILTERS = new Set(['all', 'unread', 'important']);
const VALID_CATEGORIES = new Set<IntelligenceCategory | 'all'>([
  'all',
  'economy',
  'government_and_policy',
  'business_and_industry',
  'financial_and_regulatory',
  'global_developments',
]);

export async function handleMonitoringRequest(
  req: MonitoringHttpRequest,
  deps?: {
    readonly service?: MonitoringService;
    readonly rateLimiter?: EndpointRateLimiter;
    readonly verifyToken?: typeof verifyFirebaseIdToken;
  },
): Promise<MonitoringHttpResponse> {
  const service = deps?.service ?? sharedMonitoringService;
  const rateLimiter = deps?.rateLimiter ?? sharedMonitoringRateLimiter;
  const verifyToken = deps?.verifyToken ?? verifyFirebaseIdToken;
  const requestId = crypto.randomUUID();
  const route = req.pathname.replace(/^\/api\/monitoring\/?/, '').replace(/\/+$/, '');
  const clientId = req.clientIp ?? req.headers['x-forwarded-for']?.split(',')[0]?.trim() ?? 'unknown';

  const rateResult = rateLimiter.check(clientId, `mon:${req.method}:${route || 'root'}`, 90, 60_000);
  if (!rateResult.allowed) {
    return buildResponse(
      429,
      null,
      {
        code: 'RATE_LIMITED',
        message: 'Too many monitoring requests. Wait before retrying.',
        retryAfterSeconds: rateResult.retryAfterSeconds,
      },
      requestId,
      { 'Retry-After': String(rateResult.retryAfterSeconds) },
    );
  }

  try {
    // Public read-only endpoints exposing zero user or business private data
    if (req.method === 'GET' && route === 'sectors') {
      return buildResponse(
        200,
        { sectors: service.listSectors(), presets: service.listPresets() },
        null,
        requestId,
      );
    }

    if (req.method === 'GET' && route === 'channels') {
      return buildResponse(200, { channels: service.getChannelCapabilities() }, null, requestId);
    }

    // All remaining endpoints contain tenant business profiles, rules, or notifications
    // and strictly require verified Firebase authentication.
    const authResult = await verifyToken(req.headers.authorization);
    if (!authResult.caller || authResult.error) {
      return buildResponse(
        401,
        null,
        {
          code: 'UNAUTHORIZED',
          message:
            authResult.error?.message ??
            'Verified Firebase authentication is required to access monitoring and notifications.',
        },
        requestId,
      );
    }

    const caller = authResult.caller;
    const bodyObj = asRecordBody(req.body);
    const businessIdParam =
      req.searchParams.get('businessId') ??
      (typeof bodyObj.businessId === 'string' ? bodyObj.businessId : undefined);
    const businessId = assertValidIdentifier(businessIdParam, 'businessId');

    if (req.method === 'GET' && (route === '' || route === 'overview')) {
      return buildResponse(200, service.getOverview(businessId, caller.uid), null, requestId);
    }

    if (route === 'profile') {
      if (req.method === 'GET') {
        return buildResponse(
          200,
          { profile: service.getOrInitializeProfile(businessId, caller.uid) },
          null,
          requestId,
        );
      }
      if (req.method === 'PUT' || req.method === 'POST') {
        const profile = service.upsertProfile(businessId, caller.uid, bodyObj as never);
        return buildResponse(200, { profile }, null, requestId);
      }
    }

    if (route === 'sector-dashboard' && req.method === 'GET') {
      const sectorId = req.searchParams.get('sectorId') ?? undefined;
      const result = await service.evaluateSectorIntelligenceFeed({
        businessId,
        ownerUid: caller.uid,
        sectorId,
      });
      return buildResponse(200, result, null, requestId);
    }

    if (route === 'rules') {
      if (req.method === 'GET') {
        return buildResponse(
          200,
          { rules: service.listRules(businessId, caller.uid), presets: service.listPresets() },
          null,
          requestId,
        );
      }
      if (req.method === 'POST') {
        const rule = service.createRule(businessId, caller.uid, bodyObj as never);
        return buildResponse(201, { rule }, null, requestId);
      }
      if (req.method === 'PATCH' || req.method === 'PUT') {
        const ruleId =
          req.searchParams.get('ruleId') ??
          (typeof bodyObj.ruleId === 'string' ? bodyObj.ruleId : undefined);
        const rule = service.updateRule(businessId, caller.uid, ruleId ?? '', bodyObj as never);
        return buildResponse(200, { rule }, null, requestId);
      }
      if (req.method === 'DELETE') {
        const ruleId =
          req.searchParams.get('ruleId') ??
          (typeof bodyObj.ruleId === 'string' ? bodyObj.ruleId : undefined);
        service.deleteRule(businessId, caller.uid, ruleId ?? '');
        return buildResponse(200, { deleted: true, ruleId }, null, requestId);
      }
    }

    if (route === 'presets/enable' && req.method === 'POST') {
      const rawPresets = Array.isArray(bodyObj.presetIds) ? bodyObj.presetIds : [];
      const presetIds = rawPresets.filter((p): p is MonitoringPresetId => typeof p === 'string');
      if (presetIds.length === 0) {
        throw new MonitoringError(
          { code: 'INVALID_PARAMETER', message: 'Provide at least one monitoring preset ID.' },
          400,
        );
      }
      const rules = service.enablePresets(businessId, caller.uid, presetIds);
      return buildResponse(200, { rules }, null, requestId);
    }

    if (route === 'evaluate' && req.method === 'POST') {
      const evaluated = await service.runMonitoringEvaluation({
        businessId,
        ownerUid: caller.uid,
        recipientEmail: caller.email,
      });
      return buildResponse(200, evaluated, null, requestId);
    }

    if (route === 'notifications' && req.method === 'GET') {
      const filterRaw = req.searchParams.get('filter') ?? 'all';
      if (!VALID_FILTERS.has(filterRaw)) {
        throw new MonitoringError(
          { code: 'INVALID_PARAMETER', message: 'Invalid notification filter.' },
          400,
        );
      }
      const catRaw = (req.searchParams.get('category') ?? 'all') as IntelligenceCategory | 'all';
      if (!VALID_CATEGORIES.has(catRaw)) {
        throw new MonitoringError(
          { code: 'INVALID_PARAMETER', message: 'Invalid notification category filter.' },
          400,
        );
      }
      const page = Number(req.searchParams.get('page') ?? '1');
      const pageSize = Number(req.searchParams.get('pageSize') ?? '20');
      const result = service.listNotifications({
        businessId,
        ownerUid: caller.uid,
        filter: filterRaw as 'all' | 'unread' | 'important',
        category: catRaw,
        page: Number.isFinite(page) ? page : 1,
        pageSize: Number.isFinite(pageSize) ? pageSize : 20,
      });
      return buildResponse(200, result, null, requestId);
    }

    if (route === 'notifications/read' && req.method === 'POST') {
      const notificationId =
        typeof bodyObj.notificationId === 'string' ? bodyObj.notificationId : undefined;
      const result = service.markNotificationRead(businessId, caller.uid, notificationId);
      return buildResponse(200, result, null, requestId);
    }

    if (route === 'digests/generate' && req.method === 'POST') {
      const cadenceRaw = typeof bodyObj.cadence === 'string' ? bodyObj.cadence : 'daily_digest';
      if (cadenceRaw !== 'daily_digest' && cadenceRaw !== 'weekly_digest') {
        throw new MonitoringError(
          { code: 'INVALID_PARAMETER', message: 'Digest cadence must be daily_digest or weekly_digest.' },
          400,
        );
      }
      const result = service.generateDigest({
        businessId,
        ownerUid: caller.uid,
        cadence: cadenceRaw,
      });
      return buildResponse(200, result, null, requestId);
    }

    if (route === 'preferences') {
      if (req.method === 'GET') {
        return buildResponse(
          200,
          { preferences: service.getOrInitializePreferences(businessId, caller.uid) },
          null,
          requestId,
        );
      }
      if (req.method === 'PUT' || req.method === 'POST') {
        const preferences = service.updatePreferences(businessId, caller.uid, bodyObj as never);
        return buildResponse(200, { preferences }, null, requestId);
      }
    }

    if (route === 'push-subscriptions') {
      if (req.method === 'GET') {
        return buildResponse(
          200,
          { subscriptions: service.repository.listPushSubscriptions(businessId, caller.uid) },
          null,
          requestId,
        );
      }
      if (req.method === 'POST') {
        const sub = service.registerPushSubscription({
          businessId,
          ownerUid: caller.uid,
          endpoint: typeof bodyObj.endpoint === 'string' ? bodyObj.endpoint : '',
          p256dh: typeof bodyObj.p256dh === 'string' ? bodyObj.p256dh : '',
          auth: typeof bodyObj.auth === 'string' ? bodyObj.auth : '',
          userAgent: typeof bodyObj.userAgent === 'string' ? bodyObj.userAgent : null,
          userConsentConfirmed: bodyObj.userConsentConfirmed === true,
        });
        return buildResponse(201, { subscription: sub }, null, requestId);
      }
      if (req.method === 'DELETE') {
        const subscriptionId =
          req.searchParams.get('subscriptionId') ??
          (typeof bodyObj.subscriptionId === 'string' ? bodyObj.subscriptionId : '');
        service.removePushSubscription(businessId, caller.uid, subscriptionId);
        return buildResponse(200, { removed: true, subscriptionId }, null, requestId);
      }
    }

    return buildResponse(
      404,
      null,
      { code: 'NOT_FOUND', message: 'Monitoring endpoint route not found.' },
      requestId,
    );
  } catch (err) {
    if (err instanceof MonitoringError) {
      return buildResponse(err.httpStatus, null, err.payload, requestId);
    }
    return buildResponse(
      500,
      null,
      {
        code: 'INTERNAL_ERROR',
        message: sanitizeErrorMessage(err),
      },
      requestId,
    );
  }
}
