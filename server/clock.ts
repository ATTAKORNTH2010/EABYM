/**
 * When the running plans are checked. The schedules in vercel.json come round half an hour before a
 * bar closes, or up to a quarter of an hour later than that. They leave a message for every close of
 * the next hour, which the queue hands to api/plan-check.ts seconds after it.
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
  now(): number;
  /** Has the bars of a timeframe checked, from the next one that closes */
  start(timeframe: CheckedTimeframe): Promise<void>;
  /** Until a plan starts on it again */
  stop(timeframe: CheckedTimeframe): Promise<void>;
}

const AN_HOUR = 60 * 60_000;
/** Exness needs a moment to complete a bar */
const SETTLES = 5_000;

const scheduleOf = (timeframe: CheckedTimeframe) => `bars-${timeframe.toLowerCase()}`;

/** A close gets one message, however often this is asked for */
async function announceHourAfter(moment: number, timeframe: CheckedTimeframe): Promise<void> {
  for (const closedAt of closesBetween(timeframe, moment, moment + AN_HOUR)) {
    const message: ClosedBar = { timeframe, closedAt };
    await send('closed-bars', message, {
      idempotencyKey: `${timeframe}-${closedAt}`,
      delaySeconds: Math.max(0, Math.ceil((closedAt + SETTLES - Date.now()) / 1000)),
    });
  }
}

/** Each time a schedule comes round. What it is too late for is checked at once. */
export async function onSchedule(name: string, scheduledAt: number): Promise<void> {
  const timeframe = CHECKED_TIMEFRAMES.find((each) => scheduleOf(each) === name);
  if (!timeframe) throw new Error(`No timeframe has the schedule ${name}`);
  await announceHourAfter(scheduledAt, timeframe);
}

const onVercel: Clock = {
  now: Date.now,
  async start(timeframe) {
    await Schedules.enable({ name: scheduleOf(timeframe) });
    await announceHourAfter(Date.now(), timeframe); // Its first round comes too late for some
  },
  async stop(timeframe) {
    await Schedules.disable({ name: scheduleOf(timeframe) });
  },
};

/** Nothing is checked on Preview and localhost, whose database shares the free hours with Production */
const standingStill: Clock = { now: Date.now, start: async () => {}, stop: async () => {} };

export const clock = process.env.VERCEL_ENV === 'production' ? onVercel : standingStill;
