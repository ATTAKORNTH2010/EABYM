/** Whole plans on made-up markets, up to the order. Needs no database: npm run strategy:test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CANDLESTICK_PATTERNS,
  createDefaultCockpitPreset,
  instantiateIndicatorFromTemplate,
  KNOWLEDGE_INDICATOR_LIBRARY,
  templateOf,
  TRIGGER_CODES,
} from '../../src/data/knowledgeLibrary.js';
import { DEFAULT_RISK_GUARD } from '../../src/data/riskGuard.js';
import type { PlanCockpitPreset, TriggerCode } from '../../src/types/trading.js';
import {
  adx,
  type Bar,
  bollinger,
  chartOf,
  closesAt,
  ema,
  macd,
  mean,
  nth,
  rsi,
  stochastic,
} from './chart.js';
import { orderFor } from './order.js';
import { barsOf, barsOfCloses, mirrored, pathThrough, randomBars, type Shape } from './sample-bars.js';
import { evaluate, type Signal, type Strategy, timeframesOf } from './signal.js';

// ---------------------------------------------------------------- Plans and markets

type Rules = Partial<
  PlanCockpitPreset['candlestick'] &
    PlanCockpitPreset['priceAction'] &
    PlanCockpitPreset['dayTraderGate']
>;

/** The first indicator is the trigger. `values` change the rules and the indicators by name. */
function planOf(codes: string[], values: Rules & Record<string, unknown> = {}, timeframe = 'H1') {
  const trigger = codes[0] as TriggerCode;
  const slRule = trigger === 'ORB' ? 'opposite_range' : 'swing_hl';
  const cockpit = createDefaultCockpitPreset({ trigger, slRule });
  for (const rules of [cockpit.candlestick, cockpit.priceAction, cockpit.dayTraderGate]) {
    for (const key of Object.keys(rules)) if (key in values) Object.assign(rules, { [key]: values[key] });
  }
  const indicators = codes.map((code) => {
    const indicator = instantiateIndicatorFromTemplate(templateOf(code)!);
    for (const param of indicator.params) param.value = Number(values[param.key] ?? param.value);
    return indicator;
  });
  return { timeframe, indicators, cockpit } as Strategy;
}

const END = Date.UTC(2026, 0, 7, 10);
/** Bars that have all closed by END, the last one just then unless they are months */
const startOf = (count: number, timeframe: string) =>
  END - count * closesAt({ time: 0 } as Bar, timeframe);
const ending = (closes: number[], timeframe: string) =>
  barsOfCloses(closes, timeframe, startOf(closes.length, timeframe));

/** Up and down around a price, long enough for the averages */
const quiet = (count: number, price = 100) => Array.from({ length: count }, (_, i) => price + (i % 2));
const RISING = [...quiet(60), ...pathThrough([100, 110, 105, 115, 110, 120, 115], 5)];
const FALLING = [...quiet(60, 120), ...pathThrough([120, 110, 115, 105, 110, 100, 105], 5)];
const SIDEWAYS = quiet(60);
/** The other timeframes: `up` rise, `down` fall and the rest go nowhere */
const others = (up: string[], down: string[] = []) =>
  new Map(
    ['MN', 'W1', 'D1', 'H4', 'H1', 'M15', 'M5'].map((tf) => [
      tf,
      ending(up.includes(tf) ? RISING : down.includes(tf) ? FALLING : SIDEWAYS, tf),
    ])
  );
const upsideDown = (candles: Map<string, Bar[]>) =>
  new Map([...candles].map(([tf, bars]) => [tf, mirrored(bars)]));

/** More H1 bars after these */
const then = (bars: Bar[], ...shapes: Shape[]) => [
  ...bars,
  ...barsOf(shapes, 'H1', closesAt(nth(bars, 1), 'H1')),
];
/** What a plan says on the last of these H1 bars */
const readOn = (plan: Strategy, bars: Bar[], rest = new Map<string, Bar[]>()) =>
  evaluate(plan, new Map([...rest, ['H1', bars]]), closesAt(nth(bars, 1), 'H1'));

// ---------------------------------------------------------------- The example of the proposal

