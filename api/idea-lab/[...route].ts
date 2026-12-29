import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleIdeaLabRequest } from '../../server/idea-lab/dist/routes/ideaLabHttpHandlers.js';

const MAX_BODY_BYTES = 64 * 1024;

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request payload exceeds maximum 64KB limit.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

/**
 * Vercel Serverless Function entrypoint for /api/idea-lab/*.
 * Public /catalog route exposes non-tenant structural options only.
 * All idea discovery, validation, research, financials, comparison, and report routes
 * require a verified Firebase ID token and enforce strict owner/tenant isolation.
 */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const host = req.headers.host ?? 'localhost';
  const url = new URL(req.url ?? '/api/idea-lab/catalog', `https://${host}`);
  const forwarded = req.headers['x-forwarded-for'];
  const clientIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : undefined) ||
    req.socket.remoteAddress ||
    'unknown';

  const headerMap: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    headerMap[k.toLowerCase()] = Array.isArray(v) ? v[0] : v;
  }

  let body: unknown = undefined;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    res.statusCode = 413;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        ok: false,
        data: null,
        error: {
          code: 'INVALID_PARAMETER',
          message: err instanceof Error ? err.message : 'Request body too large.',
        },
      }),
    );
    return;
  }

  const result = await handleIdeaLabRequest({
    method: req.method ?? 'GET',
    pathname: url.pathname,
    searchParams: url.searchParams,
    headers: headerMap,
    body,
    clientIp,
  });

  res.statusCode = result.status;
  for (const [k, v] of Object.entries(result.headers)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(result.body));
}
