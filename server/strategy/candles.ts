/**
 * Candlestick patterns: KnowledgeBase.md A3 to A8. Only the ones that rise are written down. For a
 * SELL the chart comes in upside down, where a Shooting Star is a Hammer.
 */
import type { CandlestickRuleConfig, PlanCockpitPreset } from '../../src/types/trading.js';
import { type Bar, type Chart, ema, mean, nth, type Side } from './chart.js';

// What the knowledge base recommends and a plan does not set
const AVERAGE_BARS = 10;
const TREND_BARS = 10;
const DOJI_BODY = 0.1;
const SMALL_BODY = 0.3;
const LONG_BODY = 1.2;
const OTHER_WICK = 0.1;

export interface Candle {
  /** As in CANDLESTICK_PATTERNS */
  id: string;
  bars: 1 | 2 | 3;
  /** A close above this confirms it */
  confirmedAbove: number;
  /** A close below this proves it wrong */
  wrongBelow: number;
  /** Its lowest price */
  low: number;
  /** It lacks the gap of the textbooks, which markets that never close seldom have */
  lacksGap: boolean;
}

/** A bar with the parts that the rules measure */
const measured = ({ open, high, low, close }: Bar) => {
  const [top, bottom] = [Math.max(open, close), Math.min(open, close)];
  return {
    open,
    high,
    low,
    close,
    top,
    bottom,
    range: high - low,
    body: top - bottom,
    upperWick: high - top,
    lowerWick: bottom - low,
    green: close > open,
    red: close < open,
  };
};
type Measured = ReturnType<typeof measured>;

const isLongWick = (wick: number, { body, range }: Measured, rules: CandlestickRuleConfig) =>
  wick >= rules.shadowBodyMult * body && wick >= (rules.shadowRangePct / 100) * range;

function hasHammerShape({ bars, atr }: Chart, rules: CandlestickRuleConfig): boolean {
  const bar = measured(nth(bars, 1));
  return (
    bar.range >= rules.minRangeAtr * nth(atr, 1) &&
    bar.body <= SMALL_BODY * bar.range &&
    isLongWick(bar.lowerWick, bar, rules) &&
    bar.upperWick <= OTHER_WICK * bar.range
  );
}

/** Every pattern that ends with the last bar of the chart */
export function candlesOf(chart: Chart, side: Side, rules: CandlestickRuleConfig): Candle[] {
  const [b1, b2, b3] = [1, 2, 3].map((n) => measured(nth(chart.bars, n)));
  const atr = nth(chart.atr, 1);
  const closes = chart.bars.map((bar) => bar.close);
  const trendLine = ema(closes, rules.trendEmaPeriod);
  const tolerance = rules.gapTolAtr * atr;

  /** How the price moved before a pattern of this many bars: 1 up, -1 down, 0 neither */
  const trendBefore = (count: number) => {
    const close = nth(closes, count + 1);
    const move = close - nth(closes, count + TREND_BARS);
    const isMove = Math.abs(move) >= rules.trendMinAtr * atr;
    const agrees = Math.sign(move) === Math.sign(close - nth(trendLine, count + 1));
    return isMove && agrees ? Math.sign(move) : 0;
  };
  const usualBody = (count: number) =>
    mean(chart.bars.slice(0, -count).slice(-AVERAGE_BARS).map((bar) => measured(bar).body));
  const isLong = (bar: Measured, count: number) =>
    bar.body >= LONG_BODY * usualBody(count) && bar.body >= 0.5 * bar.range;
  /** The last bar wins back enough of a red one */
  const winsBack = (red: Measured) =>
    b1.green && b1.close > red.close + (rules.penetrationPct / 100) * red.body;
  const opensInside = (bar: Measured, last: Measured) =>
    bar.open >= last.open - tolerance && bar.open <= last.close + tolerance;

  const found: Candle[] = [];
  const add = (
    [buy, sell]: [string, string],
    bars: Candle['bars'],
    rule: Pick<Candle, 'confirmedAbove'> & Partial<Candle>
  ) => {
    const low = Math.min(...chart.bars.slice(-bars).map((bar) => bar.low));
    found.push({ id: side === 'BUY' ? buy : sell, bars, low, wrongBelow: low, lacksGap: false, ...rule });
  };

  if (trendBefore(1) < 0) {
    const gapsDown = b1.top < b2.bottom;
    const isLargeEnough = b1.range >= rules.minRangeAtr * atr;
    if (hasHammerShape(chart, rules)) {
      add(['hammer', 'shooting_star'], 1, {
        confirmedAbove: b1.top,
        lacksGap: side === 'SELL' && !gapsDown,
      });
    }
    if (
      isLargeEnough &&
      b1.body <= SMALL_BODY * b1.range &&
      isLongWick(b1.upperWick, b1, rules) &&
      b1.lowerWick <= OTHER_WICK * b1.range
    ) {
      add(['inverted_hammer', 'hanging_man'], 1, {
        confirmedAbove: b1.top,
        lacksGap: side === 'BUY' && !gapsDown,
      });
    }
    if (isLargeEnough && b1.body <= DOJI_BODY * b1.range) {
      add(['doji', 'doji'], 1, { confirmedAbove: b1.high });
    }
  }

  if (trendBefore(2) < 0 && b2.red) {
    const opensLower = b1.open <= b2.close + tolerance;
    if (
      b1.green &&
      b2.body > DOJI_BODY * b2.range &&
      opensLower &&
      b1.close >= b2.open &&
      b1.body > b2.body &&
      b1.body >= usualBody(2)
    ) {
      add(['bullish_engulfing', 'bearish_engulfing'], 2, { confirmedAbove: b1.close });
    }
    if (isLong(b2, 2) && opensLower && winsBack(b2) && b1.close < b2.open) {
      add(['piercing_line', 'dark_cloud'], 2, {
        confirmedAbove: Math.min(b2.open, b1.high),
        lacksGap: b1.open >= b2.low,
      });
    }
    if (
      isLong(b2, 2) &&
      b1.range > 0 &&
      b1.top <= b2.top &&
      b1.bottom >= b2.bottom &&
      b1.body <= 0.5 * b2.body
    ) {
      add(['harami', 'harami'], 2, { confirmedAbove: b1.high });
    }
  }

  if (
    trendBefore(3) < 0 &&
    b3.red &&
    isLong(b3, 3) &&
    b2.range > 0 &&
    b2.body <= 0.3 * b3.body &&
    b2.top <= b3.close + tolerance &&
    b1.body >= 0.5 * b3.body &&
    winsBack(b3)
  ) {
    add(['morning_star', 'evening_star'], 3, {
      confirmedAbove: b1.high,
      lacksGap: b2.top >= b3.close,
    });
  }

  const isSoldier = (bar: Measured) =>
    bar.green &&
    bar.body >= 0.6 * bar.range &&
    bar.upperWick <= 0.2 * bar.range &&
    bar.body >= 0.8 * usualBody(3);
  if (
    trendBefore(3) <= 0 &&
    [b1, b2, b3].every(isSoldier) &&
    b1.close > b2.close &&
    b2.close > b3.close &&
    opensInside(b2, b3) &&
    opensInside(b1, b2)
  ) {
    add(['three_white_soldiers', 'three_black_crows'], 3, {
      confirmedAbove: b1.close,
      wrongBelow: b3.open,
    });
  }
  return found;
}

