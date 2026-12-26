/** The indicators against published examples and sums by hand. No database: npm run strategy:test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  adx,
  type Bar,
  before,
  bollinger,
  chartOf,
  closesAt,
  ema,
  flipped,
  macd,
  nth,
  rsi,
  stochastic,
} from './chart.js';
import { barsOf, barsOfCloses, randomBars } from './sample-bars.js';

/** The published examples round their prices, so their results can be off by a little */
const near = (actual: number, expected: number, within = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= within, `${actual}, not ${expected}`);

test('RSI: the example of StockCharts, 14 bars', () => {
  const closes = [
    44.3389, 44.0902, 44.1497, 43.6124, 44.3278, 44.8264, 45.0955, 45.4245, 45.8433, 46.0826,
    45.8931, 46.0328, 45.614, 46.282, 46.282, 46.0028, 46.0328, 46.4116, 46.2222, 45.6439, 46.2122,
    46.2521, 45.7137, 46.4515, 45.7835, 45.3548, 44.0288, 44.1783, 44.2181, 44.5672, 43.4205,
    42.6628, 43.1314,
  ];
  const published = [
    70.53, 66.32, 66.55, 69.41, 66.36, 57.97, 62.93, 63.26, 56.06, 62.38, 54.71, 50.42, 39.99,
    41.46, 41.87, 45.46, 37.3, 33.08, 37.77,
  ];
  const values = rsi(closes, 14);
  assert.equal(values.length, closes.length);
  published.forEach((expected, i) => near(values[14 + i], expected, 0.05));
});

test('Bollinger Bands: the example of StockCharts, 20 bars and 2 deviations', () => {
  const closes = [
    86.16, 89.09, 88.78, 90.32, 89.07, 91.15, 89.44, 89.18, 86.93, 87.68, 86.96, 89.43, 89.32,
    88.72, 87.45, 87.26, 89.5, 87.9, 89.13, 90.7,
  ];
  const { lower, upper } = bollinger([50, ...closes], 20, 2);
  near(upper, 91.29);
  near(lower, 86.12);
});

test('EMA and MACD by hand', () => {
  assert.deepEqual(ema([10, 12, 11, 15], 3), [10, 11, 11, 13]);
  const { line, signal } = macd([10, 12, 11, 15], 1, 3, 3);
  assert.deepEqual(line, [0, 1, 0, 2]);
  assert.deepEqual(signal, [0, 0.5, 0.25, 1.125]);
});

test('ATR counts the gap from the last close', () => {
  const bars = barsOf([
    [100, 101, 1, 1],
    [101, 103, 1, 1], // 4
    [108, 107, 0, 0], // 5: from the close at 103 up to 108
    [107, 106, 2, 2], // 5
    [106, 106, 1, 1], // 2
  ]);
  const { atr } = chartOf(bars, 2);
  assert.ok(Number.isNaN(atr[0]) && Number.isNaN(atr[1]));
  assert.deepEqual(atr.slice(2), [4.5, 4.75, 3.375]);
});

test('ADX: the same as the textbook way, which divides by the true range first', () => {
  const textbook = (bars: Bar[], period: number) => {
    const smooth = (values: number[]) => {
      let sum = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
      return values.slice(period - 1).map((value, i) => {
        if (i > 0) sum = (sum * (period - 1) + value) / period;
        return sum;
      });
    };
    const [range, plus, minus]: number[][] = [[], [], []];
    for (let i = 1; i < bars.length; i += 1) {
      const [bar, last] = [bars[i], bars[i - 1]];
      const [up, down] = [bar.high - last.high, last.low - bar.low];
      range.push(Math.max(bar.high, last.close) - Math.min(bar.low, last.close));
      plus.push(up > down && up > 0 ? up : 0);
      minus.push(down > up && down > 0 ? down : 0);
    }
    const [atr, up, down] = [smooth(range), smooth(plus), smooth(minus)];
    const dx = atr.map((size, i) => {
      const [plusDi, minusDi] = [(100 * up[i]) / size, (100 * down[i]) / size];
      return (100 * Math.abs(plusDi - minusDi)) / (plusDi + minusDi);
    });
    return smooth(dx).at(-1)!;
  };
  for (const seed of [1, 2, 3]) {
    const bars = randomBars(200, seed);
    near(adx(bars, 14), textbook(bars, 14), 1e-9);
  }
  near(adx(barsOfCloses(Array.from({ length: 60 }, (_, i) => 100 + i)), 14), 100, 1e-9);
});

test('%K is where the close stands in the range of the last bars', () => {
  const bars = barsOf([
    [50, 50, 100, 40], // too old to count
    [100, 104, 1, 2],
    [104, 106, 2, 0],
    [106, 101, 0, 0],
  ]);
  assert.equal(stochastic(bars, 3), 30); // 101 between 98 and 108
});

test('a market that stands still has no direction and nothing breaks', () => {
  const still = barsOf(Array.from({ length: 60 }, () => [100, 100, 0, 0]));
  const closes = still.map((bar) => bar.close);
  assert.equal(nth(rsi(closes, 14), 1), 50);
  assert.equal(stochastic(still, 14), 50);
  assert.equal(adx(still, 14), 0);
  assert.equal(nth(chartOf(still, 14).atr, 1), 0);
});

test('upside down, every indicator mirrors', () => {
  const chart = chartOf(randomBars(120, 7), 14);
  const down = flipped(chart);
  const closes = chart.bars.map((bar) => bar.close);
  const downCloses = down.bars.map((bar) => bar.close);
  near(nth(rsi(downCloses, 14), 1), 100 - nth(rsi(closes, 14), 1), 1e-9);
  near(stochastic(down.bars, 14), 100 - stochastic(chart.bars, 14), 1e-9);
  near(bollinger(downCloses, 20, 2).lower, -bollinger(closes, 20, 2).upper, 1e-9);
  near(adx(down.bars, 14), adx(chart.bars, 14), 1e-9);
  assert.deepEqual(chartOf(down.bars, 14).atr.slice(14), chart.atr.slice(14));
  assert.ok(down.bars.every(({ high, low, open, close }) => high >= Math.max(open, close) && low <= Math.min(open, close)));
});

test('before() goes back in time without changing what was known then', () => {
  const bars = randomBars(100, 5);
  const then = before(chartOf(bars, 14), 3);
  assert.deepEqual(then, chartOf(bars.slice(0, 97), 14));
  assert.deepEqual(before(then, 0), then);
});

test('when a bar closes', () => {
  const at = (iso: string) => ({ ...randomBars(1, 1)[0], time: Date.parse(iso) });
  const closes = (iso: string, timeframe: string) => new Date(closesAt(at(iso), timeframe)).toISOString();
  assert.equal(closes('2026-03-02T09:00Z', 'H1'), '2026-03-02T10:00:00.000Z');
  assert.equal(closes('2026-03-02T00:00Z', 'D1'), '2026-03-03T00:00:00.000Z');
  assert.equal(closes('2026-02-01T00:00Z', 'MN'), '2026-03-01T00:00:00.000Z');
  assert.equal(closes('2026-12-01T00:00Z', 'MN'), '2027-01-01T00:00:00.000Z');
});
