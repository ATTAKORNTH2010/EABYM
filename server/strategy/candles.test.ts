/** Every candlestick pattern, and the bars that only look like one. No database needed. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CANDLESTICK_PATTERNS, createDefaultCockpitPreset } from '../../src/data/knowledgeLibrary.js';
import { candlesOf, insideBarOf, zoneCandlesOf } from './candles.js';
import { type Bar, chartOf, flipped, nth } from './chart.js';
import { barsOf, mirrored, type Shape } from './sample-bars.js';

const cockpit = createDefaultCockpitPreset();
const rules = cockpit.candlestick;

/** A quiet market, then twelve bars down to 100 with bodies of 1 and 3 */
const quiet: Shape[] = Array.from({ length: 30 }, (_, i) =>
  i % 2 ? [123, 124, 0.3, 0.3] : [124, 123, 0.3, 0.3]
);
const fall: Shape[] = Array.from({ length: 12 }, (_, i) => {
  const open = 124 - i * 2 - (i % 2);
  return [open, open - (i % 2 ? 1 : 3), 0.3, 0.3];
});
const after = (...shapes: Shape[]) => barsOf([...quiet, ...fall, ...shapes]);
const flat = (...shapes: Shape[]) => barsOf([...quiet, ...quiet, ...shapes]);

const found = (bars: Bar[], change: Partial<typeof rules> = {}) =>
  candlesOf(chartOf(bars, 14), 'BUY', { ...rules, ...change });
const foundUpsideDown = (bars: Bar[]) =>
  candlesOf(flipped(chartOf(mirrored(bars, 100), 14)), 'SELL', rules);
const ids = (candles: { id: string }[]) => candles.map(({ id }) => id);

/** What rises, what the same bars are upside down, and the two prices that decide about it */
const EXAMPLES: [buy: string, sell: string, shapes: Shape[], above: number, below: number][] = [
  ['hammer', 'shooting_star', [[99.5, 100.2, 0.1, 4]], 100.2, 95.5],
  ['inverted_hammer', 'hanging_man', [[99.5, 100.2, 4, 0.1]], 100.2, 99.4],
  ['doji', 'doji', [[100, 100.1, 2, 2]], 102.1, 98],
  ['bullish_engulfing', 'bearish_engulfing', [[100, 98, 0.3, 0.3], [97.9, 100.6, 0.3, 0.4]], 100.6, 97.5],
  ['piercing_line', 'dark_cloud', [[100, 96, 0.3, 0.3], [95.4, 98.5, 0.3, 0.3]], 98.8, 95.1],
  ['harami', 'harami', [[100, 96, 0.3, 0.3], [97.5, 98.5, 0.3, 0.3]], 98.8, 95.7],
  [
    'morning_star',
    'evening_star',
    [[100, 96, 0.3, 0.3], [95.7, 95.4, 0.3, 0.3], [95.8, 99, 0.3, 0.3]],
    99.3,
    95.1,
  ],
  [
    'three_white_soldiers',
    'three_black_crows',
    [[100, 102.5, 0.2, 0.2], [101, 104, 0.2, 0.2], [103, 106.5, 0.2, 0.2]],
    106.5,
    100,
  ],
];

test('every pattern of the library is found, and only that one', () => {
  for (const [buy, sell, shapes, above, below] of EXAMPLES) {
    const [candle, ...others] = found(after(...shapes));
    assert.deepEqual([candle?.id, ids(others)], [buy, []]);
    assert.ok(Math.abs(candle.confirmedAbove - above) < 1e-9, `${buy}: ${candle.confirmedAbove}`);
    assert.ok(Math.abs(candle.wrongBelow - below) < 1e-9, `${buy}: ${candle.wrongBelow}`);
    assert.equal(candle.bars, shapes.length);
    assert.deepEqual(ids(foundUpsideDown(after(...shapes))), [sell]);
  }
  const all = EXAMPLES.flatMap(([buy, sell]) => [buy, sell]);
  assert.deepEqual(new Set(all), new Set(CANDLESTICK_PATTERNS.map(({ id }) => id)));
});

test('the library knows the side and the bars of each pattern', () => {
  for (const [buy, sell, shapes] of EXAMPLES) {
    for (const [id, bias] of [[buy, 'bullish'], [sell, 'bearish']]) {
      const pattern = CANDLESTICK_PATTERNS.find((entry) => entry.id === id)!;
      assert.equal(pattern.bars, shapes.length, id);
      if (buy !== sell) assert.equal(pattern.bias, bias, id);
    }
  }
});

test('a reversal needs something to reverse', () => {
  for (const [buy, , shapes] of EXAMPLES.filter(([id]) => id !== 'three_white_soldiers')) {
    const moved = shapes.map(([open, close, ...rest]): Shape => [open + 24, close + 24, ...rest]);
    assert.deepEqual(ids(found(flat(...moved))), [], buy);
  }
});