/** Counts wherever it stands on a support zone. Below its lowest price it is wrong. */
export type ZoneCandle = Pick<Candle, 'confirmedAbove' | 'wrongBelow'> & { name: string };

/** A Pin Bar or an Engulfing that ends with the last bar: KnowledgeBase.md B4.1 and B4.2 */
export function zoneCandlesOf(
  chart: Chart,
  side: Side,
  { candlestick, priceAction }: PlanCockpitPreset
): ZoneCandle[] {
  const found: ZoneCandle[] = [];
  const { high, low } = nth(chart.bars, 1);
  const nose = chart.bars.slice(-1 - priceAction.pinNoseBars, -1);
  if (
    priceAction.pinBarEnabled &&
    hasHammerShape(chart, candlestick) &&
    nose.every((bar) => bar.low > low)
  ) {
    found.push({ name: 'Pin Bar', confirmedAbove: high, wrongBelow: low });
  }
  if (priceAction.engulfingAtZoneEnabled) {
    const candles = candlesOf(chart, side, candlestick);
    const engulfing = candles.find(({ id }) => id.endsWith('engulfing'));
    if (engulfing) found.push({ ...engulfing, name: 'Engulfing' });
  }
  return found;
}

/** The range that an Inside Bar at the end of the chart is waiting to leave: KnowledgeBase.md B4.3 */
export function insideBarOf(
  { bars, atr }: Chart,
  { candlestick, priceAction }: PlanCockpitPreset
): ZoneCandle[] {
  const isInside = (bar: Bar, mother: Bar) =>
    priceAction.insideBarStrict
      ? bar.high < mother.high && bar.low > mother.low
      : bar.high <= mother.high && bar.low >= mother.low;
  let n = 1;
  while (n < bars.length && isInside(nth(bars, n), nth(bars, n + 1))) n += 1;
  const { high, low } = nth(bars, n); // the outermost when several are inside one another
  if (!priceAction.insideBarEnabled || n === 1) return [];
  if (high - low < candlestick.minRangeAtr * nth(atr, 1)) return [];
  const buffer = priceAction.bosBufferAtr * nth(atr, 1);
  return [{ name: 'Inside Bar', confirmedAbove: high + buffer, wrongBelow: low }];
}
