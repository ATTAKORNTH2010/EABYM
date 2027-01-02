/** What keeps a plan from opening orders, and that any other plan can be read. No database needed. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createDefaultCockpitPreset,
  instantiateIndicatorFromTemplate,
  planProblems,
  SL_RULE_OPTIONS,
  templateOf,
  TRIGGER_CODES,
} from '../../src/data/knowledgeLibrary.js';
import { MASTER_PLANS } from '../../src/data/mockData.js';
import type { SlRule, TriggerCode } from '../../src/types/trading.js';
import { closesAt, nth } from './chart.js';
import { randomBars } from './sample-bars.js';
import { evaluate, type Strategy, timeframesOf } from './signal.js';

function planOf(trigger: TriggerCode, codes: string[], slRule: SlRule = 'swing_hl', timeframe = 'H1') {
  const indicators = codes.map((code) => instantiateIndicatorFromTemplate(templateOf(code)!));
  const cockpit = createDefaultCockpitPreset({ trigger, slRule });
  return { timeframe, indicators, cockpit } as Strategy;
}
const setTo = (plan: Strategy, code: string, key: string, value: number) => {
  plan.indicators.find((each) => each.code === code)!.params.find((each) => each.key === key)!.value = value;
};

test('the sample plans can trade', () => {
  for (const { name, timeframe, indicators, cockpit } of MASTER_PLANS) {
    assert.deepEqual(planProblems({ timeframe, indicators, cockpit: cockpit! }), [], name);
  }
});

test('each problem is found, with where to fix it', () => {
  const cases: [string, Strategy, ((plan: Strategy) => void) | null, RegExp | null][] = [
    ['nothing wrong', planOf('EMA', ['EMA', 'RSI', 'ATR']), null, null],
    ['no trigger', planOf('EMA', ['EMA']), ({ cockpit }) => delete cockpit.trigger, /ยังไม่ได้เลือก.*BAY 04/],
    ['the trigger is off', planOf('EMA', ['EMA']), ({ indicators }) => (indicators[0].enabled = false), /EMA ปิดอยู่.*BAY 04/],
    ['the trigger is not in the plan', planOf('EMA', ['RSI']), null, /EMA ปิดอยู่หรือไม่ได้อยู่ใน Plan/],
    ['an indicator nobody knows', planOf('EMA', ['EMA', 'RSI']), ({ indicators }) => (indicators[1].code = 'VWAP'), /คำนวณ VWAP ไม่ได้/],
    ['the same, but off', planOf('EMA', ['EMA', 'RSI']), ({ indicators }) => Object.assign(indicators[1], { code: 'VWAP', enabled: false }), null],
    ['a value that is missing', planOf('EMA', ['EMA', 'RSI']), ({ indicators }) => indicators[1].params.pop(), /RSI ไม่มีค่า/],
    ['a trigger as a filter', planOf('EMA', ['EMA', 'CANDLE']), null, /CANDLE ใช้เป็นตัวกรองไม่ได้/],
    ['EMA the wrong way round', planOf('EMA', ['EMA']), (plan) => setTo(plan, 'EMA', 'fastPeriod', 21), /EMA: เส้นเร็ว/],
    ['MACD the wrong way round', planOf('EMA', ['EMA', 'MACD']), (plan) => setTo(plan, 'MACD', 'slow', 12), /MACD: Fast EMA/],
    ['ADX and ADX_MAX that never agree', planOf('EMA', ['EMA', 'ADX', 'ADX_MAX']), (plan) => setTo(plan, 'ADX', 'minThreshold', 26), /ADX: ขั้นต่ำสูงกว่า/],
    ['the same, over another period', planOf('EMA', ['EMA', 'ADX', 'ADX_MAX']), (plan) => (setTo(plan, 'ADX', 'minThreshold', 26), setTo(plan, 'ADX', 'period', 7)), null],
    ['no candlestick pattern', planOf('CANDLE', ['CANDLE']), ({ cockpit }) => (cockpit.candlestick.patterns = []), /BAY 02/],
    ['no candle for the zones', planOf('SR_ZONE', ['SR_ZONE']), ({ cockpit }) => Object.assign(cockpit.priceAction, { pinBarEnabled: false, engulfingAtZoneEnabled: false }), /BAY 03/],
    ['ORB on a large timeframe', planOf('ORB', ['ORB'], 'opposite_range'), null, /M5 และ M15 เท่านั้น \(BAY 01\)/],
    ['ORB that ends inside a bar', planOf('ORB', ['ORB'], 'opposite_range', 'M15'), (plan) => setTo(plan, 'ORB', 'orbMinutes', 20), /หารด้วย 15/],
    ['the same on M5', planOf('ORB', ['ORB'], 'opposite_range', 'M5'), (plan) => setTo(plan, 'ORB', 'orbMinutes', 20), null],
    ['a stop loss without a candle', planOf('EMA', ['EMA'], 'invalidation_atr'), null, /EMA ไม่ได้ \(BAY 05\)/],
    ['a stop loss without a range', planOf('CANDLE', ['CANDLE'], 'opposite_range'), null, /CANDLE ไม่ได้ \(BAY 05\)/],
    ['a stop loss without the ATR', planOf('EMA', ['EMA'], 'atr_multiple'), null, /ต้องเปิด ATR/],
  ];
  for (const [name, plan, change, problem] of cases) {
    change?.(plan);
    const problems = planProblems(plan);
    assert.equal(problems.length, problem ? 1 : 0, `${name}: ${problems.join(' | ')}`);
    if (problem) assert.match(problems[0], problem, name);
  }
});

test('a plan without problems can always be read', () => {
  const filters = ['PA_MTF', 'SR_ZONE', 'EMA', 'MACD', 'RSI', 'STOCH', 'BB', 'ADX', 'ADX_MAX', 'ATR'];
  const markets = new Map(
    ['MN', 'W1', 'D1', 'H4', 'H1', 'M15', 'M5'].map((tf, i) => [tf, randomBars(200, 81 + i, tf)])
  );
  let plans = 0;
  for (const trigger of TRIGGER_CODES) {
    for (const { id } of SL_RULE_OPTIONS) {
      for (const timeframe of ['M5', 'M15', 'H1', 'H4']) {
        const plan = planOf(trigger, [...new Set([trigger, ...filters])], id, timeframe);
        if (planProblems(plan).length > 0) continue;
        plans += 1;
        const bars = markets.get(timeframe)!;
        // The markets start at the same time, so only the small timeframes have closed bars by then
        const until = Math.max(...timeframesOf(plan).map((tf) => closesAt(nth(markets.get(tf)!, 1), tf)));
        const signal = evaluate(plan, markets, until);
        if (signal) assert.equal(signal.closedAt, closesAt(nth(bars, 1), timeframe));
      }
    }
  }
  assert.equal(plans, 2 * 4 * 3 + 6 * 4 * 2 + 2 * 3);
});
