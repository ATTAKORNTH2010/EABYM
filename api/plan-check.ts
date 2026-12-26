import { handleCallback } from '@vercel/queue';
import { db } from '../db/client.js';
import { clock, ClosedBar } from '../server/clock.js';
import { checkPlans } from '../server/plan-runner.js';

/**
 * The queue calls this when a bar has closed. It has no address, so nobody else can. A check that
 * fails comes again after half a minute. Without saying so, it takes the queue five.
 */
export const POST = handleCallback((message) => checkPlans(db, clock, ClosedBar.parse(message)), {
  retry: () => ({ afterSeconds: 30 }),
});
