/** When the bars close that running plans are checked on, and when a plan may open orders */
import type { RiskGuardConfig } from '../types/trading';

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

// The market is open from Sunday 21:00 to Friday 22:00 UTC. In winter it opens an hour later and in
// summer it closes an hour earlier: a check then finds no new bar, which does no harm.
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

/** The next close to check, over the weekend if need be */
export const nextClose = (timeframe: CheckedTimeframe, after: number): number =>
  closesBetween(timeframe, after, after + 3 * DAY)[0];

// ---------------------------------------------------------------- Sessions

/** On the clock over there */
const SESSIONS = {
  tokyo: { timeZone: 'Asia/Tokyo', opens: 9, closes: 18 },
  london: { timeZone: 'Europe/London', opens: 8, closes: 17 },
  newYork: { timeZone: 'America/New_York', opens: 8, closes: 17 },
};

/** The hours are those in Thailand */
export const SESSION_FILTERS: Record<
  RiskGuardConfig['sessionFilter'],
  { name: string; hours: string; sessions: (keyof typeof SESSIONS)[] }
> = {
  all: { name: 'ทุกช่วงเวลา', hours: 'ตลอดเวลาที่ตลาดเปิด', sessions: [] },
  london_ny: {
    name: 'ลอนดอน + นิวยอร์ก',
    hours: '15:00–05:00 น. (หน้าร้อนของยุโรปและอเมริกา 14:00–04:00 น.)',
    sessions: ['london', 'newYork'],
  },
  asian_london: {
    name: 'เอเชีย + ลอนดอน',
    hours: '07:00–00:00 น. (หน้าร้อนของยุโรป 07:00–23:00 น.)',
    sessions: ['tokyo', 'london'],
  },
};

const hourIn = (timeZone: string, moment: number) =>
  Number(
    new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(moment)
  );

/** Whether a plan may open an order at a moment. Orders that are open already stay open. */
export function isInSession(filter: RiskGuardConfig['sessionFilter'], moment: number): boolean {
  const { sessions } = SESSION_FILTERS[filter];
  return (
    sessions.length === 0 ||
    sessions.some((session) => {
      const { timeZone, opens, closes } = SESSIONS[session];
      const hour = hourIn(timeZone, moment);
      return hour >= opens && hour < closes;
    })
  );
}
