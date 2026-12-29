import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleIntelligenceRequest } from '../../server/intelligence/dist/routes/httpHandlers.js';

/**
 * Vercel Serverless Function entrypoint for /api/intelligence/*.
 * Keeps all provider credentials, allowlists, rate limiting, and validation strictly server-side.
 */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const host = req.headers.host ?? 'localhost';
  const url = new URL(req.url ?? '/api/intelligence/overview', `https://${host}`);
  const forwarded = req.headers['x-forwarded-for'];
  const clientIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : undefined) ||
    req.socket.remoteAddress ||
    'unknown';

  const headerMap: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    headerMap[k.toLowerCase()] = Array.isArray(v) ? v[0] : v;
  }

  const result = await handleIntelligenceRequest({
    method: req.method ?? 'GET',
    pathname: url.pathname,
    searchParams: url.searchParams,
    headers: headerMap,
    clientIp,
  });

  res.statusCode = result.status;
  for (const [k, v] of Object.entries(result.headers)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(result.body));
}
