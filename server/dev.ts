/** Lets `npm run dev` answer /api with the code that runs on Vercel. webpack.config.cjs loads it. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { GET as health } from '../api/health.js';
import api from '../api/index.js';

export async function answer(
  req: IncomingMessage & { originalUrl: string },
  res: ServerResponse
): Promise<void> {
  const url = new URL(req.originalUrl, `http://${req.headers.host}`);
  const request = new Request(url, {
    method: req.method,
    headers: req.headers as Record<string, string>,
    body: req.method === 'GET' || req.method === 'HEAD' ? null : Readable.toWeb(req),
    duplex: 'half',
  });
  const response = url.pathname === '/api/health' ? await health() : await api.fetch(request);
  res.statusCode = response.status;
  res.setHeaders(response.headers);
  res.end(await response.text());
}
