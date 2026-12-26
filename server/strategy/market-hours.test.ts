/** Needs no database: npm run strategy:test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type CheckedTimeframe,
  closesBetween,
  isInSession,
  nextClose,
  SESSION_FILTERS,
} from '../../src/data/marketHours.js';

const HOUR = 3_600_000;
const at = (day: number, hour: number, minute = 0) => Date.UTC(2026, 0, day, hour, minute);
const FRIDAY = 9; // of January 2026
const SUNDAY = 11;
const MONDAY = 12;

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

test('the hours on screen are those of the sessions, in winter and in summer', () => {
  for (const [filter, { hours }] of Object.entries(SESSION_FILTERS)) {
    for (const [month, words] of [[0, /^(\d\d):00–(\d\d):00/], [6, /หน้าร้อน\D+(\d\d):00–(\d\d):00/]] as const) {
      // Every hour of a day in Thailand, which is 7 hours ahead
      const open = Array.from({ length: 24 }, (_, hour) =>
        isInSession(filter as keyof typeof SESSION_FILTERS, Date.UTC(2026, month, 14, 0) + (hour - 7) * HOUR)
      );
      if (filter === 'all') {
        assert.ok(open.every(Boolean));
        continue;
      }
      const [start, end] = words.exec(hours)!.slice(1).map(Number);
      const shown = open.map((_, hour) => (start < end || end === 0 ? hour >= start && hour < (end || 24) : hour >= start || hour < end));
      assert.deepEqual(open, shown, `${filter}: ${hours}`);
    }
  }
});

test('a session is open from its first minute and closed from its last', () => {
  const london = at(MONDAY, 8);
  assert.deepEqual([london - 1, london].map((moment) => isInSession('london_ny', moment)), [false, true]);
  const newYork = at(MONDAY, 22);
  assert.deepEqual([newYork - 1, newYork].map((moment) => isInSession('london_ny', moment)), [true, false]);
});
