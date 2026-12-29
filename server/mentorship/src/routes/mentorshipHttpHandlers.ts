import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  MentorshipCallerContext,
  MentorshipRelationshipStatus,
  MentorshipRequestStatus,
  MentorshipSessionStatus,
} from '../contracts/types.js';
import {
  MentorshipError,
  assertValidIsoTimestamp,
  assertValidTimezone,
  assertSafeHttpsUrl,
  resolveCorsOrigin,
  sanitizePlainText,
  sharedMentorshipRateLimiter,
  verifyFirebaseIdToken,
} from '../security/mentorshipSecurity.js';
import { defaultMentorshipStore } from '../store/mentorshipRepository.js';
import { MentorshipService } from '../services/mentorshipService.js';

const MAX_BODY_BYTES = 128 * 1024; // 128 KB strict cap

export const defaultMentorshipService = new MentorshipService({
  store: defaultMentorshipStore,
});

function setCorsHeaders(req: IncomingMessage, res: ServerResponse): boolean {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const host = typeof req.headers.host === 'string' ? req.headers.host : undefined;
  const allowedOrigin = resolveCorsOrigin(origin, host);
  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  }
  return Boolean(origin && !allowedOrigin);
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new MentorshipError({ code: 'INVALID_PARAMETER', message: 'Request payload exceeds 128 KB limit.' }, 413));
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
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new MentorshipError({ code: 'INVALID_PARAMETER', message: 'Malformed JSON body.' }, 400));
      }
    });
    req.on('error', () => {
      reject(new MentorshipError({ code: 'INVALID_PARAMETER', message: 'Unable to read request body.' }, 400));
    });
  });
}

