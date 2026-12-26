/** Highs, lows, trend, breaks and zones on made-up markets. No database needed. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDefaultCockpitPreset } from '../../src/data/knowledgeLibrary.js';
import { chartOf, flipped } from './chart.js';
import { barsOf, barsOfCloses, mirrored, pathThrough, randomBars, type Shape } from './sample-bars.js';
import { structureOf, supportFor, swingsOf, trendOf } from './structure.js';

const rules = createDefaultCockpitPreset().priceAction;
/** Goes from price to price in five bars each. The wicks reach 0.3 further. */
const chartThrough = (...prices: number[]) => chartOf(barsOfCloses(pathThrough(prices, 5)), 5);
const RISING = [100, 110, 105, 115, 110, 120, 115];
const FALLING = [120, 110, 115, 105, 110, 100, 105];

const prices = (chart: ReturnType<typeof chartOf>) =>
  swingsOf(chart, rules).map(({ isHigh, price }) => `${isHigh ? 'high' : 'low'} ${price}`);

test('highs and lows take turns', () => {
  assert.deepEqual(prices(chartThrough(...RISING, 118)), [
    'high 110.3',
    'low 104.7',
    'high 115.3',
    'low 109.7',
    'high 120.3',
    'low 114.7',
  ]);
});

test('a high counts once two more bars have closed below it', () => {
  const closes = pathThrough([100, 110, 105], 5);
  const until = (count: number) => prices(chartOf(barsOfCloses(closes.slice(0, count)), 5));
  assert.deepEqual(until(7), []); // the bar at 110 is the sixth
  assert.deepEqual(until(8), ['high 110.3']);
});

test('a wiggle smaller than the ATR is no high or low', () => {
  const wiggle = [...pathThrough([100, 110], 5), 109, 108.8, 109.6, 110.5, 112, 114, 116, 113, 110, 107];
  assert.deepEqual(prices(chartOf(barsOfCloses(wiggle), 5)), ['high 116.3']);
  const count = (swingMinAtr: number) =>
    swingsOf(chartThrough(...RISING, 118), { ...rules, swingMinAtr }).length;
  assert.deepEqual([count(0.5), count(2), count(4)], [6, 6, 1]); // 5.6 down is about 2.5 times the ATR
});

test('a bar can be a high and a low at once: a green one was at its low first', () => {
  const start: Shape[] = pathThrough([100, 110, 104], 6).map((close, i, all) => [all[i - 1] ?? 100, close, 0.3, 0.3]);
  const calm: Shape[] = [[105, 106, 1, 1], [106, 105, 1, 1], [105, 106, 1, 1]];
  const read = (open: number, close: number) => prices(chartOf(barsOf([...start, [open, close, 5, 5], ...calm]), 5));
  assert.deepEqual(read(104, 107), ['high 110.3', 'low 99', 'high 112']);
  assert.deepEqual(read(107, 104), ['high 112', 'low 99']);
});

test('later bars change nothing but the latest high or low', () => {
  for (const seed of [11, 12, 13]) {
    const chart = chartOf(randomBars(300, seed), 14);
    const all = swingsOf(chart, rules);
    assert.ok(all.length > 20, `only ${all.length}`);
    all.forEach(({ isHigh, index, price }, i) => {
      assert.notEqual(isHigh, all[i + 1]?.isHigh);
      const around = [-2, -1, 1, 2].map((away) => chart.bars[index + away]);
      const beyond = around.map(({ high, low }) => (isHigh ? price - high : low - price));
      assert.ok(beyond[0] > 0 && beyond[1] > 0 && beyond[2] >= 0 && beyond[3] >= 0);
    });
    for (let count = 40; count < 300; count += 7) {
      const known = swingsOf(chartOf(chart.bars.slice(0, count), 14), rules).slice(0, -1);
      assert.deepEqual(known, all.slice(0, known.length));
    }
  }
});

test('the trend is up or down only when highs and lows agree', () => {
  const trend = (...path: number[]) => trendOf(swingsOf(chartThrough(...path), rules), rules);
  assert.equal(trend(...RISING, 118), 1);
  assert.equal(trend(...FALLING, 102), -1);
  assert.equal(trend(100, 110, 105, 115, 100, 110), 0); // a higher high, then a lower low
  assert.equal(trend(100, 110, 100, 110.1, 105, 110), 0); // the same high twice
  assert.equal(trend(100, 110, 105, 108), 0); // too early to tell
  assert.equal(trendOf([], rules), 0);
});

