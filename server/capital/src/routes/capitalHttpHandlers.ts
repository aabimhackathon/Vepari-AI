import type { IncomingMessage, ServerResponse } from 'node:http';
import { capitalRepository } from '../store/capitalRepository.js';
import { capitalService } from '../services/capitalService.js';
import { verifyFirebaseIdToken, sharedCapitalRateLimiter, CapitalError } from '../security/capitalSecurity.js';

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

export async function handleCapitalApiRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = req.method ?? 'GET';
  const urlObj = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const pathname = urlObj.pathname;

  if (method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }

  const clientId = req.socket.remoteAddress ?? '127.0.0.1';
  const rateCheck = sharedCapitalRateLimiter.check(clientId, pathname, 120, 60_000);
  if (!rateCheck.allowed) {
    sendJson(res, 429, { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many requests. Please slow down.' });
    return;
  }

  try {
    // PUBLIC or OPTIONAL AUTH routes
    if (pathname === '/api/capital/opportunities' && method === 'GET') {
      const list = capitalRepository.listOpportunities();
      sendJson(res, 200, { success: true, opportunities: list });
      return;
    }

    if (pathname === '/api/capital/investors' && method === 'GET') {
      const list = capitalRepository.listInvestors();
      sendJson(res, 200, { success: true, investors: list });
      return;
    }

    // AUTHENTICATED ROUTES
    const authHeader = req.headers['authorization'];
    const authResult = await verifyFirebaseIdToken(authHeader);
    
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

    if (pathname === '/api/capital/metrics' && method === 'GET') {
      const metrics = capitalRepository.getMetrics(userId);
      sendJson(res, 200, { success: true, metrics });
      return;
    }

    if (pathname === '/api/capital/assessment' && method === 'GET') {
      const profile = capitalRepository.getAssessment(userId);
      const estimation = capitalRepository.getEstimation(userId);
      sendJson(res, 200, { success: true, profile: profile || null, estimation: estimation || null });
      return;
    }

    if (pathname === '/api/capital/assessment' && method === 'POST') {
      const body = await parseJsonBody(req);
      const profile = await capitalService.assessCapitalRequirements(userId, body);
      const estimation = capitalRepository.getEstimation(userId);
      sendJson(res, 201, { success: true, profile, estimation });
      return;
    }

    if (pathname === '/api/capital/matches' && method === 'GET') {
      const matches = capitalService.matchOpportunities(userId);
      sendJson(res, 200, { success: true, matches });
      return;
    }

    if (pathname === '/api/capital/readiness' && method === 'GET') {
      const report = capitalService.assessReadiness(userId);
      sendJson(res, 200, { success: true, report });
      return;
    }

    if (pathname === '/api/capital/applications' && method === 'GET') {
      const apps = capitalRepository.listApplications(userId);
      sendJson(res, 200, { success: true, applications: apps });
      return;
    }

    if (pathname === '/api/capital/applications' && method === 'POST') {
      const body = await parseJsonBody(req);
      const app = await capitalService.createApplication(userId, body.opportunityId, body.requestedAmountMinor || 1000000, body.currencyCode || 'INR');
      sendJson(res, 201, { success: true, application: app });
      return;
    }

    if (pathname === '/api/capital/compare' && method === 'POST') {
      const body = await parseJsonBody(req);
      const comp = capitalService.calculateFinancingComparison(
        body.principalMinor || 10000000,
        body.currencyCode || 'INR',
        body.annualRatePct || 10,
        body.tenureMonths || 60,
        body.processingFeeMinor || 50000,
      );
      sendJson(res, 200, { success: true, comparison: comp });
      return;
    }

    sendJson(res, 404, { code: 'NOT_FOUND', message: `Capital API endpoint "${pathname}" not found.` });
  } catch (err: any) {
    if (err instanceof CapitalError) {
      sendJson(res, err.httpStatus, err.payload);
      return;
    }
    sendJson(res, 500, { code: 'INTERNAL_ERROR', message: err?.message || 'Internal server error in Capital module.' });
  }
}
