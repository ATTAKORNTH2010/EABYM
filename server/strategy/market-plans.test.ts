/** The ten plans of marketPlans.ts, each on a made-up market of the kind it is for */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planProblems } from '../../src/data/knowledgeLibrary.js';
import { timeframeProblem } from '../../src/data/marketHours.js';
import { MARKET_PLANS } from '../../src/data/marketPlans.js';
import { Plan } from '../plans.js';
import { type Bar, closesAt, nth } from './chart.js';
import {
  barsOf,
  barsOfCloses,
  ending,
  mirrored,
  others,
  pathThrough,
  quiet,
  RISING,
  type Shape,
} from './sample-bars.js';
import { evaluate } from './signal.js';

const then = (bars: Bar[], timeframe: string, ...shapes: Shape[]) => [
  ...bars,
  ...barsOf(shapes, timeframe, closesAt(nth(bars, 1), timeframe)),
];

/** Two days on M15 that stand still until London opens on the second */
function openingDay(closes: Record<string, number>): Bar[] {
  const start = Date.UTC(2026, 0, 6);
  const path = Array.from({ length: 96 + 40 }, (_, i) => {
    const [day, time] = new Date(start + i * 15 * 60_000).toISOString().split('T');
    return (day === '2026-01-07' && closes[time.slice(0, 5)]) || 100 + (i % 2) * 0.2;
  });
  return barsOfCloses(path, 'M15', start);
}

/** Where each plan buys. The bars of its own timeframe, then how the larger ones look. */
const MARKETS: Record<string, [bars: Bar[], rest?: Map<string, Bar[]>]> = {
  // A long fall ends, and the price turns up in two steps
  'Fresh Trend': [
    barsOfCloses(
      [...quiet(60, 110), ...pathThrough([110, 103, 105, 98, 104, 101, 108, 105, 112], 8)],
      'M15'
    ),
  ],
  // The large timeframes rise, M15 rests and then closes above its last high
  'Trend Breakout': [ending([...RISING, 117, 119, 121, 122], 'M15'), others(['MN', 'W1', 'D1'])],
  // A long rise, a deep fall within it, and the price picks up again
  'Deep Pullback': [
    barsOfCloses(
      [
        ...pathThrough([100, 112, 108, 122, 117, 132, 127, 143, 137, 153, 148, 163], 20),
        ...pathThrough([163, 148], 14).slice(1),
        ...pathThrough([148, 156], 8).slice(1),
      ],
      'H1'
    ),
  ],
  // Weeks of rising, some days of rest on H4, and on it goes
  'Long Swing': [
    ending([...quiet(40), ...pathThrough([100, 112, 107, 120, 114, 127], 12)], 'H4'),
    others(['MN', 'W1', 'D1']),
  ],
  // Still until London opens, then a close above its first half hour
  'Opening Range': [
    openingDay({ '08:00': 100.4, '08:15': 99.9, '08:30': 100.3, '08:45': 101.6, '09:00': 102 }),
    others(['D1', 'H4', 'H1']),
  ],
  // A rise that rests: a bar within the one before it, then a close above both
  'Squeeze Break': [
    then(
      barsOfCloses([...quiet(50), ...pathThrough([100, 110, 105, 110.2, 106, 117, 111], 6)], 'H1'),
      'H1',
      [111, 113, 0.3, 0.5],
      [112.6, 112, 0.2, 0.2],
      [112, 114, 0.2, 0.2]
    ),
  ],
  // To and fro between 100 and 109 until the ADX has come down, and a Pin Bar on the lower edge
  'Range Box': [
    then(
      barsOfCloses(
        [...quiet(50, 105), ...pathThrough([105, 100, 109, 100.2, 109, 100.1, 108.8, 102], 5)],
        'H1'
      ),
      'H1',
      [101.4, 101.9, 0.1, 1.6],
      [101.9, 102.8, 0.2, 0.2]
    ),
  ],
  // A narrow range in the morning, back at its lower edge
  'Quiet Asia': [
    barsOfCloses(
      [
        ...pathThrough([102, 100, 104, 100.1, 104, 100, 103.9, 100.1, 104, 100.1], 10),
        ...[100.2, 100.5, 101, 102],
      ],
      'M15'
    ),
  ],
  // Quiet, then a plunge, and the first bar back
  Snapback: [barsOfCloses([...quiet(70), 99.5, 97.5, 95, 92.5, 94.6, 96, 97], 'M15')],
  // Days of falling to a price where it turned twice before, and a strong candle there
  'Turning Point': [
    then(
      barsOfCloses(
        [
          ...quiet(50, 110),
          ...pathThrough([110, 100, 109, 100.2, 118], 7),
          ...pathThrough([118, 101.5], 12).slice(1),
        ],
        'H4'
      ),
      'H4',
      [101.5, 100.3, 0.2, 0.3],
      [100.2, 101.9, 0.2, 0.5],
      [101.9, 102.6, 0.2, 0.2]
    ),
    others([]),
  ],
};

test('every market plan can be saved and started', () => {
  assert.equal(MARKET_PLANS.length, 10);
  for (const plan of MARKET_PLANS) {
    assert.deepEqual(Plan.parse(plan), plan, plan.name);
    assert.deepEqual(planProblems(plan), [], plan.name);
    assert.equal(timeframeProblem(plan.timeframe), null, plan.name);
  }
});

for (const plan of MARKET_PLANS) {
  const { name, timeframe } = plan;
  test(`${name} buys in the market it is for, and sells in the same upside down`, () => {
    const [bars, rest] = MARKETS[name];
    const market = new Map([...(rest ?? []), [timeframe, bars]]);
    const upsideDown = new Map([...market].map(([tf, those]) => [tf, mirrored(those, 200)]));
    for (const [side, candles] of [['BUY', market], ['SELL', upsideDown]] as const) {
      const opened = candles.get(timeframe)!.slice(50).some((bar) => {
        const signal = evaluate(plan, candles, closesAt(bar, timeframe));
        if (!signal?.passed || signal.side !== side || signal.stop === null) return false;
        return side === 'BUY' ? signal.stop < bar.close : signal.stop > bar.close;
      });
      assert.ok(opened, side);
    }
  });
}