function checkRateLimit(callerKey: string): void {
  const result = sharedMentorshipRateLimiter.check(callerKey, 'mentorship', 90, 60_000);
  if (!result.allowed) {
    throw new MentorshipError(
      { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down and try again.' },
      429,
    );
  }
}

export interface MentorshipHandlerDependencies {
  readonly service?: MentorshipService;
  readonly verifyToken?: typeof verifyFirebaseIdToken;
  readonly resolveAdminRole?: (uid: string, idToken: string) => Promise<boolean>;
}

async function resolveOptionalCaller(
  req: IncomingMessage,
  deps: MentorshipHandlerDependencies,
): Promise<MentorshipCallerContext | null> {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
  if (!authHeader) return null;
  const verify = deps.verifyToken ?? verifyFirebaseIdToken;
  const verified = await verify(authHeader);
  if (verified.error || !verified.caller || !verified.idToken) {
    throw new MentorshipError(
      verified.error ?? { code: 'UNAUTHORIZED', message: 'Invalid or expired Firebase ID token.' },
      401,
    );
  }
  const isAdmin = deps.resolveAdminRole
    ? await deps.resolveAdminRole(verified.caller.uid, verified.idToken)
    : false;
  return {
    uid: verified.caller.uid,
    email: verified.caller.email ?? '',
    emailVerified: verified.caller.emailVerified,
    idToken: verified.idToken,
    isAdmin,
  };
}

async function requireCaller(
  req: IncomingMessage,
  deps: MentorshipHandlerDependencies,
): Promise<MentorshipCallerContext> {
  const caller = await resolveOptionalCaller(req, deps);
  if (!caller) {
    throw new MentorshipError(
      { code: 'UNAUTHORIZED', message: 'Authentication required. Provide a valid Firebase Bearer ID token.' },
      401,
    );
  }
  return caller;
}

export async function handleMentorshipApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
  deps: MentorshipHandlerDependencies = {},
): Promise<void> {
  const disallowedOrigin = setCorsHeaders(req, res);
  const method = (req.method ?? 'GET').toUpperCase();

  if (method === 'OPTIONS') {
    if (disallowedOrigin) {
      sendJson(res, 403, { code: 'FORBIDDEN', message: 'Origin is not permitted by CORS policy.' });
      return;
    }
    res.statusCode = 204;
    res.end();
    return;
  }

  const service = deps.service ?? defaultMentorshipService;

  try {
    if (disallowedOrigin) {
      throw new MentorshipError({ code: 'FORBIDDEN', message: 'Origin is not permitted by CORS policy.' }, 403);
    }

    const host = typeof req.headers.host === 'string' ? req.headers.host : 'localhost';
    const parsedUrl = new URL(req.url ?? '/', `http://${host}`);
    const fullPath = parsedUrl.pathname.replace(/\/+$/, '') || '/';
    const route = fullPath.startsWith('/api/mentorship')
      ? fullPath.slice('/api/mentorship'.length) || '/'
      : fullPath;

    const ipKey = typeof req.socket?.remoteAddress === 'string' ? req.socket.remoteAddress : 'unknown';

    // Public read endpoints
    if (method === 'GET' && route === '/reference') {
      checkRateLimit(`ip:${ipKey}:ref`);
      sendJson(res, 200, service.getReferenceData());
      return;
    }

    if (method === 'GET' && route === '/mentors') {
      const caller = await resolveOptionalCaller(req, deps);
      checkRateLimit(caller ? `u:${caller.uid}` : `ip:${ipKey}:mentors`);
      const q = parsedUrl.searchParams;
      const mentors = await service.discoverMentors(
        {
          q: q.get('q') ?? undefined,
          category: q.get('category') ?? undefined,
          countryCode: q.get('countryCode') ?? undefined,
          language: q.get('language') ?? undefined,
          format: q.get('format') ?? undefined,
          pricingModel: q.get('pricingModel') ?? undefined,
          verifiedOnly: q.get('verifiedOnly') === 'true',
          acceptingOnly: q.get('acceptingOnly') === 'true',
          sort: (q.get('sort') as 'EXPERIENCE_DESC' | 'COMPLETED_SESSIONS_DESC' | 'FEE_ASC' | 'RATING_DESC' | null) ?? undefined,
        },
        caller,
      );
      sendJson(res, 200, { mentors });
      return;
    }

    const mentorDetailMatch = route.match(/^\/mentors\/([a-zA-Z0-9_-]{1,128})$/);
    if (method === 'GET' && mentorDetailMatch) {
      const caller = await resolveOptionalCaller(req, deps);
      checkRateLimit(caller ? `u:${caller.uid}` : `ip:${ipKey}:mentor`);
      const mentor = await service.getMentorPublicProfile(mentorDetailMatch[1]!, caller);
      sendJson(res, 200, { mentor });
      return;
    }

    if (method === 'GET' && route === '/programmes') {
      const caller = await resolveOptionalCaller(req, deps);
      checkRateLimit(caller ? `u:${caller.uid}` : `ip:${ipKey}:prog`);
      const programmes = await service.listProgrammes(caller);
      sendJson(res, 200, { programmes });
      return;
    }

    // All remaining routes require verified Firebase authentication
    const caller = await requireCaller(req, deps);
    checkRateLimit(`u:${caller.uid}`);

    if (method === 'GET' && route === '/overview') {
      sendJson(res, 200, await service.getOverviewMetrics(caller));
      return;
    }

    if (method === 'GET' && route === '/profiles/mentor/me') {
      sendJson(res, 200, { profile: await service.getMyMentorProfile(caller) });
      return;
    }
    if ((method === 'PUT' || method === 'POST') && route === '/profiles/mentor/me') {
      const body = await readJsonBody(req);
      sendJson(res, 200, { profile: await service.upsertMyMentorProfile(caller, body) });
      return;
    }

    if (method === 'GET' && route === '/profiles/mentee/me') {
      sendJson(res, 200, { profile: await service.getMyMenteeProfile(caller) });
      return;
    }
    if ((method === 'PUT' || method === 'POST') && route === '/profiles/mentee/me') {
      const body = await readJsonBody(req);
      sendJson(res, 200, { profile: await service.upsertMyMenteeProfile(caller, body) });
      return;
    }

    if (method === 'GET' && route === '/recommendations') {
      sendJson(res, 200, { recommendations: await service.getRecommendations(caller) });
      return;
    }

    if (method === 'GET' && route === '/verifications') {
      sendJson(res, 200, { records: await service.listVerificationRecords(caller) });
      return;
    }
    if (method === 'POST' && route === '/verifications') {
      const body = await readJsonBody(req);
      sendJson(res, 201, { record: await service.submitVerification(caller, body) });
      return;
    }
    const verReviewMatch = route.match(/^\/verifications\/([a-zA-Z0-9_-]{1,128})\/review$/);
    if (method === 'POST' && verReviewMatch) {
      const body = await readJsonBody(req);
      sendJson(res, 200, { record: await service.reviewVerification(caller, verReviewMatch[1]!, body) });
      return;
    }

    if (method === 'GET' && route === '/requests') {
      sendJson(res, 200, { requests: await service.listMyRequests(caller) });
      return;
    }
    if (method === 'POST' && route === '/requests') {
      const body = await readJsonBody(req);
      sendJson(res, 201, { request: await service.createRequest(caller, body) });
      return;
    }
    const reqTransitionMatch = route.match(/^\/requests\/([a-zA-Z0-9_-]{1,128})\/transition$/);
    if (method === 'POST' && reqTransitionMatch) {
      const body = (await readJsonBody(req)) as Record<string, unknown>;
      const status = typeof body.status === 'string' ? (body.status as MentorshipRequestStatus) : ('' as MentorshipRequestStatus);
      const note = typeof body.note === 'string' ? body.note : undefined;
      sendJson(res, 200, await service.transitionRequest(caller, reqTransitionMatch[1]!, status, note));
      return;
    }

    if (method === 'GET' && route === '/relationships') {
      sendJson(res, 200, { relationships: await service.listMyRelationships(caller) });
      return;
    }
    const relTransitionMatch = route.match(/^\/relationships\/([a-zA-Z0-9_-]{1,128})\/transition$/);
    if (method === 'POST' && relTransitionMatch) {
      const body = (await readJsonBody(req)) as Record<string, unknown>;
      const status = typeof body.status === 'string'
        ? (body.status as MentorshipRelationshipStatus)
        : ('' as MentorshipRelationshipStatus);
      const note = typeof body.note === 'string' ? body.note : undefined;
      sendJson(res, 200, { relationship: await service.transitionRelationship(caller, relTransitionMatch[1]!, status, note) });
      return;
    }

    if (method === 'GET' && route === '/sessions') {
      sendJson(res, 200, { sessions: await service.listMySessions(caller) });
      return;
    }
    if (method === 'POST' && route === '/sessions') {
      const body = await readJsonBody(req);
      sendJson(res, 201, { session: await service.scheduleSession(caller, body) });
      return;
    }
    const sessionIcsMatch = route.match(/^\/sessions\/([a-zA-Z0-9_-]{1,128})\/ics$/);
    if (method === 'GET' && sessionIcsMatch) {
      const ics = await service.getSessionIcs(caller, sessionIcsMatch[1]!);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="mentorship-${sessionIcsMatch[1]}.ics"`);
      res.setHeader('Cache-Control', 'no-store');
      res.end(ics);
      return;
    }
    const sessionStatusMatch = route.match(/^\/sessions\/([a-zA-Z0-9_-]{1,128})\/status$/);
    if (method === 'POST' && sessionStatusMatch) {
      const body = (await readJsonBody(req)) as Record<string, unknown>;
      const status = typeof body.status === 'string'
        ? (body.status as MentorshipSessionStatus)
        : ('' as MentorshipSessionStatus);
      const patch = {
        scheduledStartIso: body.scheduledStartIso
          ? assertValidIsoTimestamp(body.scheduledStartIso, 'scheduledStartIso')
          : undefined,
        timezone: body.timezone ? assertValidTimezone(body.timezone) : undefined,
        meetingLink: body.meetingLink
          ? assertSafeHttpsUrl(body.meetingLink, 'meetingLink', { allowEmpty: true }) || undefined
          : undefined,
      };
      sendJson(res, 200, { session: await service.transitionSession(caller, sessionStatusMatch[1]!, status, patch) });
      return;
    }
    const sessionAttMatch = route.match(/^\/sessions\/([a-zA-Z0-9_-]{1,128})\/attendance$/);
    if (method === 'POST' && sessionAttMatch) {
      const body = await readJsonBody(req);
      sendJson(res, 200, { session: await service.markSessionAttendance(caller, sessionAttMatch[1]!, body) });
      return;
    }

    if (method === 'GET' && route === '/action-plans') {
      sendJson(res, 200, { plans: await service.listActionPlansWithMetrics(caller) });
      return;
    }
    if (method === 'POST' && route === '/action-plans') {
      const body = await readJsonBody(req);
      sendJson(res, 201, { plan: await service.createActionPlan(caller, body) });
      return;
    }
    const planItemCreateMatch = route.match(/^\/action-plans\/([a-zA-Z0-9_-]{1,128})\/items$/);
    if (method === 'POST' && planItemCreateMatch) {
      const body = await readJsonBody(req);
      sendJson(res, 201, { item: await service.addActionItem(caller, planItemCreateMatch[1]!, body) });
      return;
    }
    const planItemUpdateMatch = route.match(/^\/action-plans\/([a-zA-Z0-9_-]{1,128})\/items\/([a-zA-Z0-9_-]{1,128})$/);
    if (method === 'PATCH' && planItemUpdateMatch) {
      const body = await readJsonBody(req);
      sendJson(res, 200, {
        item: await service.updateActionItem(caller, planItemUpdateMatch[1]!, planItemUpdateMatch[2]!, body),
      });
      return;
    }

    if (method === 'POST' && route === '/programmes') {
      const body = await readJsonBody(req);
      sendJson(res, 201, { programme: await service.createProgramme(caller, body) });
      return;
    }
    const progApplyMatch = route.match(/^\/programmes\/([a-zA-Z0-9_-]{1,128})\/apply$/);
    if (method === 'POST' && progApplyMatch) {
      const body = await readJsonBody(req);
      sendJson(res, 201, { application: await service.applyToProgramme(caller, progApplyMatch[1]!, body) });
      return;
    }
    if (method === 'GET' && route === '/programme-applications') {
      sendJson(res, 200, { applications: await service.listMyProgrammeApplications(caller) });
      return;
    }
    const progAppStatusMatch = route.match(/^\/programme-applications\/([a-zA-Z0-9_-]{1,128})\/status$/);
    if (method === 'PATCH' && progAppStatusMatch) {
      const body = await readJsonBody(req);
      sendJson(res, 200, {
        application: await service.updateProgrammeApplicationStatus(caller, progAppStatusMatch[1]!, body),
      });
      return;
    }

    if (method === 'POST' && route === '/feedback') {
      const body = await readJsonBody(req);
      sendJson(res, 201, { feedback: await service.submitFeedback(caller, body) });
      return;
    }

    if (method === 'GET' && route === '/reports') {
      sendJson(res, 200, { reports: await service.listReports(caller) });
      return;
    }
    if (method === 'POST' && route === '/reports') {
      const body = await readJsonBody(req);
      sendJson(res, 201, { report: await service.submitReport(caller, body) });
      return;
    }
    const reportReviewMatch = route.match(/^\/reports\/([a-zA-Z0-9_-]{1,128})\/review$/);
    if (method === 'PATCH' && reportReviewMatch) {
      const body = await readJsonBody(req);
      sendJson(res, 200, { report: await service.reviewReport(caller, reportReviewMatch[1]!, body) });
      return;
    }

    if (method === 'GET' && route === '/notes') {
      sendJson(res, 200, { notes: await service.listMyNotes(caller) });
      return;
    }
    if (method === 'POST' && route === '/notes') {
      const body = await readJsonBody(req);
      sendJson(res, 201, { note: await service.createNote(caller, body) });
      return;
    }
    const noteDeleteMatch = route.match(/^\/notes\/([a-zA-Z0-9_-]{1,128})$/);
    if (method === 'DELETE' && noteDeleteMatch) {
      await service.deleteNote(caller, noteDeleteMatch[1]!);
      sendJson(res, 200, { deleted: true });
      return;
    }

    if (method === 'GET' && route === '/documents') {
      sendJson(res, 200, { documents: await service.listMySharedDocuments(caller) });
      return;
    }
    if (method === 'POST' && route === '/documents') {
      const body = await readJsonBody(req);
      sendJson(res, 201, { document: await service.addSharedDocument(caller, body) });
      return;
    }
    const docDeleteMatch = route.match(/^\/documents\/([a-zA-Z0-9_-]{1,128})$/);
    if (method === 'DELETE' && docDeleteMatch) {
      await service.deleteSharedDocument(caller, docDeleteMatch[1]!);
      sendJson(res, 200, { deleted: true });
      return;
    }

    if (method === 'POST' && route === '/ai-draft-agenda') {
      const body = await readJsonBody(req);
      sendJson(res, 200, service.draftSessionAgenda(caller, body));
      return;
    }

    sendJson(res, 404, { code: 'NOT_FOUND', message: `Mentorship API route not found: ${method} ${route}` });
  } catch (err) {
    if (err instanceof MentorshipError) {
      sendJson(res, err.httpStatus, err.payload);
      return;
    }
    const msg = err instanceof Error ? sanitizePlainText(err.message, 240) : 'Unexpected server error.';
    sendJson(res, 500, { code: 'INTERNAL_ERROR', message: msg });
  }
}
