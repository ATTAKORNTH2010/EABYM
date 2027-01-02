/**
 * Reads a plan on bars that have closed: does its trigger fire on the last one, do all its filters
 * agree, and where does the stop loss go. The rules say when to BUY. A SELL is the same thing on
 * the chart upside down.
 */
import {
  CANDLESTICK_PATTERNS,
  MTF_PROFILES,
  planProblems,
} from '../../src/data/knowledgeLibrary.js';
import type { PlanInput } from '../../src/types/api.js';
import type { SlRule } from '../../src/types/trading.js';
import { type Candle, candlesOf, insideBarOf, zoneCandlesOf, type ZoneCandle } from './candles.js';
import {
  adx,
  type Bar,
  before,
  bollinger,
  type Chart,
  chartOf,
  closesAt,
  ema,
  flipped,
  macd,
  mean,
  nth,
  rsi,
  type Side,
  stochastic,
} from './chart.js';
import { openingRangeBreak } from './opening-range.js';
import { structureOf, supportFor, swingsOf, trendOf, type Zone } from './structure.js';

export type Strategy = Pick<PlanInput, 'timeframe' | 'indicators' | 'cockpit'>;

export interface Signal {
  side: Side;
  /** When the bar closed that it was read from */
  closedAt: number;
  /** What the trigger saw */
  trigger: string;
  filters: { code: string; passed: boolean; note: string }[];
  /** Every filter agrees */
  passed: boolean;
  /** The stop loss on the chart, which shows bids. Nothing if the rule finds no price for it. */
  stop: number | null;
}

/** The market from one side, turned so that every rule can look for a BUY */
interface View {
  plan: Strategy;
  side: Side;
  chart: Chart;
  closes: number[];
  structure: ReturnType<typeof structureOf>;
  /** How far the timeframes agree with this side, -100 to 100, and how far they have to */
  mtf: number;
  mtfMin: number;
  valueOf(code: string, key: string): number;
  /** For the notes, the right way up again */
  price(value: number): string;
  range(bottom: number, top: number): string;
  percent(value: number): string;
}

interface Reading {
  /** As the trigger: BUY on this very bar */
  opens?: boolean;
  /** As a filter: nothing against a BUY */
  passes?: boolean;
  note: string;
  /** Below this price the reason to open is gone, which is where a stop loss can go */
  wrongBelow?: number;
}

const USUAL_ATR = 14; // the period where a plan does not have an ATR of its own
/** Every rule can look back this far. The averages want many more, as chart.ts says. */
const FEWEST_BARS = 50;

/** From zero or below to above it, on the last bar */
const crossesUp = (values: number[]) => nth(values, 2) <= 0 && nth(values, 1) > 0;
const minus = (a: number[], b: number[]) => a.map((value, i) => value - b[i]);

/** The bars since the candle: the last one confirms it, and none of them proves it wrong */
const isConfirmed = ({ confirmedAbove, wrongBelow }: Candle | ZoneCandle, since: Bar[]) =>
  since.length === 0 ||
  (nth(since, 1).close > confirmedAbove && since.every(({ close }) => close >= wrongBelow));

const patternOf = (id: string) => CANDLESTICK_PATTERNS.find((pattern) => pattern.id === id)!;

// ---------------------------------------------------------------- One rule for each indicator

