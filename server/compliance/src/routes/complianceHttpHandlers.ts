import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  ComplianceError,
  assertValidId,
  assertVerifiedEmail,
  resolveCorsOrigin,
  sharedComplianceRateLimiter,
  verifyComplianceCaller,
  type VerifiedFirebaseCaller,
} from '../security/complianceSecurity.js';
import { ComplianceService, complianceService } from '../services/complianceService.js';

const MAX_BODY_BYTES = 128 * 1024;
const MAX_UPLOAD_BODY_BYTES = 4_400_000; // <= 3 MiB binary base64 + JSON envelope (fits Vercel 4.5 MB limit)
const RATE_LIMIT_WINDOW_MS = 60_000;

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  corsOrigin: string | null,
  extraHeaders?: Record<string, string>,
): void {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    ...(extraHeaders ?? {}),
  };
  if (corsOrigin) {
    headers['Access-Control-Allow-Origin'] = corsOrigin;
    headers['Vary'] = 'Origin';
    headers['Access-Control-Allow-Methods'] = 'GET,POST,PATCH,DELETE,OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Authorization,Content-Type';
  }
  res.writeHead(status, headers);
  res.end(JSON.stringify(body));
}

function sendNoContent(res: ServerResponse, corsOrigin: string | null): void {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  };
  if (corsOrigin) {
    headers['Access-Control-Allow-Origin'] = corsOrigin;
    headers['Vary'] = 'Origin';
    headers['Access-Control-Allow-Methods'] = 'GET,POST,PATCH,DELETE,OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Authorization,Content-Type';
  }
  res.writeHead(204, headers);
  res.end();
}

function sendBinary(
  res: ServerResponse,
  params: {
    readonly bytes: Buffer;
    readonly contentType: string;
    readonly contentDisposition: string;
  },
  corsOrigin: string | null,
): void {
  const headers: Record<string, string> = {
    'Content-Type': params.contentType,
    'Content-Disposition': params.contentDisposition,
    'Content-Length': String(params.bytes.length),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store, max-age=0',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  };
  if (corsOrigin) {
    headers['Access-Control-Allow-Origin'] = corsOrigin;
    headers['Vary'] = 'Origin';
    headers['Access-Control-Expose-Headers'] = 'Content-Disposition,Content-Type';
  }
  res.writeHead(200, headers);
  res.end(params.bytes);
}

function sendIcs(res: ServerResponse, icsBody: string, corsOrigin: string | null): void {
  const headers: Record<string, string> = {
    'Content-Type': 'text/calendar; charset=utf-8',
    'Content-Disposition': 'attachment; filename="vepari-compliance-calendar.ics"',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  };
  if (corsOrigin) {
    headers['Access-Control-Allow-Origin'] = corsOrigin;
    headers['Vary'] = 'Origin';
  }
  res.writeHead(200, headers);
  res.end(icsBody);
}

async function readJsonBody(req: IncomingMessage, maxBytes: number = MAX_BODY_BYTES): Promise<unknown> {
  const preParsed = (req as IncomingMessage & { readonly body?: unknown }).body;
  if (preParsed !== undefined && req.readableEnded) {
    if (typeof preParsed === 'string') {
      const byteLen = Buffer.byteLength(preParsed, 'utf8');
      if (byteLen > maxBytes) {
        throw new ComplianceError(
          {
            code: 'PAYLOAD_TOO_LARGE',
            message:
              maxBytes === MAX_UPLOAD_BODY_BYTES
                ? 'Inline upload payload exceeds 3 MB serverless proxy ceiling. Use /api/compliance/documents/upload-sessions for direct transfer up to 10 MB.'
                : 'Request payload exceeds 128 KB limit.',
          },
          413,
        );
      }
      if (byteLen === 0) return {};
      try {
        return JSON.parse(preParsed);
      } catch {
        throw new ComplianceError(
          { code: 'VALIDATION_ERROR', message: 'Request body must be valid JSON.' },
          400,
        );
      }
    }
    if (Buffer.isBuffer(preParsed)) {
      if (preParsed.length > maxBytes) {
        throw new ComplianceError(
          {
            code: 'PAYLOAD_TOO_LARGE',
            message:
              maxBytes === MAX_UPLOAD_BODY_BYTES
                ? 'Inline upload payload exceeds 3 MB serverless proxy ceiling. Use /api/compliance/documents/upload-sessions for direct transfer up to 10 MB.'
                : 'Request payload exceeds 128 KB limit.',
          },
          413,
        );
      }
      if (preParsed.length === 0) return {};
      try {
        return JSON.parse(preParsed.toString('utf8'));
      } catch {
        throw new ComplianceError(
          { code: 'VALIDATION_ERROR', message: 'Request body must be valid JSON.' },
          400,
        );
      }
    }
    if (preParsed !== null && typeof preParsed === 'object') {
      const serializedBytes = Buffer.byteLength(JSON.stringify(preParsed), 'utf8');
      if (serializedBytes > maxBytes) {
        throw new ComplianceError(
          {
            code: 'PAYLOAD_TOO_LARGE',
            message:
              maxBytes === MAX_UPLOAD_BODY_BYTES
                ? 'Inline upload payload exceeds 3 MB serverless proxy ceiling. Use /api/compliance/documents/upload-sessions for direct transfer up to 10 MB.'
                : 'Request payload exceeds 128 KB limit.',
          },
          413,
        );
      }
      return preParsed;
    }
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new ComplianceError(
        {
          code: 'PAYLOAD_TOO_LARGE',
          message:
            maxBytes === MAX_UPLOAD_BODY_BYTES
              ? 'Inline upload payload exceeds 3 MB serverless proxy ceiling. Use /api/compliance/documents/upload-sessions for direct transfer up to 10 MB.'
              : 'Request payload exceeds 128 KB limit.',
        },
        413,
      );
    }
    chunks.push(buf);
  }
  if (total === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ComplianceError(
      { code: 'VALIDATION_ERROR', message: 'Request body must be valid JSON.' },
      400,
    );
  }
}

