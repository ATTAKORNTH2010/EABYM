/** Turns the days and moments in src/types/api.ts into Thai text */

/** Thai month names with the years of the Gregorian calendar */
const LOCALE = 'th-TH-u-ca-gregory';
const DAY = { day: '2-digit', month: 'short', year: 'numeric' } as const;

const day = new Intl.DateTimeFormat(LOCALE, { ...DAY, timeZone: 'UTC' });
const MOMENT = {
  ...DAY,
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Bangkok',
} as const;
const moment = new Intl.DateTimeFormat(LOCALE, MOMENT);
const second = new Intl.DateTimeFormat(LOCALE, { ...MOMENT, second: '2-digit' });
const { hour, minute, timeZone } = MOMENT;
const time = new Intl.DateTimeFormat(LOCALE, { hour, minute, timeZone });
const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', timeZone });

/** '2027-01-04' to '04 ม.ค. 2027' */
export const formatDay = (isoDay: string): string => day.format(new Date(isoDay));

/** '2027-01-04T20:05:00Z' to '05 ม.ค. 2027 03:05', the time in Thailand */
export const formatMoment = (at: string | number): string => moment.format(new Date(at));

/** '2027-01-04T20:05:09Z' to '05 ม.ค. 2027 03:05:09' */
export const formatSecond = (iso: string): string => second.format(new Date(iso));

/** '15:00–00:00', or 'จันทร์ 05:00 – เสาร์ 05:00' over more than a day. The time in Thailand. */
export function formatHours(from: number, to: number): string {
  if (to - from <= 24 * 60 * 60_000) return `${time.format(from)}–${time.format(to)}`;
  const [start, end] = [from, to].map((at) => `${weekday.format(at)} ${time.format(at)}`);
  return `${start} – ${end}`;
}

/** '1 วัน 2 ชม.', '1 ชม. 47 น.' or '33 น.' */
export function formatDuration(from: string, to: string): string {
  const minutes = Math.round((Date.parse(to) - Date.parse(from)) / 60_000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days} วัน ${hours % 24} ชม.`;
  return hours > 0 ? `${hours} ชม. ${minutes % 60} น.` : `${minutes} น.`;
}

/** 'Asia/Bangkok' to 'Asia/Bangkok (GMT+7)' */
export function formatTimezone(timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'shortOffset' });
  const offset = parts.formatToParts().find((part) => part.type === 'timeZoneName')?.value;
  return `${timeZone} (${offset})`;
}
