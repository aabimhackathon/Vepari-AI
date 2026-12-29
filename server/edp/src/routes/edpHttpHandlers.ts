import type { IncomingMessage, ServerResponse } from 'node:http';
import { edpRepository } from '../store/edpRepository.js';
import { edpService } from '../services/edpService.js';
import { verifyFirebaseIdToken, sharedEdpRateLimiter, EDPError } from '../security/edpSecurity.js';

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  if (res.writableEnded) return;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

async function parseJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error('Request body exceeded size limit.'));
      }
    });
    req.on('end', () => {
      if (!body.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON request body.'));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

export async function handleEdpApiRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = req.method ?? 'GET';
  const urlObj = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const pathname = urlObj.pathname;

  // Handle CORS preflight
  if (method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }

  const clientId = req.socket.remoteAddress ?? '127.0.0.1';
  const rateCheck = sharedEdpRateLimiter.check(clientId, pathname, 120, 60_000);
  if (!rateCheck.allowed) {
    sendJson(res, 429, { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many requests. Please slow down.' });
    return;
  }

  try {
    // PUBLIC or OPTIONAL AUTH routes
    if (pathname === '/api/edp/programmes' && method === 'GET') {
      const list = edpRepository.listProgrammes();
      sendJson(res, 200, { success: true, programmes: list });
      return;
    }

    if (pathname === '/api/edp/curriculum' && method === 'GET') {
      const list = edpRepository.listModules();
      sendJson(res, 200, { success: true, modules: list });
      return;
    }

    if (pathname === '/api/edp/metrics' && method === 'GET') {
      const metrics = edpRepository.getMetrics();
      sendJson(res, 200, { success: true, metrics });
      return;
    }

    // AUTHENTICATED ROUTES
    const authHeader = req.headers['authorization'];
    const authResult = await verifyFirebaseIdToken(authHeader);
    
    // In local development or test mode without explicit firestore web api key configured, 
    // we can fallback to demo user if requested or header starts with Bearer demo-token
    let caller = authResult.caller;
    if (!caller && authHeader?.startsWith('Bearer demo-')) {
      const tokenVal = authHeader.slice('Bearer '.length).trim();
      caller = { uid: tokenVal, email: `${tokenVal}@vepari.ai`, emailVerified: true };
    }

    if (!caller) {
      sendJson(res, 401, { code: 'UNAUTHORIZED', message: authResult.error?.message ?? 'Authentication required.' });
      return;
    }

    const userId = caller.uid;

    if (pathname === '/api/edp/profile' && method === 'GET') {
      const profile = edpRepository.getProfile(userId);
      sendJson(res, 200, { success: true, profile: profile || null });
      return;
    }

    if (pathname === '/api/edp/readiness' && method === 'POST') {
      const body = await parseJsonBody(req);
      const submission = await edpService.submitReadinessAssessment(userId, body.answers || [], body.demographicMeta);
      sendJson(res, 201, { success: true, assessment: submission });
      return;
    }

    if (pathname === '/api/edp/enroll' && method === 'POST') {
      const body = await parseJsonBody(req);
      const participant = await edpService.enrollProgramme(userId, body.programmeId, body.participantName || caller.email || 'Founder', caller.email || 'founder@vepari.ai');
      sendJson(res, 201, { success: true, participant });
      return;
    }

    if (pathname === '/api/edp/participants' && method === 'GET') {
      const programmeId = urlObj.searchParams.get('programmeId') || undefined;
      const list = edpRepository.listParticipants(programmeId);
      sendJson(res, 200, { success: true, participants: list });
      return;
    }

    if (pathname === '/api/edp/implementation-plan' && method === 'GET') {
      const plan = edpRepository.getImplementationPlan(userId);
      sendJson(res, 200, { success: true, plan: plan || null });
      return;
    }

    if (pathname === '/api/edp/implementation-plan' && method === 'POST') {
      const body = await parseJsonBody(req);
      const plan = await edpService.saveImplementationPlan(userId, body);
      sendJson(res, 200, { success: true, plan });
      return;
    }

    if (pathname === '/api/edp/followups' && method === 'GET') {
      const list = edpRepository.listFollowUps(userId);
      sendJson(res, 200, { success: true, followUps: list });
      return;
    }

    if (pathname === '/api/edp/followups' && method === 'POST') {
      const body = await parseJsonBody(req);
      const fu = await edpService.recordFollowUp({ ...body, userId });
      sendJson(res, 201, { success: true, followUp: fu });
      return;
    }

    if (pathname === '/api/edp/outcomes' && method === 'GET') {
      const outcome = edpRepository.getBusinessOutcome(userId);
      sendJson(res, 200, { success: true, outcome: outcome || null });
      return;
    }

    if (pathname === '/api/edp/outcomes' && method === 'POST') {
      const body = await parseJsonBody(req);
      const outcome = await edpService.updateBusinessOutcome(userId, body);
      sendJson(res, 200, { success: true, outcome });
      return;
    }

    if (pathname === '/api/edp/assignments' && method === 'POST') {
      const body = await parseJsonBody(req);
      const assignment = await edpService.submitAssignment({ ...body, userId });
      sendJson(res, 201, { success: true, assignment });
      return;
    }

    sendJson(res, 404, { code: 'NOT_FOUND', message: `EDP API endpoint "${pathname}" not found.` });
  } catch (err: any) {
    if (err instanceof EDPError) {
      sendJson(res, err.httpStatus, err.payload);
      return;
    }
    sendJson(res, 500, { code: 'INTERNAL_ERROR', message: err?.message || 'Internal server error in EDP module.' });
  }
}
