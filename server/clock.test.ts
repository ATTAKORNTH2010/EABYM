/** What the clock asks of Vercel, which a stand-in answers. Needs no database. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, mock, test } from 'node:test';
import { CHECKED_TIMEFRAMES, closesBetween } from '../src/data/marketHours.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MONDAY = Date.UTC(2026, 0, 12);

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
Object.assign(process.env, {
  VERCEL_ENV: 'production',
  VERCEL_REGION: 'sin1',
  VERCEL_DEPLOYMENT_ID: 'dpl_test',
  VERCEL_OIDC_TOKEN: `${part({ alg: 'none' })}.${part({ exp: 4e9 })}.`,
});
/** The address of every request, and of a message also its key, its delay and what it says */
let asked: unknown[][] = [];
mock.method(globalThis, 'fetch', async (url: URL | string, init: RequestInit) => {
  const { pathname } = new URL(url);
  const headers = new Headers(init.headers);
  const key = headers.get('vqs-idempotency-key');
  const delay = Number(headers.get('vqs-delay-seconds'));
  const said = key && JSON.parse(await new Response(init.body).text());
  asked.push([`${init.method} ${pathname}`, ...(key ? [key, delay, said] : [])]);
  return Response.json({ messageId: 'msg_test' });
});
// Only now: Vercel's packages keep the fetch that they find when they load
const { clock, onSchedule } = await import('./clock.js');
afterEach(() => {
  asked = [];
  mock.timers.reset();
});

test('starting checks the closes of the next hour, without waiting for the schedule', async () => {
  mock.timers.enable({ apis: ['Date'], now: MONDAY + 10 * 60 * MINUTE + 7 * MINUTE });
  await clock.start('M15');
  const [enabled, ...messages] = asked;
  assert.match(String(enabled[0]), /^POST .*bars-m15.*\/enable/);
  const closes = [15, 30, 45, 60].map((minute) => MONDAY + (600 + minute) * MINUTE);
  assert.deepEqual(
    messages.map(([, ...message]) => message),
    closes.map((closedAt, i) => [`M15-${closedAt}`, (8 + 15 * i) * 60 + 5, { timeframe: 'M15', closedAt }])
  );
  assert.ok(messages.every(([address]) => String(address).includes('closed-bars')));

  asked = [];
  await clock.stop('M15');
  assert.equal(asked.length, 1);
  assert.match(String(asked[0][0]), /^POST .*bars-m15.*\/disable/);
});

test('every close is announced well before it, even when all schedules are late', async () => {
  const { schedules, functions } = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.deepEqual(Object.keys(schedules), CHECKED_TIMEFRAMES.map((timeframe) => `bars-${timeframe.toLowerCase()}`));
  assert.equal(functions['api/plan-check.ts'].experimentalTriggers[0].topic, 'closed-bars');

  /** One field of a cron expression: *, a number, a range, or steps through one of them */
  const matches = (field: string, value: number) => {
    const [range, step = '1'] = field.split('/');
    const [from, to = from] = range === '*' ? [0, 59] : range.split('-').map(Number);
    return value >= from && value <= to && (value - from) % Number(step) === 0;
  };
  for (const timeframe of CHECKED_TIMEFRAMES) {
    const name = `bars-${timeframe.toLowerCase()}`;
    const [minute, hour, ...days] = schedules[name].schedule.split(' ');
    assert.deepEqual(days, ['*', '*', '*']);
    asked = [];
    for (let time = MONDAY; time < MONDAY + 7 * DAY; time += MINUTE) {
      const now = new Date(time);
      if (!matches(minute, now.getUTCMinutes()) || !matches(hour, now.getUTCHours())) continue;
      mock.timers.enable({ apis: ['Date'], now: time + 15 * MINUTE }); // as late as it gets
      await onSchedule(name, time);
      mock.timers.reset();
    }
    for (const closedAt of closesBetween(timeframe, MONDAY + 30 * MINUTE - 1, MONDAY + 7 * DAY)) {
      const delays = asked.filter(([, key]) => key === `${timeframe}-${closedAt}`).map(([, , delay]) => delay);
      assert.ok(Math.max(...(delays as number[])) >= 15 * 60 + 5, new Date(closedAt).toISOString());
    }
  }
});

test('a run that comes after the close is made up for at once', async () => {
  const close = MONDAY + 60 * MINUTE;
  mock.timers.enable({ apis: ['Date'], now: close + 20 * MINUTE });
  await onSchedule('bars-h1', close - 30 * MINUTE);
  assert.deepEqual(asked.map(([, key, delay]) => [key, delay]), [[`H1-${close}`, 0]]);
  await assert.rejects(onSchedule('bars-m5', close), /No timeframe/);
});
