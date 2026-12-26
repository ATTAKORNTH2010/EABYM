/** Made-up prices. Needs no database: npm run strategy:test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDefaultCockpitPreset } from '../../src/data/knowledgeLibrary.js';
import { DEFAULT_RISK_GUARD } from '../../src/data/riskGuard.js';
import { type Market, type Order, orderFor } from './order.js';

const gold: Market = {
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
const gate = createDefaultCockpitPreset().dayTraderGate;
const buy = { side: 'BUY', stop: 3592.248 } as const;

const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.005, `${actual}, not ${expected}`);
function opened(result: ReturnType<typeof orderFor>): Order {
  assert.ok('lot' in result, JSON.stringify(result));
  return result;
}
const refusal = (result: ReturnType<typeof orderFor>) => ('refusal' in result ? result.refusal : '');

test('the example of the proposal', () => {
  const order = opened(orderFor(buy, gold, 3000, guard, gate));
  assert.deepEqual(
    [order.side, order.entry, order.stopLoss, order.takeProfit, order.lot],
    ['BUY', 3607.16, 3592.25, 3629.53, 0.02]
  );
  close(order.loss, 29.82);
  close(order.gain, 44.74);
  assert.match(refusal(orderFor(buy, gold, 1000, guard, gate)), /0\.01 lot .* 1% .* 1,491$/);
  assert.equal(opened(orderFor(buy, gold, 1491, guard, gate)).lot, 0.01);
});

test('a SELL opens at the bid and leaves room for the spread above it', () => {
  const order = opened(orderFor({ side: 'SELL', stop: 3621.6 }, gold, 3000, guard, gate));
  assert.deepEqual(
    [order.entry, order.stopLoss, order.takeProfit, order.lot],
    [3606.96, 3621.8, 3584.7, 0.02]
  );
  close(order.loss, 29.68);
  close(order.gain, 44.52);
});

test('the reward never falls short of the plan by rounding', () => {
  for (let stop = 3590; stop < 3600; stop += 0.037) {
    for (const minRewardRisk of [1, 1.5, 1.7, 2.3]) {
      const at = { ...guard, minRewardRisk };
      const long = opened(orderFor({ side: 'BUY', stop }, gold, 1e6, at, gate));
      const above = 2 * gold.bid - stop;
      const short = opened(orderFor({ side: 'SELL', stop: above }, gold, 1e6, at, gate));
      for (const { entry, stopLoss, takeProfit } of [long, short]) {
        const reward = Math.abs(takeProfit - entry);
        const wanted = minRewardRisk * Math.abs(entry - stopLoss);
        assert.ok(reward > wanted - 1e-6 && reward < wanted + 0.01, `${reward}, not ${wanted}`);
      }
    }
  }
});

test('the lot is what the risk allows, rounded down', () => {
  const lotAt = (equity: number, market: Partial<Market> = {}, change: object = {}) =>
    opened(orderFor(buy, { ...gold, ...market }, equity, { ...guard, ...change }, gate)).lot;
  assert.equal(lotAt(1491 * 7), 0.07); // exactly seven steps
  assert.equal(lotAt(1491 * 7 - 1), 0.06);
  assert.equal(lotAt(100_000, { lotStep: 0.1, minLot: 0.1 }), 0.6);
  assert.equal(lotAt(10_000_000, { maxLot: 50 }), 50);
  assert.equal(lotAt(1000, {}, { lotMode: 'fixed', fixedLot: 0.15 }), 0.15);
  // A commission of 7 a lot, and an account in cents, where everything is worth 100 times as much
  assert.equal(lotAt(1498, { commissionPerLot: 7 }), 0.01);
  assert.match(refusal(orderFor(buy, { ...gold, commissionPerLot: 7 }, 1497, guard, gate)), /1,498$/);
  assert.equal(lotAt(300_000, { quoteRate: 100 }), 0.02);
});

test('the commission takes from both ends', () => {
  const order = opened(orderFor(buy, { ...gold, commissionPerLot: 7 }, 3000, guard, gate));
  assert.equal(order.lot, 0.02);
  close(order.loss, 29.96); // 29.82 + 0.14
  close(order.gain, 44.6); // 44.74 - 0.14
});

test('a small account opens the smallest lot only where the plan allows it', () => {
  const loose = { ...gate, rejectMinLotOversize: false };
  const order = opened(orderFor(buy, gold, 500, guard, loose));
  assert.equal(order.lot, 0.01);
  close(order.loss, 14.91); // about 3% of the account, not 1%
  const fixed = { ...guard, lotMode: 'fixed', fixedLot: 0.05 } as const;
  assert.match(refusal(orderFor(buy, { ...gold, minLot: 0.1 }, 1e6, fixed, loose)), /0\.05 .* 0\.1 /);
});

test('an order that would not be the one of the plan is refused', () => {
  const tries: [string, Parameters<typeof orderFor>[0], Partial<Market>, RegExp][] = [
    ['no price for the stop', { side: 'BUY', stop: null }, {}, /หาจุดวาง SL/],
    ['the price is past the stop', { side: 'BUY', stop: 3607.2 }, {}, /ผ่านจุดวาง SL/],
    ['the same for a SELL', { side: 'SELL', stop: 3606.7 }, {}, /ผ่านจุดวาง SL/],
    ['a wide spread', buy, { ask: 3607.5 }, /กว้าง 3 เท่าของปกติ เกินเพดาน 2\.5 เท่า/],
    ['a tight stop', { side: 'BUY', stop: 3606.8 }, {}, /SL ห่าง 0\.36 แคบกว่า 2 เท่า/],
  ];
  for (const [name, signal, market, reason] of tries) {
    assert.match(refusal(orderFor(signal, { ...gold, ...market }, 1e6, guard, gate)), reason, name);
  }
});

test('an account without a usual spread can still trade', () => {
  const zero = { ...gold, usualSpread: 0, ask: gold.bid + 0.02 };
  assert.equal(opened(orderFor(buy, zero, 1e5, guard, gate)).side, 'BUY');
});

test('prices with five decimals', () => {
  const euro = { ...gold, bid: 1.08412, ask: 1.0842, usualSpread: 0.00008, digits: 5, contractSize: 100_000 };
  const order = opened(orderFor({ side: 'BUY', stop: 1.081204 }, euro, 5000, guard, gate));
  assert.deepEqual([order.stopLoss, order.takeProfit, order.lot], [1.0812, 1.0887, 0.16]);
  close(order.loss, 48);
});