export interface ComplianceHandlerDependencies {
  readonly service?: ComplianceService;
  readonly verifyCaller?: (authHeader: string | undefined) => Promise<{
    readonly caller: VerifiedFirebaseCaller;
    readonly idToken: string;
  }>;
  readonly extraAllowedOrigins?: readonly string[];
}

function safeDecodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function normalizeComplianceSubpath(raw: string): string {
  const withoutQuery = raw.split('?')[0].split('#')[0];
  const decoded = safeDecodeSegment(withoutQuery);
  const stripped = decoded
    .replace(/^\/?api\/compliance(?:\/index)?\/?/i, '')
    .replace(/^\/+|\/+$/g, '');
  if (!stripped || stripped === 'index') return '';
  return stripped
    .split('/')
    .map((segment) => safeDecodeSegment(segment).trim())
    .filter((segment) => segment.length > 0)
    .join('/');
}

export function resolveComplianceRoutePath(
  req: Pick<IncomingMessage, 'url' | 'headers'>,
  url: URL,
): string {
  // 1. Direct path invocation (/api/compliance/<subpath>)
  const pathnameStripped = normalizeComplianceSubpath(url.pathname);
  if (pathnameStripped.length > 0) {
    return pathnameStripped;
  }

  // 2. Vercel rewrite parameter (/api/compliance?complianceRoute=storage/status or repeated params)
  const rewrittenSegments = url.searchParams
    .getAll('complianceRoute')
    .flatMap((segment) => normalizeComplianceSubpath(segment).split('/'))
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
  if (rewrittenSegments.length > 0) {
    return rewrittenSegments.join('/');
  }

  // 3. Vercel internal route-match header (e.g. x-now-route-matches: 1=storage%2Fstatus)
  const rawRouteMatches = req.headers['x-now-route-matches'];
  const routeMatchesVal = Array.isArray(rawRouteMatches) ? rawRouteMatches[0] : rawRouteMatches;
  if (typeof routeMatchesVal === 'string' && routeMatchesVal.trim().length > 0) {
    const matchParams = new URLSearchParams(routeMatchesVal);
    const candidate = matchParams.get('complianceRoute') ?? matchParams.get('1');
    if (candidate) {
      const normalized = normalizeComplianceSubpath(candidate);
      if (normalized.length > 0) {
        return normalized;
      }
    }
  }

  // 4. Vercel / proxy original-path header fallback
  for (const headerName of [
    'x-vercel-original-path',
    'x-invoke-path',
    'x-matched-path',
    'x-forwarded-uri',
    'x-original-url',
  ] as const) {
    const rawHeader = req.headers[headerName];
    const headerVal = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    if (typeof headerVal === 'string' && headerVal.startsWith('/api/compliance/')) {
      const fromHeader = normalizeComplianceSubpath(headerVal);
      if (fromHeader.length > 0) {
        return fromHeader;
      }
    }
  }

  return '';
}

