/**
 * The bars of one timeframe, and the indicators worked out from them. Everything runs from the
 * oldest bar to the latest. The first results of an average are rough, so give it many more bars
 * than its period: Exness sends up to 1,000 at a time.
 */

export type Side = 'BUY' | 'SELL';

export interface Bar {
  /** When it opened */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  /** How often the price changed */
  volume: number;
}

/** The bars and the ATR at each of them, which is the yardstick of nearly every rule */
export interface Chart {
  bars: Bar[];
  atr: number[];
}

/** From the end, as the knowledge base counts: 1 is the last closed bar, 2 the one before it */
export const nth = <T>(values: T[], n: number): T => values[values.length - n];

export const mean = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

// ---------------------------------------------------------------- Time

const MINUTES: Record<string, number> = {
  M5: 5,
  M15: 15,
  H1: 60,
  H4: 240,
  D1: 1440,
  W1: 10080,
};

export const barsIn = (minutes: number, timeframe: string): number => minutes / MINUTES[timeframe];

export function closesAt({ time }: Bar, timeframe: string): number {
  if (timeframe !== 'MN') return time + MINUTES[timeframe] * 60_000;
  const opened = new Date(time);
  return Date.UTC(opened.getUTCFullYear(), opened.getUTCMonth() + 1, 1);
}

// ---------------------------------------------------------------- Averages

export function ema(values: number[], period: number): number[] {
  const result: number[] = [];
  for (const value of values) {
    const last = result.at(-1) ?? value;
    result.push(last + (2 / (period + 1)) * (value - last));
  }
  return result;
}

/** Wilder's average: a plain one to begin with, then each new value counts for one in `period` */
function wilder(values: number[], period: number): number[] {
  let average = NaN;
  return values.map((value, i) => {
    if (i === period - 1) average = mean(values.slice(0, period));
    else average += (value - average) / period;
    return average;
  });
}

// ---------------------------------------------------------------- Indicators

export function chartOf(bars: Bar[], atrPeriod: number): Chart {
  const ranges = bars.slice(1).map(({ high, low }, i) => {
    const { close } = bars[i];
    return Math.max(high, close) - Math.min(low, close);
  });
  return { bars, atr: [NaN, ...wilder(ranges, atrPeriod)] };
}

/** The chart as it was some bars ago */
export const before = ({ bars, atr }: Chart, count: number): Chart => ({
  bars: bars.slice(0, bars.length - count),
  atr: atr.slice(0, atr.length - count),
});

/** Upside down, which makes a SELL look like a BUY. The prices are below zero then. */
export const flipped = ({ bars, atr }: Chart): Chart => ({
  bars: bars.map((bar) => ({
    ...bar,
    open: -bar.open,
    high: -bar.low,
    low: -bar.high,
    close: -bar.close,
  })),
  atr,
});

export function rsi(closes: number[], period: number): number[] {
  const moves = closes.slice(1).map((close, i) => close - closes[i]);
  const up = wilder(moves.map((move) => Math.max(move, 0)), period);
  const down = wilder(moves.map((move) => Math.max(-move, 0)), period);
  return [NaN, ...up.map((rise, i) => (rise + down[i] === 0 ? 50 : (100 * rise) / (rise + down[i])))];
}

export function macd(closes: number[], fast: number, slow: number, signal: number) {
  const slowLine = ema(closes, slow);
  const line = ema(closes, fast).map((value, i) => value - slowLine[i]);
  return { line, signal: ema(line, signal) };
}

/** Without the true range: it is in both directional indicators, and drops out of their ratio */
export function adx(bars: Bar[], period: number): number {
  const moves = bars.slice(1).map((bar, i) => {
    const [up, down] = [bar.high - bars[i].high, bars[i].low - bar.low];
    return { up: up > down ? Math.max(up, 0) : 0, down: down > up ? Math.max(down, 0) : 0 };
  });
  const up = wilder(moves.map((move) => move.up), period);
  const down = wilder(moves.map((move) => move.down), period);
  const strength = up.map((rise, i) =>
    rise + down[i] === 0 ? 0 : (100 * Math.abs(rise - down[i])) / (rise + down[i])
  );
  return wilder(strength.slice(period - 1), period).at(-1) ?? NaN;
}

/** Where the last close stands between the lowest and the highest price, 0 to 100: %K */
export function stochastic(bars: Bar[], period: number): number {
  const last = bars.slice(-period);
  const low = Math.min(...last.map((bar) => bar.low));
  const high = Math.max(...last.map((bar) => bar.high));
  return high === low ? 50 : (100 * (nth(bars, 1).close - low)) / (high - low);
}

export function bollinger(closes: number[], period: number, deviations: number) {
  const last = closes.slice(-period);
  const middle = mean(last);
  const width = deviations * Math.sqrt(mean(last.map((close) => (close - middle) ** 2)));
  return { lower: middle - width, upper: middle + width };
}
