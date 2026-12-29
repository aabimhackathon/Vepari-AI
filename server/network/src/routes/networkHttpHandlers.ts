import type { IncomingMessage, ServerResponse } from 'node:http';
import type { NetworkCallerContext } from '../contracts/types.js';
import {
  EndpointRateLimiter,
  NetworkError,
  assertVerifiedEmail,
  resolveCorsOrigin,
  sanitizeErrorMessage,
  sharedNetworkRateLimiter,
  verifyFirebaseIdToken,
} from '../security/networkSecurity.js';
import { validateConnectionActionInput, validateConnectionRequestInput } from '../security/networkValidation.js';
import { NetworkService, type NetworkNotificationSink } from '../services/networkService.js';
import { networkRepository, type NetworkStore } from '../store/networkRepository.js';

const MAX_BODY_BYTES = 128 * 1024;

export interface NetworkHandlerDependencies {
  readonly store?: NetworkStore;
  readonly verifyToken?: typeof verifyFirebaseIdToken;
  readonly rateLimiter?: EndpointRateLimiter;
  readonly allowedOrigins?: readonly string[];
  readonly onNotification?: NetworkNotificationSink;
  readonly clock?: () => Date;
}

function setSecurityHeaders(res: ServerResponse, corsOrigin: string | null, isPrivate: boolean): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Vary', 'Origin');
  if (corsOrigin) {
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  }
  res.setHeader('Cache-Control', isPrivate ? 'no-store, private' : 'public, max-age=60');
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  corsOrigin: string | null,
  isPrivate: boolean,
  extraHeaders?: Record<string, string>,
): void {
  setSecurityHeaders(res, corsOrigin, isPrivate);
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new NetworkError({ code: 'INVALID_PARAMETER', message: 'Request body exceeds 128 KB limit.' }, 413));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown);
      } catch {
        reject(new NetworkError({ code: 'INVALID_PARAMETER', message: 'Invalid JSON request body.' }, 400));
      }
    });
    req.on('error', () => {
      reject(new NetworkError({ code: 'INVALID_PARAMETER', message: 'Failed to read request body.' }, 400));
    });
  });
}

function getClientIpKey(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : fwd;
  const first = raw?.split(',')[0]?.trim();
  return first || req.socket?.remoteAddress || 'unknown';
}

function normalizePath(rawUrl: string): { readonly pathname: string; readonly searchParams: URLSearchParams } {
  const parsed = new URL(rawUrl, 'http://localhost');
  let pathname = parsed.pathname;
  if (pathname.startsWith('/api/network')) {
    pathname = pathname.slice('/api/network'.length);
  }
  pathname = pathname.replace(/\/+$/, '') || '/';
  return { pathname, searchParams: parsed.searchParams };
}