test('bars that only look like a pattern', () => {
  const tries: [string, Shape[]][] = [
    ['a hammer with a wick on top as well', [[99.5, 100.2, 1.5, 4]]],
    ['a hammer with a short wick', [[99, 100.2, 0.1, 2]]],
    ['a hammer too small to matter', [[99.8, 100, 0.05, 0.9]]],
    ['an inverted hammer too small to matter', [[99.8, 100, 0.9, 0.05]]],
    ['a doji too small to matter', [[100, 100.05, 0.5, 0.5]]],
    ['a green bar that covers a doji', [[100, 99.9, 1.5, 1.5], [99.9, 102.6, 0.3, 0.3]]],
    ['a green bar that does not cover the red one', [[100, 98, 0.3, 0.3], [97.9, 99.8, 0.3, 0.3]]],
    ['a green bar that opens above the last close', [[100, 98, 0.3, 0.3], [98.6, 101.5, 0.3, 0.3]]],
    ['a green bar that wins back less than half', [[100, 96, 0.3, 0.3], [95.4, 97.6, 0.3, 0.3]]],
    ['an inside bar with a large body', [[100, 96, 0.3, 0.3], [96.5, 99.2, 0.3, 0.3]]],
    ['a red bar no longer than usual', [[100, 97.8, 0.3, 0.3], [98.5, 98.9, 0.3, 0.3]]],
    ['a star with a weak third bar', [[100, 96, 0.3, 0.3], [95.7, 95.4, 0.3, 0.3], [97, 98.5, 0.3, 0.3]]],
    ['a star with a large body', [[100, 96, 0.3, 0.3], [95.8, 94, 0.3, 0.3], [94.4, 99, 0.3, 0.3]]],
    ['soldiers that run out of breath', [[100, 102.5, 0.2, 0.2], [101, 104, 0.2, 0.2], [103, 105.5, 1.5, 0.2]]],
    ['soldiers that were pushed back', [[100, 102.5, 0.2, 0.2], [101, 104, 0.2, 3], [103, 106.5, 0.2, 0.2]]],
    ['soldiers that leave a gap', [[100, 102.5, 0.2, 0.2], [103, 105.5, 0.2, 0.2], [105, 108, 0.2, 0.2]]],
    ['soldiers that start over', [[100, 102.5, 0.2, 0.2], [99.5, 104, 0.2, 0.2], [103, 106.5, 0.2, 0.2]]],
    ['a red bar longer than usual, but mostly wick', [[100, 97.4, 2, 2], [98.5, 98.9, 0.3, 0.3]]],
    ['soldiers too small to matter', [[100, 101.2, 0.2, 0.2], [100.8, 102, 0.2, 0.2], [101.6, 102.8, 0.2, 0.2]]],
  ];
  for (const [name, shapes] of tries) assert.deepEqual(ids(found(after(...shapes))), [], name);
});

test('what the Cockpit sets', () => {
  const hammer = after([99.5, 100.2, 0.1, 4]); // the wick is 5.7 bodies long, and 83% of the bar
  assert.deepEqual(ids(found(hammer, { shadowBodyMult: 5.5, shadowRangePct: 80 })), ['hammer']);
  assert.deepEqual(ids(found(hammer, { shadowBodyMult: 6 })), []);
  assert.deepEqual(ids(found(hammer, { shadowRangePct: 85 })), []);
  // The bar is 2.04 times the ATR, and the fall before it 7.2 times
  assert.deepEqual(ids(found(hammer, { minRangeAtr: 2, trendMinAtr: 7 })), ['hammer']);
  assert.deepEqual(ids(found(hammer, { minRangeAtr: 2.1 })), []);
  assert.deepEqual(ids(found(hammer, { trendMinAtr: 7.5 })), []);

  const piercing = after([100, 96, 0.3, 0.3], [95.4, 98.5, 0.3, 0.3]); // wins back 62%
  assert.deepEqual(ids(found(piercing, { penetrationPct: 60 })), ['piercing_line']);
  assert.deepEqual(ids(found(piercing, { penetrationPct: 65 })), []);

  const above = after([100, 98, 0.3, 0.3], [98.1, 100.6, 0.3, 0.3]); // opens a little above the close
  assert.deepEqual(ids(found(above)), ['bullish_engulfing']);
  assert.deepEqual(ids(found(above, { gapTolAtr: 0 })), []);

  // Soldiers that open a little outside the last body, below it and then above it
  const soldiers = after([100, 102.5, 0.2, 0.2], [99.9, 104, 0.2, 0.2], [104.1, 107, 0.2, 0.2]);
  assert.deepEqual(ids(found(soldiers)), ['three_white_soldiers']);
  assert.deepEqual(ids(found(soldiers, { gapTolAtr: 0 })), []);
});

