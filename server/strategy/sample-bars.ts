/** Made-up markets for the tests */
import { type Bar, closesAt } from './chart.js';

/** The open, the close, how far the wicks reach beyond them, and the volume */
export type Shape = [open: number, close: number, up: number, down: number, volume?: number];

const MONDAY = Date.UTC(2026, 0, 5);

/** Bars one after another, the first on a Monday at midnight UTC */
export function barsOf(shapes: Shape[], timeframe = 'H1', start = MONDAY): Bar[] {
  let time = start;
  return shapes.map(([open, close, up, down, volume = 1000]) => {
    const [high, low] = [Math.max(open, close) + up, Math.min(open, close) - down];
    const bar = { time, open, high, low, close, volume };
    time = closesAt(bar, timeframe);
    return bar;
  });
}

/** Bars that open where the last one closed, with small wicks */
export const barsOfCloses = (closes: number[], timeframe?: string, start?: number): Bar[] =>
  barsOf(
    closes.map((close, i) => [closes[i - 1] ?? close, close, 0.3, 0.3]),
    timeframe,
    start
  );

/** From one price to the next in a number of even steps */
export function pathThrough(prices: number[], steps: number): number[] {
  const path = [prices[0]];
  for (const [i, to] of prices.slice(1).entries()) {
    const from = prices[i];
    for (let step = 1; step <= steps; step += 1) path.push(from + ((to - from) * step) / steps);
  }
  return path;
}

/** The same market upside down, still with prices above zero */
export const mirrored = (bars: Bar[], around = 3600): Bar[] =>
  bars.map((bar) => ({
    ...bar,
    open: 2 * around - bar.open,
    high: 2 * around - bar.low,
    low: 2 * around - bar.high,
    close: 2 * around - bar.close,
  }));

// ---------------------------------------------------------------- Markets that end at one moment

/** When the last bar closes, on a Wednesday while London is open */
export const END = Date.UTC(2026, 0, 7, 10);
export const startOf = (count: number, timeframe: string) =>
  END - count * closesAt({ time: 0 } as Bar, timeframe);
/** Bars that have all closed by END, the last one just then unless they are months */
export const ending = (closes: number[], timeframe: string) =>
  barsOfCloses(closes, timeframe, startOf(closes.length, timeframe));

/** Up and down around a price, long enough for the averages */
export const quiet = (count: number, price = 100) => Array.from({ length: count }, (_, i) => price + (i % 2));
export const RISING = [...quiet(60), ...pathThrough([100, 110, 105, 115, 110, 120, 115], 5)];
const FALLING = [...quiet(60, 120), ...pathThrough([120, 110, 115, 105, 110, 100, 105], 5)];
const SIDEWAYS = quiet(60);
/** The other timeframes: `up` rise, `down` fall and the rest go nowhere */
export const others = (up: string[], down: string[] = []) =>
  new Map(
    ['MN', 'W1', 'D1', 'H4', 'H1', 'M15', 'M5'].map((tf) => [
      tf,
      ending(up.includes(tf) ? RISING : down.includes(tf) ? FALLING : SIDEWAYS, tf),
    ])
  );

/**
 * The H1 example that docs/strategy.md works out: a quiet rise, ten bars down, then a Bullish
 * Engulfing and the bar that confirms it
 */
export function exampleBars({ volume = 1650, confirmedBy = 6.4 } = {}): Bar[] {
  const cents = (price: number) => Math.round(price * 100) / 100;
  let price = 3596;
  const next = (move: number, up: number, down: number, traded: number): Shape => {
    const open = price;
    price += move;
    return [cents(open), cents(price), up, down, traded];
  };
  const rise = [2.6, -1.8, 3.1, -2.2, 1.9, -1.1, 3.4, -2.9, 2.2, -0.8].map((move) => move * 1.35);
  const fall = [-3.6, 1.2, -4.4, -2.8, 1.5, -3.9, -2.6, 1.1, -3.3, -2.4];
  const shapes = [
    ...[...rise, ...rise, ...rise, ...rise].map((move, i) =>
      next(move, 2.2 + (i % 3) * 0.5, 2.1 + (i % 4) * 0.4, 1000 + (i % 7) * 40)
    ),
    ...fall.map((move, i) => next(move, 2 + (i % 3) * 0.6, 2.4 + (i % 2) * 0.7, 1080 + (i % 5) * 30)),
  ];
  const at = (from: number, to: number, up: number, down: number, traded: number): Shape =>
    [cents(price + from), cents(price + to), up, down, traded];
  shapes.push(
    at(0, -3.4, 1.3, 1.6, 1090),
    at(-3.5, 3.9, 0.9, 2.4, volume),
    at(3.9, confirmedBy, 1.6, 1.9, 1240)
  );
  return barsOf(shapes, 'H1', startOf(shapes.length, 'H1'));
}

// ---------------------------------------------------------------- Any market

/** The same prices every time for the same seed */
export function randomBars(count: number, seed: number, timeframe?: string, start?: number): Bar[] {
  let state = seed;
  const random = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  let price = 3600;
  const shapes = Array.from({ length: count }, (): Shape => {
    const open = price + (random() - 0.5) * 0.4;
    price = open + (random() + random() + random() - 1.5) * 9;
    return [open, price, random() ** 2 * 6, random() ** 2 * 6, 500 + Math.floor(random() * 1500)];
  });
  return barsOf(shapes, timeframe, start);
}
