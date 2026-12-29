import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleEdpApiRequest } from '../../server/edp/dist/routes/edpHttpHandlers.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handleEdpApiRequest(req, res);
}