function allowedMethodsForComplianceRoute(routePath: string, parts: readonly string[]): readonly string[] {
  const staticMethods: Record<string, readonly string[]> = {
    summary: ['GET'],
    'cross-pillar': ['GET'],
    jurisdictions: ['GET'],
    'document-catalog': ['GET'],
    requirements: ['GET'],
    'admin/requirements': ['POST'],
    portals: ['GET'],
    'admin/portals': ['POST'],
    'regulatory-changes': ['GET'],
    'regulatory-changes/assessed': ['GET'],
    'admin/regulatory-changes': ['POST'],
    profiles: ['GET', 'POST'],
    assessments: ['GET'],
    checklists: ['GET', 'POST'],
    'storage/status': ['GET'],
    'storage/reconciliation': ['GET'],
    documents: ['GET', 'POST'],
    'documents/upload-sessions': ['POST'],
    'documents/upload': ['POST'],
    renewals: ['GET', 'POST'],
    filings: ['GET', 'POST'],
    deadlines: ['GET', 'POST'],
    'calendar.ics': ['GET'],
    notifications: ['GET'],
    'referrals/directory': ['GET'],
    referrals: ['GET', 'POST'],
    'audit-logs': ['GET'],
    'ai-assist': ['POST'],
  };
  if (staticMethods[routePath]) return staticMethods[routePath];

  if (parts.length === 3 && parts[0] === 'regulatory-changes' && parts[2] === 'review') return ['POST'];
  if (parts.length === 3 && parts[0] === 'profiles' && parts[2] === 'assess') return ['POST'];
  if (parts.length === 3 && parts[0] === 'profiles' && parts[2] === 'versions') return ['GET'];
  if (parts.length === 2 && parts[0] === 'checklists') return ['PATCH'];
  if (parts.length === 3 && parts[0] === 'checklists' && parts[2] === 'items') return ['GET', 'POST'];
  if (parts.length === 4 && parts[0] === 'checklists' && parts[2] === 'items') return ['PATCH'];
  if (parts.length === 4 && parts[0] === 'documents' && parts[1] === 'upload-sessions' && (parts[3] === 'finalize' || parts[3] === 'abort')) return ['POST'];
  if (parts.length === 3 && parts[0] === 'documents' && parts[2] === 'version-sessions') return ['POST'];
  if (parts.length === 2 && parts[0] === 'documents') return ['GET', 'PATCH', 'DELETE'];
  if (parts.length === 3 && parts[0] === 'documents' && parts[2] === 'versions') return ['GET', 'POST'];
  if (parts.length === 3 && parts[0] === 'documents' && (parts[2] === 'download' || parts[2] === 'preview')) return ['GET'];
  if (parts.length === 3 && parts[0] === 'documents' && parts[2] === 'download-ticket') return ['POST'];
  if (parts.length === 3 && parts[0] === 'documents' && parts[2] === 'share') return ['POST'];
  if (parts.length === 4 && parts[0] === 'documents' && parts[2] === 'share') return ['DELETE'];
  if (parts.length === 3 && parts[0] === 'documents' && parts[2] === 'archive') return ['POST'];
  if (parts.length === 3 && parts[0] === 'documents' && parts[2] === 'access-logs') return ['GET'];
  if (parts.length === 2 && parts[0] === 'renewals') return ['PATCH'];
  if (parts.length === 2 && parts[0] === 'filings') return ['PATCH'];
  if (parts.length === 2 && parts[0] === 'deadlines') return ['PATCH'];
  if (parts.length === 2 && parts[0] === 'notifications') return ['PATCH'];
  if (parts.length === 2 && parts[0] === 'referrals') return ['PATCH'];

  return [];
}

