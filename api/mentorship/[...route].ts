import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleMentorshipApiRequest } from '../../server/mentorship/dist/routes/mentorshipHttpHandlers.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handleMentorshipApiRequest(req, res);
}