export async function handleNetworkApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
  deps?: NetworkHandlerDependencies,
): Promise<void> {
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const hostHeader = typeof req.headers.host === 'string' ? req.headers.host : undefined;
  const corsOrigin = resolveCorsOrigin(originHeader, hostHeader, deps?.allowedOrigins);

  if (req.method === 'OPTIONS') {
    if (originHeader && !corsOrigin) {
      sendJson(res, 403, { error: { code: 'FORBIDDEN', message: 'Origin is not allowed by CORS policy.' } }, null, true);
      return;
    }
    setSecurityHeaders(res, corsOrigin, true);
    res.writeHead(204);
    res.end();
    return;
  }

  const verifyFn = deps?.verifyToken ?? verifyFirebaseIdToken;
  const limiter = deps?.rateLimiter ?? sharedNetworkRateLimiter;
  const service = new NetworkService({
    store: deps?.store ?? networkRepository,
    onNotification: deps?.onNotification,
    clock: deps?.clock,
  });

  const method = (req.method || 'GET').toUpperCase();
  const { pathname, searchParams } = normalizePath(req.url || '/');

  const authenticate = async (required: boolean): Promise<NetworkCallerContext | null> => {
    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
    if (!authHeader && !required) return null;
    const verification = await verifyFn(authHeader);
    if (verification.error || !verification.caller || !verification.idToken) {
      throw new NetworkError(
        verification.error ?? { code: 'UNAUTHORIZED', message: 'Authentication required.' },
        401,
      );
    }
    return {
      uid: verification.caller.uid,
      email: verification.caller.email,
      emailVerified: verification.caller.emailVerified,
      idToken: verification.idToken,
    };
  };

  const enforceLimit = (key: string, endpoint: string, limit: number, windowMs: number): void => {
    const check = limiter.check(key, endpoint, limit, windowMs);
    if (!check.allowed) {
      throw new NetworkError(
        {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please wait before retrying.',
          details: { retryAfterSeconds: check.retryAfterSeconds },
        },
        429,
      );
    }
  };

  const isPrivateRoute = !['/organisations', '/events', '/reference-data'].includes(pathname);

  try {
    // Reject explicitly disallowed cross-origin requests with Origin header
    if (originHeader && !corsOrigin) {
      throw new NetworkError(
        { code: 'FORBIDDEN', message: 'Origin is not permitted by CORS policy.' },
        403,
      );
    }

    const clientIp = getClientIpKey(req);

    // --- Public / Optionally-Authenticated GET Endpoints ---
    if (method === 'GET' && pathname === '/organisations') {
      enforceLimit(clientIp, 'network:public', 120, 60_000);
      const data = service.listOrganisations({
        type: searchParams.get('type') ?? undefined,
        countryCode: searchParams.get('countryCode') ?? undefined,
        q: searchParams.get('q') ?? undefined,
      });
      sendJson(res, 200, { organisations: data }, corsOrigin, false);
      return;
    }

    if (method === 'GET' && pathname === '/events') {
      enforceLimit(clientIp, 'network:public', 120, 60_000);
      const rawScope = (searchParams.get('scope') ?? 'upcoming').toLowerCase();
      const scope: 'upcoming' | 'historical' | 'all' =
        rawScope === 'historical' || rawScope === 'all' ? rawScope : 'upcoming';
      const data = service.listEvents(scope);
      sendJson(res, 200, { events: data, scope }, corsOrigin, false);
      return;
    }

    if (method === 'GET' && pathname === '/reference-data') {
      enforceLimit(clientIp, 'network:public', 120, 60_000);
      sendJson(res, 200, service.getReferenceData(), corsOrigin, false);
      return;
    }

    if (method === 'GET' && pathname === '/metrics') {
      enforceLimit(clientIp, 'network:metrics', 60, 60_000);
      const caller = await authenticate(false);
      if (caller && !caller.emailVerified) {
        sendJson(res, 200, { metrics: await service.getMetrics(null) }, corsOrigin, true);
        return;
      }
      const metrics = await service.getMetrics(caller);
      sendJson(res, 200, { metrics }, corsOrigin, Boolean(caller));
      return;
    }

    if (method === 'GET' && pathname === '/discover') {
      enforceLimit(clientIp, 'network:discover', 90, 60_000);
      const caller = await authenticate(false);
      const rawType = (searchParams.get('type') ?? 'ALL').toUpperCase();
      const type: 'ALL' | 'INDIVIDUAL' | 'BUSINESS' | 'ORGANISATION' =
        rawType === 'INDIVIDUAL' || rawType === 'BUSINESS' || rawType === 'ORGANISATION' ? rawType : 'ALL';
      const result = await service.discover(caller, {
        q: searchParams.get('q') ?? undefined,
        countryCode: searchParams.get('countryCode') ?? undefined,
        industry: searchParams.get('industry') ?? undefined,
        type,
      });
      sendJson(res, 200, result, corsOrigin, Boolean(caller));
      return;
    }

    if (method === 'GET' && pathname === '/trade') {
      enforceLimit(clientIp, 'network:public', 120, 60_000);
      const caller = await authenticate(false);
      const listings = await service.listTradeListings(caller, {
        countryCode: searchParams.get('countryCode') ?? undefined,
        listingType: searchParams.get('listingType') ?? undefined,
        q: searchParams.get('q') ?? undefined,
      });
      sendJson(res, 200, { listings }, corsOrigin, false);
      return;
    }

    if (method === 'GET' && pathname === '/collaborations') {
      enforceLimit(clientIp, 'network:public', 120, 60_000);
      const caller = await authenticate(false);
      const opportunities = await service.listCollaborations(caller, {
        countryCode: searchParams.get('countryCode') ?? undefined,
        category: searchParams.get('category') ?? undefined,
      });
      sendJson(res, 200, { opportunities }, corsOrigin, false);
      return;
    }

    // --- Strictly Authenticated + Email-Verified Endpoints ---
    const caller = await authenticate(true);
    if (!caller) {
      throw new NetworkError({ code: 'UNAUTHORIZED', message: 'Authentication required.' }, 401);
    }
    assertVerifiedEmail(caller);
    enforceLimit(caller.uid, 'network:auth', 120, 60_000);

    // Individual Profile
    if (pathname === '/profile') {
      if (method === 'GET') {
        const profile = await service.getMyProfile(caller);
        sendJson(res, 200, { profile }, corsOrigin, true);
        return;
      }
      if (method === 'POST' || method === 'PUT') {
        enforceLimit(caller.uid, 'network:write', 30, 60_000);
        const body = await readJsonBody(req);
        const profile = await service.upsertIndividualProfile(caller, body);
        sendJson(res, 200, { profile }, corsOrigin, true);
        return;
      }
    }

    // Business Profiles CRUD
    if (pathname === '/business-profiles') {
      if (method === 'GET') {
        const profiles = await service.listMyBusinessProfiles(caller);
        sendJson(res, 200, { businessProfiles: profiles }, corsOrigin, true);
        return;
      }
      if (method === 'POST') {
        enforceLimit(caller.uid, 'network:write', 20, 60_000);
        const body = await readJsonBody(req);
        const businessProfile = await service.createBusinessProfile(caller, body);
        sendJson(res, 201, { businessProfile }, corsOrigin, true);
        return;
      }
    }
    const bizMatch = /^\/business-profiles\/([^/]+)$/.exec(pathname);
    if (bizMatch) {
      const businessId = decodeURIComponent(bizMatch[1]!);
      if (method === 'PUT' || method === 'PATCH') {
        enforceLimit(caller.uid, 'network:write', 20, 60_000);
        const body = await readJsonBody(req);
        const businessProfile = await service.updateBusinessProfile(caller, businessId, body);
        sendJson(res, 200, { businessProfile }, corsOrigin, true);
        return;
      }
      if (method === 'DELETE') {
        enforceLimit(caller.uid, 'network:write', 20, 60_000);
        await service.deleteBusinessProfile(caller, businessId);
        sendJson(res, 200, { deleted: true, businessId }, corsOrigin, true);
        return;
      }
    }

    // Matches
    if (method === 'GET' && pathname === '/matches') {
      const matches = await service.matchConnections(caller);
      sendJson(res, 200, { matches }, corsOrigin, true);
      return;
    }

    // Connections & Lifecycle
    if (method === 'GET' && pathname === '/connections') {
      const connections = await service.listConnections(caller);
      sendJson(res, 200, connections, corsOrigin, true);
      return;
    }
    if (method === 'POST' && pathname === '/connections/request') {
      enforceLimit(caller.uid, 'network:conn-write', 20, 60_000);
      const body = await readJsonBody(req);
      const parsed = validateConnectionRequestInput(body);
      const request = await service.requestConnection(caller, parsed.recipientUserId, parsed.personalMessage);
      sendJson(res, 201, { request }, corsOrigin, true);
      return;
    }
    if (method === 'POST' && pathname === '/connections/accept') {
      enforceLimit(caller.uid, 'network:conn-write', 30, 60_000);
      const requestId = validateConnectionActionInput(await readJsonBody(req), 'requestId');
      const request = await service.acceptConnection(caller, requestId);
      sendJson(res, 200, { request }, corsOrigin, true);
      return;
    }
    if (method === 'POST' && pathname === '/connections/decline') {
      enforceLimit(caller.uid, 'network:conn-write', 30, 60_000);
      const requestId = validateConnectionActionInput(await readJsonBody(req), 'requestId');
      const request = await service.declineConnection(caller, requestId);
      sendJson(res, 200, { request }, corsOrigin, true);
      return;
    }
    if (method === 'POST' && pathname === '/connections/withdraw') {
      enforceLimit(caller.uid, 'network:conn-write', 30, 60_000);
      const requestId = validateConnectionActionInput(await readJsonBody(req), 'requestId');
      const request = await service.withdrawConnection(caller, requestId);
      sendJson(res, 200, { request }, corsOrigin, true);
      return;
    }
    if (method === 'POST' && pathname === '/connections/remove') {
      enforceLimit(caller.uid, 'network:conn-write', 30, 60_000);
      const requestId = validateConnectionActionInput(await readJsonBody(req), 'requestId');
      const request = await service.removeConnection(caller, requestId);
      sendJson(res, 200, { request }, corsOrigin, true);
      return;
    }
    if (method === 'POST' && pathname === '/connections/block') {
      enforceLimit(caller.uid, 'network:block', 20, 60_000);
      const block = await service.blockUser(caller, await readJsonBody(req));
      sendJson(res, 201, { block }, corsOrigin, true);
      return;
    }
    if (method === 'POST' && pathname === '/connections/unblock') {
      enforceLimit(caller.uid, 'network:block', 20, 60_000);
      const blockedUid = validateConnectionActionInput(await readJsonBody(req), 'targetUserId');
      await service.unblockUser(caller, blockedUid);
      sendJson(res, 200, { unblocked: true, blockedUid }, corsOrigin, true);
      return;
    }

    // Conversations & Messaging
    if (method === 'GET' && pathname === '/conversations') {
      const conversations = await service.listConversations(caller);
      sendJson(res, 200, { conversations }, corsOrigin, true);
      return;
    }
    if (method === 'GET' && pathname === '/messages') {
      const conversationId = searchParams.get('conversationId');
      if (!conversationId) {
        const conversations = await service.listConversations(caller);
        sendJson(res, 200, { conversations, messages: [] }, corsOrigin, true);
        return;
      }
      const messages = await service.listConversationMessages(caller, conversationId);
      sendJson(res, 200, { conversationId, messages }, corsOrigin, true);
      return;
    }
    if (method === 'POST' && pathname === '/messages') {
      enforceLimit(caller.uid, 'network:message', 25, 60_000);
      const result = await service.sendMessage(caller, await readJsonBody(req));
      sendJson(res, 201, result, corsOrigin, true);
      return;
    }
    if ((method === 'PATCH' || method === 'POST') && pathname === '/messages/read') {
      enforceLimit(caller.uid, 'network:write', 60, 60_000);
      const result = await service.markMessageRead(caller, await readJsonBody(req));
      sendJson(res, 200, { read: true, ...result }, corsOrigin, true);
      return;
    }

    // Relationship Notes CRUD
    if (pathname === '/notes') {
      if (method === 'GET') {
        const notes = await service.listRelationshipNotes(caller);
        sendJson(res, 200, { notes }, corsOrigin, true);
        return;
      }
      if (method === 'POST') {
        enforceLimit(caller.uid, 'network:write', 30, 60_000);
        const note = await service.createRelationshipNote(caller, await readJsonBody(req));
        sendJson(res, 201, { note }, corsOrigin, true);
        return;
      }
    }
    const noteMatch = /^\/notes\/([^/]+)$/.exec(pathname);
    if (noteMatch) {
      const noteId = decodeURIComponent(noteMatch[1]!);
      if (method === 'PUT' || method === 'PATCH') {
        enforceLimit(caller.uid, 'network:write', 30, 60_000);
        const note = await service.updateRelationshipNote(caller, noteId, await readJsonBody(req));
        sendJson(res, 200, { note }, corsOrigin, true);
        return;
      }
      if (method === 'DELETE') {
        enforceLimit(caller.uid, 'network:write', 30, 60_000);
        await service.deleteRelationshipNote(caller, noteId);
        sendJson(res, 200, { deleted: true, noteId }, corsOrigin, true);
        return;
      }
    }

    // Business Enquiries (Stage 14 `/networkEnquiries` collection)
    if (pathname === '/enquiries') {
      if (method === 'GET') {
        const enquiries = await service.listEnquiries(caller);
        sendJson(res, 200, { enquiries }, corsOrigin, true);
        return;
      }
      if (method === 'POST') {
        enforceLimit(caller.uid, 'network:enquiry', 20, 60_000);
        const enquiry = await service.createEnquiry(caller, await readJsonBody(req));
        sendJson(res, 201, { enquiry }, corsOrigin, true);
        return;
      }
    }
    const enquiryMatch = /^\/enquiries\/([^/]+)$/.exec(pathname);
    if (enquiryMatch && (method === 'PUT' || method === 'PATCH')) {
      enforceLimit(caller.uid, 'network:write', 30, 60_000);
      const enquiryId = decodeURIComponent(enquiryMatch[1]!);
      const enquiry = await service.updateEnquiryStatus(caller, enquiryId, await readJsonBody(req));
      sendJson(res, 200, { enquiry }, corsOrigin, true);
      return;
    }

    // Trade Listings Write CRUD
    if (pathname === '/trade' && method === 'POST') {
      enforceLimit(caller.uid, 'network:write', 20, 60_000);
      const listing = await service.createTradeListing(caller, await readJsonBody(req));
      sendJson(res, 201, { listing }, corsOrigin, true);
      return;
    }
    const tradeMatch = /^\/trade\/([^/]+)$/.exec(pathname);
    if (tradeMatch) {
      const listingId = decodeURIComponent(tradeMatch[1]!);
      if (method === 'PUT' || method === 'PATCH') {
        enforceLimit(caller.uid, 'network:write', 20, 60_000);
        const listing = await service.updateTradeListing(caller, listingId, await readJsonBody(req));
        sendJson(res, 200, { listing }, corsOrigin, true);
        return;
      }
      if (method === 'DELETE') {
        enforceLimit(caller.uid, 'network:write', 20, 60_000);
        await service.deleteTradeListing(caller, listingId);
        sendJson(res, 200, { deleted: true, listingId }, corsOrigin, true);
        return;
      }
    }

    // Collaborations Write CRUD
    if (pathname === '/collaborations' && method === 'POST') {
      enforceLimit(caller.uid, 'network:write', 20, 60_000);
      const opportunity = await service.createCollaboration(caller, await readJsonBody(req));
      sendJson(res, 201, { opportunity }, corsOrigin, true);
      return;
    }
    const collabMatch = /^\/collaborations\/([^/]+)$/.exec(pathname);
    if (collabMatch) {
      const opportunityId = decodeURIComponent(collabMatch[1]!);
      if (method === 'PUT' || method === 'PATCH') {
        enforceLimit(caller.uid, 'network:write', 20, 60_000);
        const opportunity = await service.updateCollaboration(caller, opportunityId, await readJsonBody(req));
        sendJson(res, 200, { opportunity }, corsOrigin, true);
        return;
      }
      if (method === 'DELETE') {
        enforceLimit(caller.uid, 'network:write', 20, 60_000);
        await service.deleteCollaboration(caller, opportunityId);
        sendJson(res, 200, { deleted: true, opportunityId }, corsOrigin, true);
        return;
      }
    }

    // Reports
    if (pathname === '/reports') {
      if (method === 'GET') {
        const reports = await service.listMyReports(caller);
        sendJson(res, 200, { reports }, corsOrigin, true);
        return;
      }
      if (method === 'POST') {
        enforceLimit(caller.uid, 'network:report', 10, 60_000);
        const report = await service.submitReport(caller, await readJsonBody(req));
        sendJson(res, 201, { report }, corsOrigin, true);
        return;
      }
    }

    // Verifications
    if (pathname === '/verifications') {
      if (method === 'GET') {
        const verifications = await service.listMyVerifications(caller);
        sendJson(res, 200, { verifications }, corsOrigin, true);
        return;
      }
      if (method === 'POST') {
        enforceLimit(caller.uid, 'network:write', 10, 60_000);
        const verification = await service.submitVerification(caller, await readJsonBody(req));
        sendJson(res, 201, { verification }, corsOrigin, true);
        return;
      }
    }

    // Audit Logs
    if (method === 'GET' && pathname === '/audit-logs') {
      const auditLogs = await service.listMyAuditLogs(caller);
      sendJson(res, 200, { auditLogs }, corsOrigin, true);
      return;
    }

    throw new NetworkError({ code: 'NOT_FOUND', message: `Route ${method} ${pathname} not found.` }, 404);
  } catch (err) {
    if (err instanceof NetworkError) {
      const extraHeaders =
        err.httpStatus === 429 && typeof err.payload.details?.retryAfterSeconds === 'number'
          ? { 'Retry-After': String(err.payload.details.retryAfterSeconds) }
          : undefined;
      sendJson(res, err.httpStatus, { error: err.payload }, corsOrigin, isPrivateRoute, extraHeaders);
      return;
    }
    sendJson(
      res,
      500,
      { error: { code: 'INTERNAL_ERROR', message: sanitizeErrorMessage(err) } },
      corsOrigin,
      true,
    );
  }
}
