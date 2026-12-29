import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleNetworkApiRequest } from '../../server/network/dist/routes/networkHttpHandlers.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handleNetworkApiRequest(req, res);
}