export function createComplianceApiHandler(deps?: ComplianceHandlerDependencies) {
  const service = deps?.service ?? complianceService;
  const verify = deps?.verifyCaller ?? ((auth) => verifyComplianceCaller(auth));

  return async function handleComplianceApiRequest(
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    const requestOrigin =
      typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const requestHost =
      typeof req.headers.host === 'string' ? req.headers.host : undefined;
    const corsOrigin = resolveCorsOrigin(requestOrigin, requestHost, deps?.extraAllowedOrigins);

    if (requestOrigin && !corsOrigin) {
      sendJson(
        res,
        403,
        { error: { code: 'ORIGIN_FORBIDDEN', message: 'Origin is not permitted.' } },
        null,
      );
      return;
    }

    if (req.method === 'OPTIONS') {
      sendNoContent(res, corsOrigin);
      return;
    }

    const url = new URL(req.url ?? '/', `http://${requestHost ?? 'localhost'}`);
    const routePath = resolveComplianceRoutePath(req, url);
    const method = (req.method ?? 'GET').toUpperCase();
    const countryParam = url.searchParams.get('countryCode') ?? undefined;

    try {
      // Every compliance API endpoint requires verified Firebase authentication.
      const { caller, idToken } = await verify(
        typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined,
      );
      assertVerifiedEmail(caller);

      const rateResult = sharedComplianceRateLimiter.check(
        caller.uid,
        `compliance:${method}:${routePath.split('/')[0] || 'root'}`,
        method === 'GET' ? 120 : 60,
        RATE_LIMIT_WINDOW_MS,
      );
      if (!rateResult.allowed) {
        sendJson(
          res,
          429,
          { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' } },
          corsOrigin,
        );
        return;
      }

      const parts = routePath ? routePath.split('/') : [];

      if (method === 'GET' && routePath === 'summary') {
        const data = await service.getWorkspaceSummary(caller, idToken, countryParam);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'cross-pillar') {
        sendJson(res, 200, { data: service.getCrossPillarContext() }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'jurisdictions') {
        sendJson(res, 200, { data: service.getJurisdictionDirectory(countryParam) }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'document-catalog') {
        sendJson(res, 200, { data: service.listDocumentCatalog(countryParam) }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'requirements') {
        const data = await service.listRequirements(countryParam, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'admin/requirements') {
        const body = await readJsonBody(req);
        const data = await service.upsertRequirementAdmin(caller, idToken, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'portals') {
        const data = await service.listPortals(countryParam, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'admin/portals') {
        const body = await readJsonBody(req);
        const data = await service.upsertPortalAdmin(caller, idToken, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'regulatory-changes') {
        const data = await service.listRegulatoryChanges(countryParam, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'GET' && routePath === 'regulatory-changes/assessed') {
        const profileIdParam = url.searchParams.get('profileId') ?? undefined;
        const validatedProfileId = profileIdParam ? assertValidId(profileIdParam, 'profileId') : undefined;
        const data = await service.listRegulatoryChangesAssessed(
          caller,
          idToken,
          countryParam,
          validatedProfileId,
        );
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (
        method === 'POST' &&
        parts.length === 3 &&
        parts[0] === 'regulatory-changes' &&
        parts[2] === 'review'
      ) {
        const changeId = assertValidId(parts[1], 'changeId');
        const body = await readJsonBody(req);
        const data = await service.saveRegulatoryChangeReview(caller, idToken, changeId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'admin/regulatory-changes') {
        const body = await readJsonBody(req);
        const data = await service.upsertRegulatoryChangeAdmin(caller, idToken, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'profiles') {
        const data = await service.listProfiles(caller, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'profiles') {
        const body = await readJsonBody(req);
        const data = await service.saveProfile(caller, idToken, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'assessments') {
        const data = await service.listAssessments(caller, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && parts.length === 3 && parts[0] === 'profiles' && parts[2] === 'assess') {
        const profileId = assertValidId(parts[1], 'profileId');
        const data = await service.runApplicabilityAssessment(caller, idToken, profileId);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (method === 'GET' && parts.length === 3 && parts[0] === 'profiles' && parts[2] === 'versions') {
        const profileId = assertValidId(parts[1], 'profileId');
        const data = await service.listProfileVersions(caller, idToken, profileId);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'checklists') {
        const data = await service.listChecklists(caller, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'checklists') {
        const body = await readJsonBody(req);
        const data = await service.createChecklistFromProfile(caller, idToken, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (method === 'PATCH' && parts.length === 2 && parts[0] === 'checklists') {
        const checklistId = assertValidId(parts[1], 'checklistId');
        const body = await readJsonBody(req);
        const data = await service.updateChecklist(caller, idToken, checklistId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'GET' && parts.length === 3 && parts[0] === 'checklists' && parts[2] === 'items') {
        const checklistId = assertValidId(parts[1], 'checklistId');
        const data = await service.listChecklistItems(caller, idToken, checklistId);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && parts.length === 3 && parts[0] === 'checklists' && parts[2] === 'items') {
        const checklistId = assertValidId(parts[1], 'checklistId');
        const body = await readJsonBody(req);
        const data = await service.addChecklistItem(caller, idToken, checklistId, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (method === 'PATCH' && parts.length === 4 && parts[0] === 'checklists' && parts[2] === 'items') {
        const checklistId = assertValidId(parts[1], 'checklistId');
        const itemId = assertValidId(parts[3], 'itemId');
        const body = await readJsonBody(req);
        const data = await service.updateChecklistItem(caller, idToken, checklistId, itemId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'storage/status') {
        const data = await service.getStorageStatus();
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'GET' && routePath === 'storage/reconciliation') {
        const data = await service.listReconciliationJobs(caller, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'documents') {
        const data = await service.listDocuments(caller, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'documents') {
        const body = await readJsonBody(req);
        const data = await service.createDocument(caller, idToken, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'documents/upload-sessions') {
        const body = await readJsonBody(req);
        const data = await service.initUploadSession(caller, idToken, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (
        method === 'POST' &&
        parts.length === 4 &&
        parts[0] === 'documents' &&
        parts[1] === 'upload-sessions' &&
        parts[3] === 'finalize'
      ) {
        const sessionId = assertValidId(parts[2], 'sessionId');
        const body = await readJsonBody(req);
        const data = await service.finalizeUploadSession(caller, idToken, sessionId, body);
        sendJson(res, data.idempotent ? 200 : 201, { data }, corsOrigin);
        return;
      }
      if (
        method === 'POST' &&
        parts.length === 4 &&
        parts[0] === 'documents' &&
        parts[1] === 'upload-sessions' &&
        parts[3] === 'abort'
      ) {
        const sessionId = assertValidId(parts[2], 'sessionId');
        const body = await readJsonBody(req);
        const data = await service.abortUploadSession(caller, idToken, sessionId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'documents/upload') {
        const body = await readJsonBody(req, MAX_UPLOAD_BODY_BYTES);
        const data = await service.uploadDocument(caller, idToken, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (
        method === 'POST' &&
        parts.length === 3 &&
        parts[0] === 'documents' &&
        parts[2] === 'version-sessions'
      ) {
        const docId = assertValidId(parts[1], 'docId');
        const body = await readJsonBody(req);
        const data = await service.initVersionUploadSession(caller, idToken, docId, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (method === 'GET' && parts.length === 2 && parts[0] === 'documents') {
        const docId = assertValidId(parts[1], 'docId');
        const data = await service.getDocumentMetadata(caller, idToken, docId);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'PATCH' && parts.length === 2 && parts[0] === 'documents') {
        const docId = assertValidId(parts[1], 'docId');
        const body = await readJsonBody(req);
        const data = await service.updateDocument(caller, idToken, docId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'DELETE' && parts.length === 2 && parts[0] === 'documents') {
        const docId = assertValidId(parts[1], 'docId');
        await service.deleteDocument(caller, idToken, docId);
        sendJson(res, 200, { data: { deleted: true, docId } }, corsOrigin);
        return;
      }
      if (method === 'GET' && parts.length === 3 && parts[0] === 'documents' && parts[2] === 'versions') {
        const docId = assertValidId(parts[1], 'docId');
        const data = await service.listDocumentVersions(caller, idToken, docId);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && parts.length === 3 && parts[0] === 'documents' && parts[2] === 'versions') {
        const docId = assertValidId(parts[1], 'docId');
        const body = await readJsonBody(req, MAX_UPLOAD_BODY_BYTES);
        const data = await service.replaceDocumentVersion(caller, idToken, docId, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (
        method === 'GET' &&
        parts.length === 3 &&
        parts[0] === 'documents' &&
        (parts[2] === 'download' || parts[2] === 'preview')
      ) {
        const docId = assertValidId(parts[1], 'docId');
        const versionRaw = url.searchParams.get('version');
        const versionNumber = versionRaw !== null ? Number(versionRaw) : undefined;
        if (versionNumber !== undefined && (!Number.isInteger(versionNumber) || versionNumber < 1 || versionNumber > 1000)) {
          throw new ComplianceError(
            { code: 'VALIDATION_ERROR', message: 'version query parameter must be an integer between 1 and 1000.' },
            400,
          );
        }
        const ticket = url.searchParams.get('ticket') ?? undefined;
        const bin = await service.fetchDocumentBinary(caller, idToken, docId, {
          mode: parts[2],
          versionNumber,
          ticket,
        });
        sendBinary(res, bin, corsOrigin);
        return;
      }
      if (method === 'POST' && parts.length === 3 && parts[0] === 'documents' && parts[2] === 'download-ticket') {
        const docId = assertValidId(parts[1], 'docId');
        const body = await readJsonBody(req);
        const data = await service.issueDocumentDownloadTicket(caller, idToken, docId, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && parts.length === 3 && parts[0] === 'documents' && parts[2] === 'share') {
        const docId = assertValidId(parts[1], 'docId');
        const body = await readJsonBody(req);
        const data = await service.shareDocument(caller, idToken, docId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'DELETE' && parts.length === 4 && parts[0] === 'documents' && parts[2] === 'share') {
        const docId = assertValidId(parts[1], 'docId');
        const recipientUid = assertValidId(parts[3], 'recipientUid');
        const data = await service.revokeDocumentShare(caller, idToken, docId, recipientUid);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && parts.length === 3 && parts[0] === 'documents' && parts[2] === 'archive') {
        const docId = assertValidId(parts[1], 'docId');
        const body = await readJsonBody(req);
        const data = await service.archiveDocument(caller, idToken, docId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'GET' && parts.length === 3 && parts[0] === 'documents' && parts[2] === 'access-logs') {
        const docId = assertValidId(parts[1], 'docId');
        const data = await service.listDocumentAccessLogs(caller, idToken, docId);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'renewals') {
        const data = await service.listRenewals(caller, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'renewals') {
        const body = await readJsonBody(req);
        const data = await service.createRenewal(caller, idToken, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (method === 'PATCH' && parts.length === 2 && parts[0] === 'renewals') {
        const renewalId = assertValidId(parts[1], 'renewalId');
        const body = await readJsonBody(req);
        const data = await service.updateRenewal(caller, idToken, renewalId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'filings') {
        const data = await service.listFilings(caller, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'filings') {
        const body = await readJsonBody(req);
        const data = await service.createFiling(caller, idToken, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (method === 'PATCH' && parts.length === 2 && parts[0] === 'filings') {
        const filingId = assertValidId(parts[1], 'filingId');
        const body = await readJsonBody(req);
        const data = await service.updateFiling(caller, idToken, filingId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'deadlines') {
        const data = await service.listDeadlines(caller, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'deadlines') {
        const body = await readJsonBody(req);
        const data = await service.createDeadline(caller, idToken, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (method === 'PATCH' && parts.length === 2 && parts[0] === 'deadlines') {
        const deadlineId = assertValidId(parts[1], 'deadlineId');
        const body = await readJsonBody(req);
        const data = await service.updateDeadline(caller, idToken, deadlineId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'GET' && routePath === 'calendar.ics') {
        const ics = await service.exportCalendarIcs(caller, idToken);
        sendIcs(res, ics, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'notifications') {
        const data = await service.listNotifications(caller, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'PATCH' && parts.length === 2 && parts[0] === 'notifications') {
        const notificationId = assertValidId(parts[1], 'notificationId');
        const body = await readJsonBody(req);
        const data = await service.updateNotification(caller, idToken, notificationId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'referrals/directory') {
        sendJson(res, 200, { data: service.getReferralDirectory() }, corsOrigin);
        return;
      }
      if (method === 'GET' && routePath === 'referrals') {
        const data = await service.listReferrals(caller, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }
      if (method === 'POST' && routePath === 'referrals') {
        const body = await readJsonBody(req);
        const data = await service.createReferral(caller, idToken, body);
        sendJson(res, 201, { data }, corsOrigin);
        return;
      }
      if (method === 'PATCH' && parts.length === 2 && parts[0] === 'referrals') {
        const referralId = assertValidId(parts[1], 'referralId');
        const body = await readJsonBody(req);
        const data = await service.updateReferral(caller, idToken, referralId, body);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      if (method === 'GET' && routePath === 'audit-logs') {
        const data = await service.listAuditLogs(caller, idToken);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      if (method === 'POST' && routePath === 'ai-assist') {
        const body = await readJsonBody(req);
        const data = await service.getAiPreparationAssistance(idToken, body, caller);
        sendJson(res, 200, { data }, corsOrigin);
        return;
      }

      const allowedMethods = allowedMethodsForComplianceRoute(routePath, parts);
      if (allowedMethods.length > 0) {
        const allowHeader = [...allowedMethods, 'OPTIONS'].join(', ');
        sendJson(
          res,
          405,
          {
            error: {
              code: 'METHOD_NOT_ALLOWED',
              message: `Method ${method} is not allowed on /api/compliance/${routePath}. Allowed: ${allowedMethods.join(', ')}.`,
            },
          },
          corsOrigin,
          { Allow: allowHeader },
        );
        return;
      }

      sendJson(
        res,
        404,
        { error: { code: 'NOT_FOUND', message: `Compliance route not found: ${method} /api/compliance/${routePath}` } },
        corsOrigin,
      );
    } catch (err) {
      if (err instanceof ComplianceError) {
        sendJson(res, err.httpStatus, { error: err.payload }, corsOrigin);
        return;
      }
      sendJson(
        res,
        500,
        { error: { code: 'STORE_ERROR', message: 'Unexpected server error while handling compliance request.' } },
        corsOrigin,
      );
    }
  };
}

export const handleComplianceApiRequest = createComplianceApiHandler();
