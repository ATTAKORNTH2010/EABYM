/**
 * When the running plans are checked. The schedules in vercel.json come round half an hour before a
 * bar closes, or up to a quarter of an hour later than that. They leave a message, which the queue
 * hands to api/plan-check.ts seconds after the close.
 */
import { send } from '@vercel/queue';
import { Schedules } from '@vercel/schedules';
import { z } from 'zod';
import {
  CHECKED_TIMEFRAMES,
  type CheckedTimeframe,
  closesBetween,
} from '../src/data/marketHours.js';

/** What the message says: the bars of a timeframe that close at a moment */
export const ClosedBar = z.object({ timeframe: z.enum(CHECKED_TIMEFRAMES), closedAt: z.int() });
export type ClosedBar = z.infer<typeof ClosedBar>;

export interface Clock {
  /** Has the bars of a timeframe checked, from the next one that closes */
  start(timeframe: CheckedTimeframe): Promise<void>;
  /** Until a plan starts on it again */
  stop(timeframe: CheckedTimeframe): Promise<void>;
}

const MINUTE = 60_000;
/** From the time of a schedule to the close that it is for */
const AHEAD = 30 * MINUTE;
/** Exness needs a moment to complete a bar */
const SETTLES = 5_000;

const scheduleOf = (timeframe: CheckedTimeframe) => `bars-${timeframe.toLowerCase()}`;

/** A close gets one message, however often this is asked for */
async function announce(timeframe: CheckedTimeframe, after: number, until: number): Promise<void> {
  for (const closedAt of closesBetween(timeframe, after, until)) {
    const message: ClosedBar = { timeframe, closedAt };
    await send('closed-bars', message, {
      idempotencyKey: `${timeframe}-${closedAt}`,
      delaySeconds: Math.max(0, Math.ceil((closedAt + SETTLES - Date.now()) / 1000)),
    });
  }
}

/** Each time a schedule comes round */
export async function onSchedule(name: string, scheduledAt: number): Promise<void> {
  const timeframe = CHECKED_TIMEFRAMES.find((each) => scheduleOf(each) === name);
  if (!timeframe) throw new Error(`No timeframe has the schedule ${name}`);
  await announce(timeframe, scheduledAt + AHEAD - 1, scheduledAt + AHEAD);
}

const onVercel: Clock = {
  async start(timeframe) {
    await Schedules.enable({ name: scheduleOf(timeframe) });
    // The schedule comes too late for the closes until then
    await announce(timeframe, Date.now(), Date.now() + AHEAD + 5 * MINUTE);
  },
  async stop(timeframe) {
    await Schedules.disable({ name: scheduleOf(timeframe) });
  },
};

/** Nothing is checked on Preview and localhost, whose database shares the free hours with Production */
const standingStill: Clock = { start: async () => {}, stop: async () => {} };

export const clock = process.env.VERCEL_ENV === 'production' ? onVercel : standingStill;
