/** Needs no database: npm run strategy:test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type CheckedTimeframe,
  closesBetween,
  hoursOf,
  progressOf,
  SESSION_FILTERS,
} from '../../src/data/marketHours.js';
import type { SessionFilter } from '../../src/types/trading.js';

const HOUR = 3_600_000;
const at = (day: number, hour: number, minute = 0) => Date.UTC(2026, 0, day, hour, minute);
const FRIDAY = 9; // of January 2026
const SUNDAY = 11;
const MONDAY = 12;
/** Over the weekend if need be */
const nextClose = (timeframe: CheckedTimeframe, after: number) =>
  closesBetween(timeframe, after, after + 72 * HOUR)[0];

test('bars close on the clock of UTC, and one that closes now has passed', () => {
  assert.deepEqual(closesBetween('H1', at(MONDAY, 10), at(MONDAY, 12)), [at(MONDAY, 11), at(MONDAY, 12)]);
  assert.deepEqual(closesBetween('H4', at(MONDAY, 1), at(MONDAY, 9)), [at(MONDAY, 4), at(MONDAY, 8)]);
  assert.equal(nextClose('M15', at(MONDAY, 10, 7)), at(MONDAY, 10, 15));
  assert.equal(nextClose('M15', at(MONDAY, 10, 15)), at(MONDAY, 10, 30));
  assert.deepEqual(closesBetween('H4', at(MONDAY, 1), at(MONDAY, 3)), []);
});

test('nothing closes on the weekend', () => {
  const [last, first]: Record<CheckedTimeframe, number>[] = [
    { M15: at(FRIDAY, 22), H1: at(FRIDAY, 22), H4: at(FRIDAY, 24) },
    { M15: at(SUNDAY, 21, 15), H1: at(SUNDAY, 22), H4: at(SUNDAY, 24) },
  ];
  for (const timeframe of ['M15', 'H1', 'H4'] as const) {
    assert.equal(nextClose(timeframe, last[timeframe] - 1), last[timeframe]);
    assert.equal(nextClose(timeframe, last[timeframe]), first[timeframe]);
    assert.equal(closesBetween(timeframe, last[timeframe], first[timeframe]).length, 1);
  }
});

// ---------------------------------------------------------------- Markets

const FILTERS = Object.keys(SESSION_FILTERS) as SessionFilter[];
const isOpen = (filter: SessionFilter, moment: number) => hoursOf(filter, moment).opens <= moment;
/** The hours of UTC in which a market is open in the middle of a week */
const openOn = (filter: SessionFilter, year: number, month: number, day: number) =>
  Array.from({ length: 24 }, (_, hour) => hour).filter((hour) =>
    isOpen(filter, Date.UTC(year, month, day, hour, 30))
  );
const from = (start: number, end: number) =>
  Array.from({ length: end - start }, (_, i) => start + i);

test('markets keep their own hours in winter, in summer and in the weeks between', () => {
  const days: [string, [number, number, number], Record<SessionFilter, number[]>][] = [
    ['winter', [2026, 0, 14], {
      asian: from(0, 9), london: from(8, 17), new_york: from(13, 22),
      asian_london: from(0, 17), london_ny: from(8, 22), all: from(0, 24),
    }],
    ['summer', [2026, 6, 15], {
      asian: from(0, 9), london: from(7, 16), new_york: from(12, 21),
      asian_london: from(0, 16), london_ny: from(7, 21), all: from(0, 24),
    }],
    ['only America has changed its clocks', [2026, 2, 18], {
      asian: from(0, 9), london: from(8, 17), new_york: from(12, 21),
      asian_london: from(0, 17), london_ny: from(8, 21), all: from(0, 24),
    }],
  ];
  for (const [season, day, expected] of days) {
    for (const filter of FILTERS) {
      assert.deepEqual(openOn(filter, ...day), expected[filter], `${filter} in ${season}`);
    }
  }
});

