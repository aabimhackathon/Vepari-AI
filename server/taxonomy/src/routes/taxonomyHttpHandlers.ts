import crypto from 'node:crypto';
import type {
  EnterpriseOperationMode,
  ExternalStandardId,
  ProductOrServiceFamily,
  ProductOrServiceKind,
  TaxonomyLevel,
} from '../contracts/types.js';
import { TaxonomyService, sharedTaxonomyService } from '../services/taxonomyService.js';
import {
  EndpointRateLimiter,
  MonitoringError,
  assertValidIdentifier,
  sanitizeErrorMessage,
  sanitizePlainText,
  verifyFirebaseIdToken,
} from '../../../../server/monitoring/dist/security/monitoringSecurity.js';
import type { SaveBusinessActivityInput } from '../store/businessClassificationRepository.js';

export interface TaxonomyHttpRequest {
  readonly method: string;
  readonly pathname: string;
  readonly searchParams: URLSearchParams;
  readonly headers: Record<string, string | undefined>;
  readonly body?: unknown;
  readonly clientIp?: string;
}

export interface TaxonomyHttpResponse {
  readonly status: number;
  readonly headers: Record<string, string>;
  readonly body: {
    readonly ok: boolean;
    readonly data: unknown;
    readonly error: { readonly code: string; readonly message: string; readonly retryAfterSeconds?: number } | null;
    readonly meta: {
      readonly retrievedAt: string;
      readonly requestId: string;
    };
  };
}

const sharedTaxonomyRateLimiter = new EndpointRateLimiter(3_000);

