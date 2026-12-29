import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleCapitalApiRequest } from '../../server/capital/dist/routes/capitalHttpHandlers.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handleCapitalApiRequest(req, res);
}