const READINGS: Record<string, (view: View) => Reading> = {
  CANDLE({ side, chart, plan: { cockpit }, mtf, mtfMin }) {
    const { candlestick: rules, priceAction } = cockpit;
    const then = before(chart, rules.confirmBars);
    const since = chart.bars.slice(then.bars.length);
    const { zones, low: lastLow } = structureOf(then, priceAction);
    const near = priceAction.nearZoneAtr * nth(then.atr, 1);
    const usualVolume = mean(then.bars.slice(-21, -1).map((bar) => bar.volume));
    const isBusy = nth(then.bars, 1).volume > rules.volMult * usualVolume;

    const scoreOf = ({ id, low, lacksGap }: Candle) => {
      const rating = { Buy: 1, Sell: 1, 'Strong Buy': 2, 'Strong Sell': 2 }[patternOf(id).rating];
      const isNear =
        zones.some(({ bottom, top }) => low >= bottom - near && low <= top + near) ||
        (lastLow !== undefined && Math.abs(low - lastLow.price) <= near);
      const extras = [isNear, isBusy, mtf >= mtfMin].filter(Boolean).length;
      return (rating ?? 0) + extras - (lacksGap ? 1 : 0);
    };
    const [best] = candlesOf(then, side, rules)
      // A Doji has no direction until another bar gives it one
      .filter(({ id }) => rules.patterns.includes(id) && (id !== 'doji' || since.length > 0))
      .filter((candle) => isConfirmed(candle, since))
      .map((candle) => ({ ...candle, score: scoreOf(candle) }))
      .sort((a, b) => b.score - a.score || b.bars - a.bars);
    if (!best) return { note: 'ไม่มีรูปแบบแท่งเทียน' };
    return {
      opens: best.score >= rules.minConfidenceScore,
      note: `${patternOf(best.id).name} คะแนน ${best.score}`,
      wrongBelow: best.wrongBelow,
    };
  },

  PA_MTF({ side, structure: { breaksOut, isBroken, high }, mtf, mtfMin, price }) {
    const passes = mtf >= mtfMin && !isBroken;
    const score = side === 'BUY' ? mtf : -mtf;
    const notes = [`คะแนนหลาย TF ${score > 0 ? '+' : ''}${score}`];
    if (breaksOut && high) notes.push(`ปิดผ่าน ${price(high.price)} (BOS)`);
    if (isBroken) notes.push('เสียโครงสร้างแล้ว (CHoCH)');
    return { opens: breaksOut && passes, passes, note: notes.join(' · ') };
  },

  SR_ZONE({ side, chart, structure, plan: { cockpit }, range }) {
    const { candlestick, priceAction } = cockpit;
    const named = ({ bottom, top }: Zone) => `โซน ${range(bottom, top)}`;

    /** The candles that ended some bars ago on a zone, and were confirmed since */
    const candlesAt = (count: number, find: (then: Chart) => ZoneCandle[]) => {
      const then = before(chart, count);
      const since = chart.bars.slice(then.bars.length);
      const zone = supportFor(nth(then.bars, 1).close, structureOf(then, priceAction).zones);
      if (!zone) return [];
      const reach = zone.top + priceAction.nearZoneAtr * nth(then.atr, 1);
      return find(then)
        .filter((candle) => candle.wrongBelow <= reach && isConfirmed(candle, since))
        .map(({ name, wrongBelow }) => ({ note: `${name} ที่${named(zone)}`, wrongBelow }));
    };
    const [candle] = [
      ...candlesAt(candlestick.confirmBars, (then) => zoneCandlesOf(then, side, cockpit)),
      ...candlesAt(1, (then) => insideBarOf(then, cockpit)),
    ];

    const { close } = nth(chart.bars, 1);
    const zone = supportFor(close, structure.zones);
    const away = zone ? Math.max(close - zone.top, 0) / nth(chart.atr, 1) : Infinity;
    const note = zone ? `${named(zone)} ห่าง ${away.toFixed(2)} ATR` : 'ยังไม่มีโซนฝั่งนี้';
    return {
      opens: candle !== undefined,
      passes: away <= priceAction.nearZoneAtr,
      note: candle?.note ?? note,
      wrongBelow: candle?.wrongBelow,
    };
  },

  ORB({ chart, plan: { timeframe, cockpit }, valueOf, range }) {
    const broken = openingRangeBreak(
      chart.bars,
      timeframe,
      valueOf('ORB', 'orbMinutes'),
      cockpit.dayTraderGate.oncePerSession
    );
    if (!broken) return { note: 'ยังไม่มีแท่งปิดนอกกรอบเปิดตลาด' };
    const { session, high, low } = broken;
    return {
      opens: true,
      note: `ปิดนอกกรอบเปิดตลาด${session} ${range(low, high)}`,
      wrongBelow: low,
    };
  },

  EMA({ closes, valueOf, price }) {
    const [fastPeriod, slowPeriod] = [valueOf('EMA', 'fastPeriod'), valueOf('EMA', 'slowPeriod')];
    const [fast, slow] = [ema(closes, fastPeriod), ema(closes, slowPeriod)];
    const lead = minus(fast, slow);
    return {
      opens: crossesUp(lead),
      passes: nth(lead, 1) > 0,
      note: `EMA ${fastPeriod} ${price(nth(fast, 1))} · EMA ${slowPeriod} ${price(nth(slow, 1))}`,
    };
  },

  MACD({ closes, valueOf, price }) {
    const { line, signal } = macd(
      closes,
      valueOf('MACD', 'fast'),
      valueOf('MACD', 'slow'),
      valueOf('MACD', 'signal')
    );
    const lead = minus(line, signal);
    return {
      opens: crossesUp(lead),
      passes: nth(lead, 1) > 0,
      note: `MACD ${price(nth(line, 1))} · Signal ${price(nth(signal, 1))}`,
    };
  },

  RSI({ side, closes, valueOf, percent }) {
    const [low, high] = [valueOf('RSI', 'oversold'), valueOf('RSI', 'overbought')];
    const [oversold, overbought] = side === 'BUY' ? [low, high] : [100 - high, 100 - low];
    const values = rsi(closes, valueOf('RSI', 'period'));
    const now = nth(values, 1);
    return {
      opens: nth(values, 2) <= oversold && now > oversold,
      passes: now < overbought,
      note: `RSI ${percent(now)}`,
    };
  },

  STOCH({ chart, valueOf, percent }) {
    const dPeriod = valueOf('STOCH', 'dPeriod');
    // %K from the last bar back, just enough for %D on the last two bars
    const k = Array.from({ length: dPeriod + 1 }, (_, count) =>
      stochastic(before(chart, count).bars, valueOf('STOCH', 'kPeriod'))
    );
    const [now, last] = [mean(k.slice(0, dPeriod)), mean(k.slice(1))];
    return {
      opens: k[1] <= last && k[0] > now && k[0] < 20,
      passes: k[0] > now,
      note: `%K ${percent(k[0])} · %D ${percent(now)}`,
    };
  },

  BB({ closes, valueOf, price, range }) {
    const [period, deviations] = [valueOf('BB', 'period'), valueOf('BB', 'stdDev')];
    const last = bollinger(closes.slice(0, -1), period, deviations);
    const now = bollinger(closes, period, deviations);
    const close = nth(closes, 1);
    return {
      opens: nth(closes, 2) < last.lower && close >= now.lower,
      passes: close <= now.upper,
      note: `ปิด ${price(close)} · กรอบ ${range(now.lower, now.upper)}`,
    };
  },

  ADX({ chart, valueOf }) {
    const strength = adx(chart.bars, valueOf('ADX', 'period'));
    return {
      passes: strength >= valueOf('ADX', 'minThreshold'),
      note: `ADX ${strength.toFixed(1)}`,
    };
  },

  ADX_MAX({ chart, valueOf }) {
    const strength = adx(chart.bars, valueOf('ADX_MAX', 'period'));
    return {
      passes: strength <= valueOf('ADX_MAX', 'maxThreshold'),
      note: `ADX ${strength.toFixed(1)}`,
    };
  },
};