function buildResponse(
  status: number,
  data: unknown,
  error: { readonly code: string; readonly message: string; readonly retryAfterSeconds?: number } | null,
  requestId: string,
  extraHeaders?: Record<string, string>,
): TaxonomyHttpResponse {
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

const VALID_LEVELS = new Set<number>([1, 2, 3, 4, 5, 6, 7]);
const VALID_STANDARDS = new Set<ExternalStandardId>([
  'ISIC_REV4',
  'NIC_2008',
  'NAICS_2022',
  'NACE_REV2',
  'UNSPSC',
  'CPC_2_1',
  'HS_2022',
  'NPCMS_SAC_IN',
  'GICS',
  'ICB',
]);

export async function handleTaxonomyRequest(
  req: TaxonomyHttpRequest,
  deps?: {
    readonly service?: TaxonomyService;
    readonly rateLimiter?: EndpointRateLimiter;
    readonly verifyToken?: typeof verifyFirebaseIdToken;
  },
): Promise<TaxonomyHttpResponse> {
  const service = deps?.service ?? sharedTaxonomyService;
  const rateLimiter = deps?.rateLimiter ?? sharedTaxonomyRateLimiter;
  const verifyToken = deps?.verifyToken ?? verifyFirebaseIdToken;
  const requestId = crypto.randomUUID();
  const route = req.pathname.replace(/^\/api\/taxonomy\/?/, '').replace(/\/+$/, '');
  const clientId = req.clientIp ?? req.headers['x-forwarded-for']?.split(',')[0]?.trim() ?? 'unknown';

  const rateResult = rateLimiter.check(clientId, `tax:${req.method}:${route || 'root'}`, 90, 60_000);
  if (!rateResult.allowed) {
    return buildResponse(
      429,
      null,
      {
        code: 'RATE_LIMITED',
        message: 'Too many taxonomy requests. Wait before retrying.',
        retryAfterSeconds: rateResult.retryAfterSeconds,
      },
      requestId,
      { 'Retry-After': String(rateResult.retryAfterSeconds) },
    );
  }

  try {
    // Public catalog endpoints exposing ZERO private business or tenant data
    if (req.method === 'GET' && (route === '' || route === 'overview')) {
      const lang = req.searchParams.get('lang') ?? undefined;
      return buildResponse(200, service.getOverview(lang), null, requestId);
    }

    if (req.method === 'GET' && route === 'nodes') {
      const parentParam = req.searchParams.get('parentId');
      const levelParam = req.searchParams.get('level');
      const parsedLevel = levelParam ? Number(levelParam) : undefined;
      if (parsedLevel !== undefined && !VALID_LEVELS.has(parsedLevel)) {
        throw new MonitoringError(
          { code: 'INVALID_PARAMETER', message: 'Taxonomy level must be an integer from 1 to 7.' },
          400,
        );
      }
      const countryCode = req.searchParams.get('country') ?? undefined;
      const mode = req.searchParams.get('mode') as EnterpriseOperationMode | undefined;
      const includeDeprecated = req.searchParams.get('includeDeprecated') === 'true';
      const languageCode = req.searchParams.get('lang') ?? undefined;
      const nodes = service.listNodes({
        parentId: parentParam === 'root' ? null : parentParam ?? undefined,
        level: parsedLevel as TaxonomyLevel | undefined,
        countryCode,
        enterpriseMode: mode || undefined,
        includeDeprecated,
        languageCode,
      });
      return buildResponse(200, { nodes }, null, requestId);
    }

    if (req.method === 'GET' && route === 'node') {
      const id = req.searchParams.get('id') ?? req.searchParams.get('code') ?? '';
      if (!id.trim()) {
        throw new MonitoringError(
          { code: 'INVALID_PARAMETER', message: 'Provide node id or canonical code.' },
          400,
        );
      }
      const details = service.getNodeDetails(id, {
        countryCode: req.searchParams.get('country') ?? undefined,
        languageCode: req.searchParams.get('lang') ?? undefined,
      });
      return buildResponse(200, details, null, requestId);
    }

    if (req.method === 'GET' && route === 'search') {
      const q = sanitizePlainText(req.searchParams.get('q') ?? '', 120);
      const levelParam = req.searchParams.get('level');
      const parsedLevel = levelParam ? Number(levelParam) : undefined;
      const result = service.search({
        query: q,
        countryCode: req.searchParams.get('country') ?? undefined,
        languageCode: req.searchParams.get('lang') ?? undefined,
        level: parsedLevel && VALID_LEVELS.has(parsedLevel) ? (parsedLevel as TaxonomyLevel) : undefined,
        enterpriseMode: (req.searchParams.get('mode') as EnterpriseOperationMode | null) ?? undefined,
        includeDeprecated: req.searchParams.get('includeDeprecated') === 'true',
        limit: Number(req.searchParams.get('limit') ?? '12'),
      });
      return buildResponse(200, result, null, requestId);
    }

    if (req.method === 'GET' && route === 'products-services') {
      const kindParam = req.searchParams.get('kind');
      const kind =
        kindParam === 'product' || kindParam === 'service'
          ? (kindParam as ProductOrServiceKind)
          : undefined;
      const family = (req.searchParams.get('family') as ProductOrServiceFamily | null) ?? undefined;
      const q = sanitizePlainText(req.searchParams.get('q') ?? '', 100);
      return buildResponse(200, service.listProductsAndServices({ kind, family, query: q || undefined }), null, requestId);
    }

    if (req.method === 'GET' && (route === 'standards' || route === 'changelog')) {
      return buildResponse(200, service.getStandardsAndGovernance(), null, requestId);
    }

    if (req.method === 'GET' && route === 'mappings') {
      const vepariCode = req.searchParams.get('code') ?? undefined;
      const externalStandardRaw = req.searchParams.get('standard') as ExternalStandardId | null;
      const externalCode = req.searchParams.get('externalCode') ?? undefined;
      if (externalStandardRaw && !VALID_STANDARDS.has(externalStandardRaw)) {
        throw new MonitoringError(
          { code: 'INVALID_PARAMETER', message: `Unsupported external standard "${sanitizePlainText(externalStandardRaw, 30)}".` },
          400,
        );
      }
      const result = service.lookupMappings({
        vepariCode: vepariCode || undefined,
        externalStandard: externalStandardRaw ?? undefined,
        externalCode: externalCode || undefined,
      });
      return buildResponse(200, result, null, requestId);
    }

    if (req.method === 'GET' && route === 'phase04-bridge') {
      const legacy = req.searchParams.get('legacy') ?? undefined;
      return buildResponse(200, service.resolvePhase04Bridge(legacy), null, requestId);
    }

    // All business-classification endpoints require verified Firebase authentication + tenant ownership
    const authResult = await verifyToken(req.headers.authorization);
    if (!authResult.caller || authResult.error) {
      return buildResponse(
        401,
        null,
        {
          code: 'UNAUTHORIZED',
          message:
            authResult.error?.message ??
            'Verified Firebase authentication is required to view or save business classifications.',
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

    if (route === 'business-activities') {
      if (req.method === 'GET') {
        const items = service.listBusinessClassifications(businessId, caller.uid);
        return buildResponse(200, { associations: items }, null, requestId);
      }
      if (req.method === 'PUT' || req.method === 'POST') {
        const rawAssociations = Array.isArray(bodyObj.associations)
          ? (bodyObj.associations as SaveBusinessActivityInput[])
          : [];
        const saved = service.saveBusinessClassifications({
          businessId,
          callerUid: caller.uid,
          associations: rawAssociations,
          userConfirmed: bodyObj.userConfirmed === true,
        });
        return buildResponse(200, { associations: saved }, null, requestId);
      }
    }

    if (route === 'business-activities/suggest' && req.method === 'POST') {
      const description = typeof bodyObj.description === 'string' ? bodyObj.description : '';
      const countryCode = typeof bodyObj.countryCode === 'string' ? bodyObj.countryCode : undefined;
      const languageCode = typeof bodyObj.languageCode === 'string' ? bodyObj.languageCode : undefined;
      const suggestions = service.suggestForBusiness({
        businessId,
        callerUid: caller.uid,
        description,
        countryCode,
        languageCode,
      });
      return buildResponse(200, suggestions, null, requestId);
    }

    return buildResponse(
      404,
      null,
      { code: 'NOT_FOUND', message: 'Taxonomy endpoint route not found.' },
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
