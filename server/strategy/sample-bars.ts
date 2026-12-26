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
