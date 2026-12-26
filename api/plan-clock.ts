import { handleSchedule } from '@vercel/schedules';
import { onSchedule } from '../server/clock.js';

/** The schedules in vercel.json call this. It has no address, so nobody else can. */
export const POST = handleSchedule(({ name, scheduledAt }) =>
  onSchedule(name, scheduledAt.getTime())
);