test('a trend is a move of some size on the same side of the average', () => {
  const hammer = (close: number): Shape => [close - 0.5, close + 0.2, 0.1, 4];
  const rise: Shape[] = Array.from({ length: 30 }, (_, i) => [100 + i * 4, 104 + i * 4, 0.3, 0.3]);
  const dip: Shape[] = Array.from({ length: 10 }, (_, i) => [220 - i, 219 - i, 0.3, 0.3]);
  assert.deepEqual(ids(found(barsOf([...rise, ...dip, hammer(210)]))), []); // still far above it
  const drift: Shape[] = Array.from({ length: 30 }, (_, i) => [100 - i / 20, 99.95 - i / 20, 0.9, 0.9]);
  assert.deepEqual(ids(found(barsOf([...drift, ...drift, hammer(98.5)]))), []); // below it, but slowly
});

test('a missing gap counts only against the patterns of the textbooks that have one', () => {
  const lacking = (shapes: Shape[]) =>
    [...found(after(...shapes)), ...foundUpsideDown(after(...shapes))]
      .filter(({ lacksGap }) => lacksGap)
      .map(({ id }) => id);
  assert.deepEqual(lacking([[99.5, 100.2, 0.1, 4]]), ['shooting_star']);
  assert.deepEqual(lacking([[99.5, 100.2, 4, 0.1]]), ['inverted_hammer']);
  assert.deepEqual(lacking([[99, 99.7, 4, 0.1]]), []);
  assert.deepEqual(lacking([[100, 96, 0.3, 0.3], [96, 98.5, 0.3, 0.3]]), ['piercing_line', 'dark_cloud']);
  assert.deepEqual(
    lacking([[100, 96, 0.3, 0.3], [96, 95.7, 0.3, 0.3], [95.8, 99, 0.3, 0.3]]),
    ['morning_star', 'evening_star']
  );
  assert.deepEqual(lacking([[100, 98, 0.3, 0.3], [97.9, 100.6, 0.3, 0.4]]), []);
});

test('a Pin Bar and an Engulfing on a zone', () => {
  const names = (bars: Bar[], change: object = {}) => {
    const plan = { ...cockpit, priceAction: { ...cockpit.priceAction, ...change } };
    return zoneCandlesOf(chartOf(bars, 14), 'BUY', plan).map(({ name }) => name);
  };
  const pin: Shape = [123.5, 124.2, 0.1, 4];
  assert.deepEqual(names(flat(pin)), ['Pin Bar']); // no trend needed on a zone
  assert.deepEqual(names(flat([123, 124, 0.3, 5], pin)), []); // the nose has to stick out
  const lower: Shape = [123, 124, 0.3, 5];
  assert.deepEqual(names(flat(lower, [124, 123, 0.3, 0.3], [123, 124, 0.3, 0.3], pin)), ['Pin Bar']); // past two bars only
  assert.deepEqual(names(flat(pin), { pinBarEnabled: false }), []);
  const engulfing: Shape[] = [[100, 98, 0.3, 0.3], [97.9, 100.6, 0.3, 0.4]];
  assert.deepEqual(names(after(...engulfing)), ['Engulfing']);
  assert.deepEqual(names(after(...engulfing), { engulfingAtZoneEnabled: false }), []);
});

test('an Inside Bar waits for the range of the bar around it', () => {
  const inside = (shapes: Shape[], change: object = {}) => {
    const priceAction = { ...cockpit.priceAction, insideBarEnabled: true, ...change };
    const [candle] = insideBarOf(chartOf(flat(...shapes), 14), { ...cockpit, priceAction });
    return candle && [candle.confirmedAbove, candle.wrongBelow].map((price) => Math.round(price));
  };
  const mother: Shape = [120, 126, 1, 1]; // 119 to 127
  assert.deepEqual(inside([mother, [125, 122, 1, 1]]), [127, 119]);
  assert.deepEqual(inside([mother, [125, 122, 1, 1], [122, 124, 0.5, 0.5]]), [127, 119]); // two in one
  assert.equal(inside([mother, [125, 122, 1, 4]]), undefined); // reaches below
  assert.equal(inside([mother, [125, 122, 2, 1]], { insideBarStrict: true }), undefined); // as high
  assert.equal(inside([mother, [125, 122, 1, 3]], { insideBarStrict: true }), undefined); // as low
  assert.deepEqual(inside([mother, [125, 122, 1, 1]], { insideBarStrict: true }), [127, 119]);
  assert.deepEqual(inside([mother, [125, 122, 2, 3]]), [127, 119]);
  assert.equal(inside([[124.5, 125.1, 0.1, 0.1], [124.9, 124.7, 0.1, 0.1]]), undefined); // too small
  assert.equal(inside([mother, [125, 122, 1, 1]], { insideBarEnabled: false }), undefined);

  const chart = chartOf(flat(mother, [125, 122, 1, 1]), 14);
  const priceAction = { ...cockpit.priceAction, insideBarEnabled: true, bosBufferAtr: 0.5 };
  const [{ confirmedAbove }] = insideBarOf(chart, { ...cockpit, priceAction });
  assert.ok(Math.abs(confirmedAbove - (127 + 0.5 * nth(chart.atr, 1))) < 1e-9);
});
