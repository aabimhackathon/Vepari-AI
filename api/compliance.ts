import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleComplianceApiRequest } from '../server/compliance/dist/routes/complianceHttpHandlers.js';

/**
 * Canonical Vercel Serverless Function entrypoint for /api/compliance and /api/compliance/*.
 *
 * Non-Next.js Vercel deployments (`framework: "vite"`) do not reliably resolve Next.js-style
 * `[...route].ts` catch-all filenames under `/api` for all subpaths. Instead, `vercel.json`
 * rewrites `/api/compliance/(.*)` to `/api/compliance?complianceRoute=$1` ahead of the SPA
 * fallback, and `handleComplianceApiRequest` resolves the sub-route from the pathname,
 * rewritten `complianceRoute` query parameter, or Vercel routing headers.
 */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handleComplianceApiRequest(req, res);
}