test('a market is open from its first moment, and closed from its last', () => {
  const today = { opens: at(MONDAY, 8), closes: at(MONDAY, 17) };
  const tomorrow = { opens: at(MONDAY + 1, 8), closes: at(MONDAY + 1, 17) };
  for (const [moment, hours] of [
    [today.opens - 1, today], // closed: when it opens
    [today.opens, today],
    [today.closes - 1, today],
    [today.closes, tomorrow],
  ] as const) {
    assert.deepEqual(hoursOf('london', moment), hours);
  }
});

test('nothing is open on the weekend', () => {
  // Winter: from Friday to Sunday at 22:00 UTC. Every market opens again at its own hour.
  const opens: Record<SessionFilter, number> = {
    asian: at(MONDAY, 0), asian_london: at(MONDAY, 0), london: at(MONDAY, 8),
    london_ny: at(MONDAY, 8), new_york: at(MONDAY, 13), all: at(SUNDAY, 22),
  };
  for (const filter of FILTERS) {
    for (let moment = at(FRIDAY, 22); moment < at(SUNDAY, 22); moment += HOUR) {
      assert.equal(hoursOf(filter, moment).opens, opens[filter], filter);
    }
  }
  for (const filter of ['all', 'new_york', 'london_ny'] as const) {
    assert.equal(hoursOf(filter, at(FRIDAY, 21)).closes, at(FRIDAY, 22), filter);
  }
  // Summer: an hour earlier, on both days
  const friday = Date.UTC(2026, 6, 17, 21);
  assert.equal(hoursOf('all', friday - 1).closes, friday);
  assert.equal(hoursOf('all', friday).opens, friday + 48 * HOUR);
});

test('markets that go together leave no gap, so a plan stops once a day', () => {
  const [start, end] = [Date.UTC(2026, 0, 1), Date.UTC(2027, 0, 1)];
  for (const filter of FILTERS) {
    let times = 0;
    for (let { closes } = hoursOf(filter, start); closes < end; ) {
      times += 1;
      ({ closes } = hoursOf(filter, closes));
    }
    // 2026 has 52 weeks and a day: a Thursday at each end
    assert.ok(filter === 'all' ? times === 52 : times === 260 || times === 261, `${filter} ${times}`);
  }
});

// ---------------------------------------------------------------- A plan on its way

test('a plan knows its next bar, and whether the last one was missed', () => {
  const run = {
    startedAt: new Date(at(MONDAY, 9, 20)).toISOString(),
    endsAt: new Date(at(MONDAY, 17)).toISOString(),
    plan: { name: '', version: '', symbols: [], timeframe: 'H1' },
    hasNewerValues: false,
    checkedAt: null,
    checkNote: null,
  };
  const on = (now: number, checkedAt?: number) =>
    progressOf({ ...run, checkedAt: checkedAt ? new Date(checkedAt).toISOString() : null }, now);
  const next = (hour: number) => ({ hasEnded: false, nextCheckAt: at(MONDAY, hour), isLate: false });

  assert.deepEqual(on(at(MONDAY, 9, 20)), next(10));
  assert.deepEqual(on(at(MONDAY, 10, 1)), next(11)); // the check has two minutes
  assert.deepEqual(on(at(MONDAY, 10, 3)), { ...next(11), isLate: true });
  assert.deepEqual(on(at(MONDAY, 10, 3), at(MONDAY, 10) + 7_000), next(11));
  assert.deepEqual(on(at(MONDAY, 15, 30), at(MONDAY, 15) + 7_000), next(16));

  // The bar of 17:00 closes together with the market: nobody checks it, and nobody misses it
  const last = at(MONDAY, 16) + 7_000;
  const done = { hasEnded: false, nextCheckAt: undefined, isLate: false };
  assert.deepEqual(on(at(MONDAY, 16, 30), last), done);
  assert.deepEqual(on(at(MONDAY, 17), last), { ...done, hasEnded: true });
  assert.deepEqual(on(at(MONDAY + 1, 9), last), { ...done, hasEnded: true });
});