/** A quiet rise, ten bars down, then a Bullish Engulfing and the bar that confirms it */
function exampleBars({ volume = 1650, confirmedBy = 6.4 } = {}): Bar[] {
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
const LARGE = ['MN', 'W1', 'D1']; // +65 together
const scoreOn = (values: Rules, bars = exampleBars(), rest = others(LARGE)) => {
  const plan = planOf(['CANDLE'], { minConfidenceScore: 0, ...values });
  return Number(readOn(plan, bars, rest)?.trigger.match(/คะแนน (.+)$/)?.[1]);
};

test('the H1 example of the proposal, from the bars to the order', () => {
  const plan = planOf(['CANDLE'], { slRule: 'invalidation_atr' });
  const signal = readOn(plan, exampleBars(), others(LARGE))!;
  assert.deepEqual(
    { ...signal, stop: signal.stop?.toFixed(3) },
    {
      side: 'BUY',
      closedAt: END,
      trigger: 'Bullish Engulfing คะแนน 4',
      filters: [],
      passed: true,
      stop: '3592.248', // 3594.66 - 0.3 x 8.04
    }
  );
  const gold = {
    bid: 3606.96,
    ask: 3607.16,
    usualSpread: 0.18,
    digits: 2,
    contractSize: 100,
    quoteRate: 1,
    commissionPerLot: 0,
    minLot: 0.01,
    maxLot: 200,
    lotStep: 0.01,
  };
  const guard = { ...DEFAULT_RISK_GUARD, riskPercentPerTrade: 1, minRewardRisk: 1.5 };
  const order = orderFor(signal, gold, 3000, guard, plan.cockpit.dayTraderGate);
  assert.ok('lot' in order);
  assert.deepEqual([order.lot, order.stopLoss, order.takeProfit], [0.02, 3592.25, 3629.53]);
});

// ---------------------------------------------------------------- Indicators with numbers

/** BUY and SELL in so many words, for the bar at the end */
const OPENS: Record<string, (bars: Bar[]) => [buy: boolean, sell: boolean]> = {
  EMA: (bars) => crossing(emaLead(bars)),
  MACD: (bars) => crossing(macdLead(bars)),
  RSI: (bars) => {
    const [last, now] = rsi(closesOf(bars), 14).slice(-2);
    return [last <= 30 && now > 30, last >= 70 && now < 70];
  },
  STOCH: (bars) => {
    const [buy, sell] = crossing([bars.slice(0, -1), bars].map(stochLead));
    const k = stochastic(bars, 14);
    return [buy && k < 20, sell && k > 80];
  },
  BB: (bars) => {
    const [last, now] = [bars.slice(0, -1), bars].map((seen) => ({
      ...bollinger(closesOf(seen), 20, 2),
      close: nth(seen, 1).close,
    }));
    return [
      last.close < last.lower && now.close >= now.lower,
      last.close > last.upper && now.close <= now.upper,
    ];
  },
};
const PASSES: Record<string, (bars: Bar[]) => [buy: boolean, sell: boolean]> = {
  EMA: (bars) => aboveOrBelow(nth(emaLead(bars), 1)),
  MACD: (bars) => aboveOrBelow(nth(macdLead(bars), 1)),
  RSI: (bars) => [nth(rsi(closesOf(bars), 14), 1) < 70, nth(rsi(closesOf(bars), 14), 1) > 30],
  STOCH: (bars) => aboveOrBelow(stochLead(bars)),
  BB: (bars) => {
    const { lower, upper } = bollinger(closesOf(bars), 20, 2);
    return [nth(bars, 1).close <= upper, nth(bars, 1).close >= lower];
  },
  ADX: (bars) => [adx(bars, 14) >= 22, adx(bars, 14) >= 22],
};
const closesOf = (bars: Bar[]) => bars.map((bar) => bar.close);
const crossing = ([last, now]: number[]): [boolean, boolean] => [
  last <= 0 && now > 0,
  last >= 0 && now < 0,
];
const aboveOrBelow = (value: number): [boolean, boolean] => [value > 0, value < 0];
const emaLead = (bars: Bar[]) => {
  const [fast, slow] = [ema(closesOf(bars), 9), ema(closesOf(bars), 21)];
  return [nth(fast, 2) - nth(slow, 2), nth(fast, 1) - nth(slow, 1)];
};
const macdLead = (bars: Bar[]) => {
  const { line, signal } = macd(closesOf(bars), 12, 26, 9);
  return [nth(line, 2) - nth(signal, 2), nth(line, 1) - nth(signal, 1)];
};
const stochLead = (bars: Bar[]) => {
  const k = [0, 1, 2].map((ago) => stochastic(bars.slice(0, bars.length - ago), 14));
  return k[0] - mean(k);
};

test('indicators with numbers open and pass by their rules, on both sides', () => {
  const seen = new Set<string>();
  for (const trigger of Object.keys(OPENS)) {
    const plan = planOf([trigger, ...Object.keys(PASSES).filter((code) => code !== trigger)]);
    for (const seed of [41, 42]) {
      const market = randomBars(300, seed);
      for (let count = 60; count <= market.length; count += 1) {
        const bars = market.slice(0, count);
        const [buy, sell] = OPENS[trigger](bars);
        const signal = readOn(plan, bars);
        assert.equal(signal?.side, buy ? 'BUY' : sell ? 'SELL' : undefined, `${trigger} ${count}`);
        if (!signal) continue;
        seen.add(`${trigger} ${signal.side}`);
        for (const { code, passed } of signal.filters) {
          assert.equal(passed, PASSES[code](bars)[buy ? 0 : 1], `${code} at ${trigger} ${count}`);
          seen.add(`${code} ${signal.side} ${passed}`);
        }
        assert.equal(signal.passed, signal.filters.every(({ passed }) => passed));
      }
    }
  }
  // Every one of them opened both ways, let both ways pass, and stopped both ways
  assert.equal(seen.size, 5 * 2 + 6 * 4, [...seen].sort().join(', '));
});

test('RSI turns its two limits around for a SELL', () => {
  const bars = barsOfCloses([...quiet(60), 97]); // the RSI falls from 52 to 39.7
  for (const [overbought, oversold, passed] of [[60, 20, true], [60, 40, false]] as const) {
    const signal = readOn(planOf(['EMA', 'RSI'], { overbought, oversold }), bars);
    assert.equal(signal?.side, 'SELL');
    assert.deepEqual(signal.filters, [{ code: 'RSI', passed, note: 'RSI 39.7' }]);
  }
});

// ---------------------------------------------------------------- Price action

test('PA_MTF opens on a break of structure that the larger timeframes agree with', () => {
  const plan = planOf(['PA_MTF']);
  const breakout = ending([...RISING, 117, 119, 121], 'H1');
  const signal = readOn(plan, breakout, others(LARGE))!;
  assert.equal(signal.side, 'BUY');
  assert.equal(signal.trigger, 'คะแนนหลาย TF +75 · ปิดผ่าน 120.3 (BOS)');

  assert.equal(readOn(plan, breakout.slice(0, -1), others(LARGE)), null); // not yet
  assert.equal(readOn(plan, breakout, others(['D1'])), null); // +35, and a BUY takes 40
  assert.ok(readOn(planOf(['PA_MTF'], { mtfBuyMin: 35 }), breakout, others(['D1'])));

  const down = readOn(plan, mirrored(breakout), upsideDown(others(LARGE)))!;
  assert.equal(down.side, 'SELL');
  assert.equal(down.trigger, 'คะแนนหลาย TF -75 · ปิดผ่าน 7079.7 (BOS)');
});

test('PA_MTF as a filter: the score, and no loss of structure', () => {
  // The price comes back into the bands, once from below the last low at 114.7 and once from above
  const plan = planOf(['BB', 'PA_MTF'], { stdDev: 1.5, period: 10 });
  const broken = ending([...RISING, 117, 119, 113, 109, 110.5], 'H1');
  const intact = ending([...RISING, 117, 119, 119.5, 114.6, 116.5], 'H1');
  const filterOn = (bars: Bar[], rest: Map<string, Bar[]>) => readOn(plan, bars, rest)?.filters[0];
  assert.deepEqual(filterOn(broken, others(LARGE)), {
    code: 'PA_MTF',
    passed: false,
    note: 'คะแนนหลาย TF +65 · เสียโครงสร้างแล้ว (CHoCH)',
  });
  assert.deepEqual(filterOn(intact, others(LARGE)), {
    code: 'PA_MTF',
    passed: true,
    note: 'คะแนนหลาย TF +65',
  });
  assert.equal(filterOn(intact, others([], LARGE))?.passed, false);
});

/** Down to 100 twice, and on the way there again */
const TO_ZONE = [
  ...quiet(50, 110),
  ...pathThrough([110, 100, 108, 100.2, 109], 5),
  ...pathThrough([109, 102], 10).slice(1),
];
const onZone = (...shapes: Shape[]) => then(barsOfCloses(TO_ZONE), ...shapes);

test('SR_ZONE opens on a candle that a zone holds up, once it is confirmed', () => {
  const pin: Shape = [101.4, 101.9, 0.1, 1.6]; // down to 99.8
  const cases: [string, Shape[], Rules, RegExp | null, number?][] = [
    ['a Pin Bar', [pin, [101.9, 102.8, 0.2, 0.2]], {}, /^Pin Bar ที่โซน 99\.7–99\.9$/, 99.8],
    ['a Pin Bar nobody follows', [pin, [101.9, 101.95, 0.2, 0.2]], {}, null],
    ['the same without waiting', [pin], { confirmBars: 0 }, /^Pin Bar/, 99.8],
    ['an Engulfing', [[102, 100.9, 0.2, 0.2], [100.8, 102.4, 0.2, 0.7], [102.4, 103, 0.2, 0.2]], {}, /^Engulfing/, 100.1],
    ['an Engulfing that is switched off', [[102, 100.9, 0.2, 0.2], [100.8, 102.4, 0.2, 0.7], [102.4, 103, 0.2, 0.2]], { engulfingAtZoneEnabled: false }, null],
    ['an Inside Bar', [[102, 100.6, 0.2, 0.4], [100.8, 101.4, 0.2, 0.2], [101.4, 102.9, 0.2, 0.2]], { insideBarEnabled: true }, /^Inside Bar/, 100.2],
    ['a Pin Bar far above the zone', [[106, 106.5, 0.1, 1.6], [106.5, 107.4, 0.2, 0.2]], {}, null],
  ];
  for (const [name, shapes, rules, trigger, stop] of cases) {
    const changed = planOf(['SR_ZONE'], { slRule: 'invalidation_atr', slBufferAtr: 0, ...rules });
    const signal = readOn(changed, onZone(...shapes));
    if (!trigger) assert.equal(signal, null, name);
    else {
      assert.equal(signal?.side, 'BUY', name);
      assert.match(signal.trigger, trigger, name);
      assert.ok(Math.abs(signal.stop! - stop!) < 1e-9, `${name}: ${signal.stop}`);
    }
    const down = readOn(changed, mirrored(onZone(...shapes)));
    assert.equal(down?.side, trigger ? 'SELL' : undefined, name);
    if (down) assert.ok(Math.abs(down.stop! - (7200 - stop!)) < 1e-9, name);
  }
});

test('SR_ZONE as a filter: the price is near the zone below it', () => {
  // The EMA opens a BUY on the way up from the zone at 100
  const path = [...quiet(50, 110), ...pathThrough([110, 100, 108, 100.2], 5), 101, 103, 105, 107, 109];
  const filterOn = (nearZoneAtr: number) => {
    const plan = planOf(['EMA', 'SR_ZONE'], { fastPeriod: 3, slowPeriod: 8, nearZoneAtr });
    const signals = [4, 3, 2, 1, 0].map((ago) => readOn(plan, barsOfCloses(path.slice(0, path.length - ago))));
    return signals.find((signal) => signal)?.filters[0];
  };
  const note = 'โซน 99.7–99.9 ห่าง 2.45 ATR';
  assert.deepEqual(filterOn(2.4), { code: 'SR_ZONE', passed: false, note });
  assert.deepEqual(filterOn(2.5), { code: 'SR_ZONE', passed: true, note });
  const nowhere = readOn(planOf(['EMA', 'SR_ZONE']), barsOfCloses([...quiet(61), 105]));
  assert.deepEqual(nowhere?.filters, [{ code: 'SR_ZONE', passed: false, note: 'ยังไม่มีโซนฝั่งนี้' }]);
});

test('CANDLE: what a pattern scores', () => {
  assert.equal(scoreOn({}), 4); // a strong pattern, a busy bar and the larger timeframes
  assert.equal(scoreOn({}, exampleBars({ volume: 1200 })), 3);
  assert.equal(scoreOn({}, exampleBars(), others([])), 3);
  // Its low is 1.03 times the ATR away from the last one
  assert.deepEqual([scoreOn({ nearZoneAtr: 1.02 }), scoreOn({ nearZoneAtr: 1.04 })], [4, 5]);
  assert.ok(readOn(planOf(['CANDLE'], { minConfidenceScore: 4 }), exampleBars(), others(LARGE)));
  assert.equal(readOn(planOf(['CANDLE'], { minConfidenceScore: 5 }), exampleBars(), others(LARGE)), null);
});

test('CANDLE: a point for a zone, one less without the gap, and the best pattern counts', () => {
  const values = { patterns: CANDLESTICK_PATTERNS.map(({ id }) => id), confirmBars: 0, minConfidenceScore: 0 };
  const read = (market: Bar[]) => readOn(planOf(['CANDLE'], values), market, others([]))?.trigger;
  // Two lows at 100 a while ago, one at 106 since, and now a long way down again
  const down = (to: number) => [
    ...quiet(50, 110),
    ...pathThrough([110, 100, 110, 100.2, 115, 106, 120], 5),
    ...pathThrough([120, to], 10).slice(1),
  ];
  const after = (to: number, ...shapes: Shape[]) => then(barsOfCloses(down(to)), ...shapes);
  const hammer = (close: number): Shape => [close - 0.5, close, 0.1, 4];
  assert.equal(read(after(104, hammer(103.6))), 'Hammer คะแนน 2'); // reaches down to 99.1
  assert.equal(read(after(107.5, hammer(107))), 'Hammer คะแนน 1'); // down to 102.5, too far above it
  assert.equal(read(after(98, hammer(94))), 'Hammer คะแนน 1'); // down to 89.5, too far below it

  const long: Shape = [104, 100, 0.3, 0.3];
  const gap = read(after(104, long, [99.5, 103, 0.3, 0.3]));
  const noGap = read(after(104, long, [99.9, 103, 0.3, 0.3]));
  assert.deepEqual([gap, noGap], ['Piercing Line คะแนน 2', 'Piercing Line คะแนน 1']);

  // The last bar is a Hammer as well: the better pattern counts, or else the longer one
  assert.equal(read(after(94, [94, 88, 0.3, 0.3], [90, 90.5, 0.1, 3])), 'Hammer คะแนน 1'); // and a Harami
  assert.equal(read(after(94, [94, 93.4, 0.3, 0.3], [93.3, 96, 0.1, 7])), 'Bullish Engulfing คะแนน 2');
  assert.equal(read(after(94, [94, 89, 0.3, 0.3], [88.5, 91.8, 0.1, 8])), 'Piercing Line คะแนน 1');
});

test('CANDLE: the bars after the pattern have to confirm it', () => {
  assert.equal(scoreOn({}, exampleBars({ confirmedBy: 3.8 })), NaN); // closes below the pattern
  const bars = exampleBars();
  assert.equal(scoreOn({}, bars.slice(0, -1)), NaN); // too early
  assert.equal(scoreOn({ confirmBars: 0 }, bars.slice(0, -1)), 4);

  const { close } = nth(bars, 1);
  const later = (shapes: Shape[]) => then(bars.slice(0, -1), ...shapes);
  const open = nth(bars, 2).close;
  const up: Shape = [open, close, 1, 1];
  assert.equal(scoreOn({ confirmBars: 2 }, later([[open, open - 1, 1, 1], up])), 4);
  assert.equal(scoreOn({ confirmBars: 2 }, later([[open, 3594, 1, 1], up])), NaN); // it was wrong by then
  assert.equal(scoreOn({ patterns: ['hammer', 'bearish_engulfing'] } as Rules), NaN); // not selected
});

test('a Doji has no direction until another bar confirms it', () => {
  const fall = barsOfCloses([...quiet(60, 120), ...pathThrough([120, 100], 10)]);
  const doji: Shape = [100, 100.05, 1.5, 1.5];
  const read = (confirmBars: number, bars: Bar[]) => {
    const plan = planOf(['CANDLE'], { patterns: ['doji'], minConfidenceScore: 0, confirmBars });
    return readOn(plan, bars, others([]))?.trigger;
  };
  assert.equal(read(0, then(fall, doji)), undefined);
  assert.equal(read(1, then(fall, doji, [100, 102, 0.2, 0.2])), 'Doji คะแนน 0');
});

test('SR_ZONE looks at the zone under the close of the candle', () => {
  // Zones at 100 and at 106. The price drops through the upper one and turns on the lower one.
  const path = [...quiet(50, 110), ...pathThrough([110, 100, 109, 100.2, 113, 106, 112, 106.2, 111], 5)];
  const pin: Shape = [103.5, 104.2, 0.1, 4.3];
  const market = then(barsOfCloses(path), [111, 107.5, 0.2, 0.2], pin, [104.2, 105, 0.2, 0.2]);
  assert.equal(readOn(planOf(['SR_ZONE']), market)?.trigger, 'Pin Bar ที่โซน 99.7–99.9');
});

test('the notes show the numbers of the chart, for a SELL as well', () => {
  const codes = ['MACD', 'EMA', 'RSI', 'STOCH', 'BB', 'ADX', 'SR_ZONE'];
  const market = [...quiet(50, 3590), ...pathThrough([3600, 3570, 3600], 7)];
  const bars = barsOfCloses(market.slice(0, 63));
  const notesOn = (seen: Bar[]) => {
    const { side, trigger, filters } = readOn(planOf(codes), seen)!;
    return [side, trigger, ...filters.map(({ note }) => note)];
  };
  assert.deepEqual(notesOn(bars), [
    'BUY',
    'MACD -1.96035 · Signal -2.37965',
    'EMA 9 3583.82 · EMA 21 3585.39',
    'RSI 56.4',
    '%K 71.0 · %D 57.0',
    'ปิด 3591.43 · กรอบ 3571.2–3601.63',
    'ADX 60.8',
    'ยังไม่มีโซนฝั่งนี้',
  ]);
  assert.deepEqual(notesOn(mirrored(bars)), [
    'SELL',
    'MACD 1.96035 · Signal 2.37965',
    'EMA 9 3616.18 · EMA 21 3614.61',
    'RSI 43.6',
    '%K 29.0 · %D 43.0',
    'ปิด 3608.57 · กรอบ 3598.37–3628.8',
    'ADX 60.8',
    'ยังไม่มีโซนฝั่งนี้',
  ]);
});

// ---------------------------------------------------------------- Opening range

/** Two days of M15 bars that stand still, but for the ones that open at these times on the second */
function dayOf(date: string, closes: Record<string, number>): Bar[] {
  const start = Date.parse(`${date}T00:00Z`) - 24 * 3_600_000;
  const path = Array.from({ length: 2 * 96 }, (_, i) => {
    const time = new Date(start + i * 15 * 60_000).toISOString();
    return (time.startsWith(date) && closes[time.slice(11, 16)]) || 100;
  });
  return barsOfCloses(path, 'M15', start);
}
/** What ORB says at the end of the bar that opens at this time */
function orbAt(date: string, time: string, bars: Bar[], values: Record<string, unknown> = {}) {
  const plan = planOf(['ORB'], { orbMinutes: 30, ...values }, 'M15');
  return evaluate(plan, new Map([['M15', bars]]), Date.parse(`${date}T${time}Z`) + 15 * 60_000);
}

test('ORB follows the clocks of London and New York through the year', () => {
  const [london, newYork] = ['ลอนดอน', 'นิวยอร์ก'];
  const days: [string, Record<string, string | null>][] = [
    // Winter: London opens at 08:00 UTC, New York at 14:30 and closes at 21:00
    ['2026-01-07', { '07:45': null, '08:15': null, '08:30': london, '14:15': london, '14:30': null, '14:45': null, '15:00': newYork, '20:45': newYork, '21:00': null }],
    // New York is on summer time, London is not yet
    ['2026-03-11', { '08:15': null, '08:30': london, '13:15': london, '13:45': null, '14:00': newYork, '19:45': newYork, '20:00': null }],
    // Summer on both sides
    ['2026-07-08', { '06:45': null, '07:15': null, '07:30': london, '13:15': london, '13:45': null, '14:00': newYork, '19:45': newYork, '20:00': null }],
  ];
  for (const [date, times] of days) {
    for (const [time, session] of Object.entries(times)) {
      const signal = orbAt(date, time, dayOf(date, { [time]: 103 }));
      const expected = session && `ปิดนอกกรอบเปิดตลาด${session} 99.7–100.3`;
      assert.equal(signal?.trigger ?? null, expected, `${date} ${time}`);
      if (signal) assert.deepEqual([signal.side, signal.stop], ['BUY', 99.7]);
    }
  }
});

test('ORB opens once in a session, unless the plan allows more', () => {
  const date = '2026-01-07';
  const bars = dayOf(date, { '08:45': 97, '09:15': 103, '09:30': 104, '15:30': 97 });
  const first = orbAt(date, '08:45', bars)!;
  assert.deepEqual([first.side, first.stop], ['SELL', 100.3]);
  assert.equal(orbAt(date, '09:15', bars), null); // London has had its break
  assert.equal(orbAt(date, '15:30', bars)?.side, 'SELL'); // New York has not

  const again = { oncePerSession: false };
  assert.equal(orbAt(date, '09:15', bars, again)?.side, 'BUY');
  assert.equal(orbAt(date, '09:30', bars, again), null); // still outside
});

test('ORB takes the opening range from all its bars, wicks included', () => {
  const date = '2026-01-07';
  const at = (close: number) => orbAt(date, '08:45', dayOf(date, { '08:00': 102, '08:15': 98, '08:45': close }));
  assert.equal(at(102.3), null); // right on the edge
  assert.equal(at(102.4)?.trigger, 'ปิดนอกกรอบเปิดตลาดลอนดอน 97.7–102.3');
  assert.equal(at(97.7), null);
  assert.deepEqual([at(97.6)?.side, at(97.6)?.stop], ['SELL', 102.3]);
});

test('ORB needs every bar of the opening range', () => {
  const date = '2026-01-07';
  const bars = dayOf(date, { '08:45': 103 });
  const without = bars.filter(({ time }) => new Date(time).toISOString().slice(0, 16) !== `${date}T08:15`);
  assert.ok(orbAt(date, '08:45', bars));
  assert.equal(orbAt(date, '08:45', without), null);
});

// ---------------------------------------------------------------- Every trigger

test('the library says which indicators can open', () => {
  const opening = KNOWLEDGE_INDICATOR_LIBRARY.filter(({ opens }) => opens).map(({ code }) => code);
  assert.deepEqual([...opening].sort(), [...TRIGGER_CODES].sort());
});

test('a SELL is a BUY upside down, for every trigger that reads the chart', () => {
  // Without the four patterns that lose a point for a missing gap on one side only
  const patterns = CANDLESTICK_PATTERNS.map(({ id }) => id).filter(
    (id) => !/hammer|hanging|shooting/.test(id)
  );
  const loose = { patterns, minConfidenceScore: 1, mtfBuyMin: 5, mtfSellMax: -5, insideBarEnabled: true };
  const passing = ({ filters }: Signal) => filters.map(({ passed }) => passed);
  const seen = new Set<string>();
  for (const trigger of ['CANDLE', 'PA_MTF', 'SR_ZONE', 'ORB']) {
    const timeframe = trigger === 'ORB' ? 'M15' : 'H1';
    const filters = ['EMA', 'SR_ZONE', 'PA_MTF', 'RSI'].filter((code) => code !== trigger);
    const plan = planOf([trigger, ...filters], loose, timeframe);
    for (const seed of [51, 61, 71]) {
      const candles = new Map(
        timeframesOf(plan).map((tf, i) => [tf, randomBars(200, seed + i, tf, startOf(200, tf))])
      );
      const opposite = upsideDown(candles);
      for (const bar of candles.get(timeframe)!.slice(60)) {
        const signal = evaluate(plan, candles, closesAt(bar, timeframe));
        const other = evaluate(plan, opposite, closesAt(bar, timeframe));
        if (!signal || !other) {
          assert.equal(signal, other);
          continue;
        }
        assert.equal(other.side, signal.side === 'BUY' ? 'SELL' : 'BUY');
        assert.deepEqual(passing(other), passing(signal));
        assert.ok(signal.stop === other.stop || Math.abs(other.stop! + signal.stop! - 7200) < 1e-6);
        seen.add(`${trigger} ${signal.side}`);
      }
    }
  }
  assert.equal(seen.size, 8, [...seen].join(', '));
});

// ---------------------------------------------------------------- The stop loss, and what evaluate() refuses

test('where each rule puts the stop loss', () => {
  const bars = exampleBars();
  const stopOf = (codes: string[], values: Rules & Record<string, unknown>, market = bars) =>
    readOn(planOf(codes, values), market, others(LARGE))?.stop;
  const near = (actual: number | null | undefined, expected: number) =>
    assert.ok(Math.abs(actual! - expected) < 0.005, `${actual}, not ${expected}`);
  const atr = nth(chartOf(bars, 14).atr, 1);
  near(atr, 8.04);
  near(stopOf(['CANDLE'], { slRule: 'invalidation_atr' }), 3594.66 - 0.3 * atr);
  near(stopOf(['CANDLE'], { slRule: 'invalidation_atr', slBufferAtr: 0 }), 3594.66);
  near(stopOf(['CANDLE'], { slRule: 'swing_hl' }), 3603.09 - 0.3 * atr); // the last low so far
  near(stopOf(['CANDLE', 'ATR'], { slRule: 'atr_multiple', multiplier: 2 }), 3606.96 - 2 * atr);
  const quick = nth(chartOf(bars, 7).atr, 1);
  near(stopOf(['CANDLE', 'ATR'], { slRule: 'atr_multiple', period: 7 }), 3606.96 - 1.8 * quick);
  // A market without a low so far
  assert.equal(stopOf(['EMA'], { slRule: 'swing_hl' }, barsOfCloses([...Array(60).fill(100), 105])), null);
});

test('only bars that have closed count, on every timeframe', () => {
  const plan = planOf(['CANDLE'], { slRule: 'invalidation_atr' });
  const candles = new Map([...others(LARGE), ['H1', exampleBars()]]);
  const signal = evaluate(plan, candles, END);
  const wild = new Map(
    [...candles].map(([tf, bars]) => {
      const open = barsOf([[5000, 1000, 500, 500, 1e6]], tf, closesAt(nth(bars, 1), tf));
      return [tf, [...bars, ...open]];
    })
  );
  assert.ok(signal);
  assert.deepEqual(evaluate(plan, wild, END), signal);
  assert.equal(evaluate(plan, candles, END - 1), null); // a moment before the bar closes
});

test('the timeframes that a plan needs', () => {
  assert.deepEqual(timeframesOf(planOf(['EMA', 'SR_ZONE', 'ADX'])), ['H1']);
  assert.deepEqual(timeframesOf(planOf(['EMA', 'PA_MTF'])), ['H1', 'MN', 'W1', 'D1', 'H4', 'M15', 'M5']);
  const scalping = planOf(['CANDLE'], { mtfProfile: 'scalping' }, 'M15');
  assert.deepEqual(timeframesOf(scalping), ['M15', 'D1', 'H4', 'H1', 'M5']);
  const off = planOf(['EMA', 'PA_MTF']);
  off.indicators[1].enabled = false;
  assert.deepEqual(timeframesOf(off), ['H1']);
});

test('a plan that cannot trade and bars that are missing are errors, not silence', () => {
  const bars = barsOfCloses([...quiet(61), 105]);
  const old = planOf(['EMA']);
  delete old.cockpit.trigger;
  assert.throws(() => readOn(old, bars), /ยังไม่ได้เลือกตัวจับจังหวะ/);
  assert.throws(() => readOn(planOf(['EMA', 'PA_MTF']), bars), /No bars of MN/);
  assert.throws(() => readOn(planOf(['EMA']), bars.slice(-49)), /Only 49 bars of H1/);
});

test('an indicator that is switched off has no say', () => {
  const plan = planOf(['EMA', 'SR_ZONE', 'ATR']);
  const bars = barsOfCloses([...quiet(61), 105]);
  assert.deepEqual(readOn(plan, bars)?.filters.map(({ code }) => code), ['SR_ZONE']);
  assert.equal(readOn(plan, bars)?.passed, false);
  plan.indicators[1].enabled = false;
  assert.deepEqual(readOn(plan, bars)?.filters, []);
  assert.equal(readOn(plan, bars)?.passed, true);
});
