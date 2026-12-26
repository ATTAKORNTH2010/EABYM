/** When the bars close that running plans are checked on, and when the markets are open */
import type { PlanRun } from '../types/api';
import type { SessionFilter } from '../types/trading';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How long a bar takes, in minutes. A month (MN) has no fixed length. */
export const BAR_MINUTES: Record<string, number> = {
  M5: 5,
  M15: 15,
  H1: 60,
  H4: 240,
  D1: 1440,
  W1: 10080,
};

/** The timeframes a plan can run on. M5 would keep the free database awake all day. */
export const CHECKED_TIMEFRAMES = ['M15', 'H1', 'H4'] as const;
export type CheckedTimeframe = (typeof CHECKED_TIMEFRAMES)[number];

/** Why the plans on a timeframe cannot be started. Nothing if they can. */
export const timeframeProblem = (timeframe: string): string | null =>
  CHECKED_TIMEFRAMES.some((checked) => checked === timeframe)
    ? null
    : `ยังตรวจแท่ง ${timeframe} ไม่ได้ ใช้ได้กับ ${CHECKED_TIMEFRAMES.join(', ')}`;

// From Sunday 21:00 to Friday 22:00 UTC, which is enough in summer and in winter. A plan stops with
// its market, so a close that comes too late finds nobody.
const SUNDAY = Date.UTC(1970, 0, 4);
const WEEK_OPENS = 21 * HOUR;
const WEEK_CLOSES = 5 * DAY + 22 * HOUR;

/** The closes to check after one moment, up to and including another. None on the weekend. */
export function closesBetween(timeframe: CheckedTimeframe, after: number, until: number): number[] {
  const length = BAR_MINUTES[timeframe] * MINUTE;
  const closes: number[] = [];
  for (let close = (Math.floor(after / length) + 1) * length; close <= until; close += length) {
    const opened = (close - length - SUNDAY) % (7 * DAY); // since the week began
    if (opened + length > WEEK_OPENS && opened < WEEK_CLOSES) closes.push(close);
  }
  return closes;
}

/** What is left to check of a plan that stops at a moment. The bar that closes just then is not. */
export const closesBefore = (timeframe: CheckedTimeframe, after: number, end: number): number[] =>
  closesBetween(timeframe, after, end - 1);

/** The queue may take its time to bring a message, and the check to finish */
const LATE_AFTER = 2 * MINUTE;

/** How far a plan is that was started */
export function progressOf({ startedAt, endsAt, checkedAt, plan }: PlanRun, now: number) {
  const timeframe = plan.timeframe as CheckedTimeframe; // or it could not have started
  const end = Date.parse(endsAt);
  const checkedUntil = Date.parse(checkedAt ?? startedAt);
  return {
    hasEnded: now >= end,
    /** Nothing if the market closes before the next bar does */
    nextCheckAt: closesBefore(timeframe, now, end).at(0),
    /** A bar closed that should have been checked by now */
    isLate: closesBefore(timeframe, checkedUntil, Math.min(now - LATE_AFTER, end)).length > 0,
  };
}

// ---------------------------------------------------------------- Markets

const clockIn = (timeZone: string) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
  });

/** On the clock over there, which also takes care of summer time */
const MARKETS = {
  tokyo: { clock: clockIn('Asia/Tokyo'), opens: 9, closes: 18 },
  london: { clock: clockIn('Europe/London'), opens: 8, closes: 17 },
  newYork: { clock: clockIn('America/New_York'), opens: 8, closes: 17 },
};

function timeOn(clock: Intl.DateTimeFormat, moment: number): { day: string; hour: number } {
  const parts = clock.formatToParts(moment);
  const valueOf = (type: string) => parts.find((part) => part.type === type)!.value;
  return { day: valueOf('weekday'), hour: Number(valueOf('hour')) };
}

/** In the order they are shown in. Those that go together follow on each other without a gap. */
export const SESSION_FILTERS: Record<
  SessionFilter,
  { name: string; markets: (keyof typeof MARKETS)[] }
> = {
  asian: { name: 'ตลาดเอเชีย', markets: ['tokyo'] },
  london: { name: 'ตลาดลอนดอน', markets: ['london'] },
  new_york: { name: 'ตลาดนิวยอร์ก', markets: ['newYork'] },
  asian_london: { name: 'ตลาดเอเชีย + ลอนดอน', markets: ['tokyo', 'london'] },
  london_ny: { name: 'ตลาดลอนดอน + นิวยอร์ก', markets: ['london', 'newYork'] },
  /** Whenever there is a price, until the weekend */
  all: { name: 'ทุกตลาด', markets: [] },
};

function isOpen(filter: SessionFilter, moment: number): boolean {
  // The week goes from Sunday to Friday at 17:00 in New York
  const { day, hour } = timeOn(MARKETS.newYork.clock, moment);
  if (day === 'Sat' || (day === 'Sun' && hour < 17) || (day === 'Fri' && hour >= 17)) return false;

  const { markets } = SESSION_FILTERS[filter];
  return (
    markets.length === 0 ||
    markets.some((market) => {
      const { clock, opens, closes } = MARKETS[market];
      const local = timeOn(clock, moment).hour;
      return local >= opens && local < closes;
    })
  );
}

/** The hours it is open around a moment, or the next ones if it is closed. Always full hours. */
export function hoursOf(filter: SessionFilter, moment: number): { opens: number; closes: number } {
  let opens = Math.floor(moment / HOUR) * HOUR;
  if (isOpen(filter, opens)) {
    while (isOpen(filter, opens - HOUR)) opens -= HOUR;
  } else {
    while (!isOpen(filter, opens)) opens += HOUR;
  }
  let closes = opens;
  while (isOpen(filter, closes)) closes += HOUR;
  return { opens, closes };
}

/**
 * Why a plan cannot start at a moment. Nothing if it can. The one who asks brings formatMoment(),
 * as Node cannot load this file on the server if it imports another one.
 */
export function marketProblem(
  filter: SessionFilter,
  timeframe: CheckedTimeframe,
  now: number,
  formatMoment: (at: number) => string
): string | null {
  const { opens, closes } = hoursOf(filter, now);
  const { name } = SESSION_FILTERS[filter];
  if (now < opens) return `${name}ปิดอยู่ เริ่มได้ตั้งแต่ ${formatMoment(opens)} น.`;
  return closesBefore(timeframe, now, closes).length > 0
    ? null
    : `ไม่เหลือแท่ง ${timeframe} ที่จะปิดก่อน${name}ปิด เลือกตลาดอื่นหรือรอเปิดครั้งหน้า`;
}