// ---------------------------------------------------------------- The plan as a whole

/** What each timeframe says about the direction of the market, for the rules that ask for it */
function weightsOf({ indicators, cockpit: { trigger, priceAction } }: Strategy) {
  const isAsked = indicators.some(({ code, enabled }) => enabled && code === 'PA_MTF');
  return trigger === 'CANDLE' || isAsked ? MTF_PROFILES[priceAction.mtfProfile].weights : [];
}

/** The timeframes that evaluate() needs the bars of */
export const timeframesOf = (plan: Strategy): string[] => [
  ...new Set([plan.timeframe, ...weightsOf(plan).map(({ tf }) => tf)]),
];

/**
 * The signal on the last bar that has closed by a moment, if there is one. Nothing is remembered
 * from one bar to the next. Throws when the plan cannot trade or bars are missing.
 */
export function evaluate(plan: Strategy, candles: Map<string, Bar[]>, until: number): Signal | null {
  const [problem] = planProblems(plan);
  if (problem) throw new Error(problem);
  const { timeframe, indicators, cockpit } = plan;
  const { candlestick, priceAction, dayTraderGate } = cockpit;
  const trigger = cockpit.trigger!;

  const valueOf = (code: string, key: string) =>
    indicators
      .find((indicator) => indicator.enabled && indicator.code === code)
      ?.params.find((param) => param.key === key)?.value ?? NaN;
  const charts = new Map(
    timeframesOf(plan).map((tf) => {
      const closed = candles.get(tf)?.filter((bar) => closesAt(bar, tf) <= until);
      if (!closed) throw new Error(`No bars of ${tf}`);
      return [tf, chartOf(closed, valueOf('ATR', 'period') || USUAL_ATR)];
    })
  );
  const chart = charts.get(timeframe)!;
  if (chart.bars.length < FEWEST_BARS) throw new Error(`Only ${chart.bars.length} bars of ${timeframe}`);
  const atr = nth(chart.atr, 1);
  const direction = weightsOf(plan).reduce((sum, { tf, weight }) => {
    const swings = swingsOf(charts.get(tf)!, priceAction);
    return sum + weight * trendOf(swings, priceAction);
  }, 0);

  const viewFrom = (side: Side): View => {
    const isBuy = side === 'BUY';
    const seen = isBuy ? chart : flipped(chart);
    const price = (value: number) => String(Number((isBuy ? value : -value).toPrecision(6)));
    return {
      plan,
      side,
      chart: seen,
      closes: seen.bars.map((bar) => bar.close),
      structure: structureOf(seen, priceAction),
      mtf: isBuy ? direction : -direction,
      mtfMin: isBuy ? priceAction.mtfBuyMin : -priceAction.mtfSellMax,
      valueOf,
      price,
      range: (bottom, top) => (isBuy ? [bottom, top] : [top, bottom]).map(price).join('–'),
      percent: (value) => (isBuy ? value : 100 - value).toFixed(1),
    };
  };
  const found = [viewFrom('BUY'), viewFrom('SELL')]
    .map((view) => ({ view, reading: READINGS[trigger](view) }))
    .filter(({ reading }) => reading.opens);
  if (found.length !== 1) return null; // both at once say nothing
  const [{ view, reading }] = found;

  const filters = indicators
    .filter(({ code, enabled }) => enabled && code !== trigger && code !== 'ATR')
    .map(({ code }) => {
      const { passes = false, note } = READINGS[code](view);
      return { code, passed: passes, note };
    });
  const buffer = candlestick.slBufferAtr * atr;
  const stops: Record<SlRule, number> = {
    invalidation_atr: (reading.wrongBelow ?? NaN) - buffer,
    swing_hl: (view.structure.low?.price ?? NaN) - buffer,
    opposite_range: reading.wrongBelow ?? NaN,
    atr_multiple: nth(view.closes, 1) - valueOf('ATR', 'multiplier') * atr,
  };
  const stop = stops[dayTraderGate.slRule];
  return {
    side: view.side,
    closedAt: closesAt(nth(chart.bars, 1), timeframe),
    trigger: reading.note,
    filters,
    passed: filters.every(({ passed }) => passed),
    stop: Number.isNaN(stop) ? null : view.side === 'BUY' ? stop : -stop,
  };
}