test('BOS: the first close above the last high of a rising market', () => {
  const breaksOut = (...closes: number[]) => {
    const path = [...pathThrough(RISING, 5), 117, 119, ...closes];
    return structureOf(chartOf(barsOfCloses(path), 5), rules).breaksOut;
  };
  assert.equal(breaksOut(), false);
  assert.equal(breaksOut(121), true); // the high was 120.3
  assert.equal(breaksOut(120.4), false); // above it, by less than a tenth of the ATR
  assert.equal(breaksOut(121, 122), false); // not the first
  assert.equal(breaksOut(121, 119, 122), false);

  const falling = [...pathThrough(FALLING, 5), 107, 109, 111];
  const { high, breaksOut: isBreak } = structureOf(chartOf(barsOfCloses(falling), 5), rules);
  assert.equal(high?.price, 110.3);
  assert.equal(isBreak, false); // above the last high, but the market was falling
});

test('BOS: a wick above the high is not a close', () => {
  const bars = barsOfCloses([...pathThrough(RISING, 5), 117, 119, 119.5]);
  bars[bars.length - 1].high = 125;
  assert.equal(structureOf(chartOf(bars, 5), rules).breaksOut, false);
});

test('CHoCH: a close below the last low of a rising market, until there is a new low', () => {
  const isBroken = (...closes: number[]) => {
    const path = [...pathThrough(RISING, 5), 117, 119, ...closes];
    return structureOf(chartOf(barsOfCloses(path), 5), rules).isBroken;
  };
  assert.equal(isBroken(117, 115), false); // the low was 114.7
  assert.equal(isBroken(117, 113.5), true);
  assert.equal(isBroken(117, 113.5, 116), true); // back above it, but it did break
  assert.equal(isBroken(117, 113.5, 111, 109, 112, 114, 116, 118), false); // a lower low: now falling
  // Without the lower high at 119 in between
  const straight = [...pathThrough([100, 110, 105, 115, 110, 120], 5), 116, 112, 109];
  const { isBroken: isLost } = structureOf(chartOf(barsOfCloses(straight), 5), rules);
  assert.equal(isLost, true);
});

test('a zone is where the price turned at least twice', () => {
  const { zones } = structureOf(chartThrough(100, 110, 100.4, 110.2, 100.1, 107, 104), rules);
  const rounded = zones.map(({ bottom, top }) => [bottom.toFixed(1), top.toFixed(1)]);
  assert.deepEqual(rounded, [['99.8', '100.1'], ['110.3', '110.5']]);
  assert.equal(supportFor(105, zones), zones[0]);
  assert.equal(supportFor(100, zones), zones[0]); // inside it
  assert.equal(supportFor(99, zones), undefined);
  assert.equal(supportFor(115, zones), zones[1]); // broken resistance is support

  const lows = (first: number, second: number) =>
    structureOf(chartThrough(100, 110, first, 115, second, 107, 104), rules).zones.length;
  assert.equal(lows(100.7, 100), 1); // zones are up to half the ATR wide, and that is 1.6 here
  assert.equal(lows(100.9, 100), 0);

  const strict = { ...rules, minTouches: 3 };
  assert.deepEqual(structureOf(chartThrough(100, 110, 100.4, 110.2, 100.1, 107, 104), strict).zones, []);
  const recent = { ...rules, srLookback: 15 };
  assert.deepEqual(structureOf(chartThrough(100, 110, 100.4, 110.2, 100.1, 107, 104), recent).zones, []);
});

test('a SELL finds the same upside down', () => {
  for (const seed of [21, 22, 23]) {
    const bars = randomBars(300, seed);
    for (let count = 60; count < 300; count += 5) {
      const seen = structureOf(chartOf(bars.slice(0, count), 14), rules);
      const down = structureOf(flipped(chartOf(mirrored(bars.slice(0, count)), 14)), rules);
      assert.deepEqual([down.breaksOut, down.isBroken], [seen.breaksOut, seen.isBroken]);
      assert.equal(down.zones.length, seen.zones.length);
      assert.equal(down.low?.index, seen.low?.index);
    }
  }
});

test('hardly any bars: no direction and no zones', () => {
  for (const count of [1, 2, 5, 12]) {
    const { breaksOut, isBroken, zones } = structureOf(chartOf(randomBars(count, 9), 14), rules);
    assert.deepEqual([breaksOut, isBroken, zones], [false, false, []]);
  }
});
