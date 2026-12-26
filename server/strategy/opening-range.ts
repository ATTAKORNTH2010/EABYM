/**
 * Opening Range Breakout, from day-trader-skill: the first bar that closes outside the range of a
 * session's first minutes. London counts until New York opens, New York until its stocks close.
 */
import { type Bar, barsIn, nth } from './chart.js';

/** Reads the day and the minute of the day on a clock there, summer time included */
function clockIn(timeZone: string) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    dateStyle: 'short',
    timeStyle: 'short',
  });
  return ({ time }: Bar) => {
    const [day, clock] = format.format(time).split(', ');
    const [hours, minutes] = clock.split(':').map(Number);
    return { day, minute: hours * 60 + minutes };
  };
}

const LONDON = { name: 'ลอนดอน', clock: clockIn('Europe/London'), opens: 8 * 60 };
const NEW_YORK = { name: 'นิวยอร์ก', clock: clockIn('America/New_York'), opens: 9 * 60 + 30 };
const NEW_YORK_CLOSES = 16 * 60;

/** Nothing unless the last bar closes above the range, as the first one to leave it */
export function openingRangeBreak(
  allBars: Bar[],
  timeframe: string,
  rangeMinutes: number,
  oncePerSession: boolean
): { session: string; high: number; low: number } | null {
  const bars = allBars.slice(-barsIn(24 * 60, timeframe));
  const last = nth(bars, 1);
  const { minute } = NEW_YORK.clock(last);
  if (minute >= NEW_YORK_CLOSES) return null;
  const { name, clock, opens } = minute >= NEW_YORK.opens ? NEW_YORK : LONDON;

  const { day } = clock(last);
  const today = bars.filter((bar) => clock(bar).day === day && clock(bar).minute >= opens);
  const count = barsIn(rangeMinutes, timeframe);
  const range = today.slice(0, count);
  const after = today.slice(count);
  // With a bar missing, as after a holiday, this takes in a later one: no range to go by then
  if (after.length === 0 || clock(nth(range, 1)).minute >= opens + rangeMinutes) return null;

  const high = Math.max(...range.map((bar) => bar.high));
  const low = Math.min(...range.map((bar) => bar.low));
  const earlier = after.slice(0, -1);
  const watched = oncePerSession ? earlier : earlier.slice(-1);
  const isFirst = watched.every(({ close }) => close <= high && close >= low);
  return isFirst && last.close > high ? { session: name, high, low } : null;
}
