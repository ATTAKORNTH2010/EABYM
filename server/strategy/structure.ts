/**
 * Price action: KnowledgeBase.md B2 to B8. Highs, lows, zones, and where a market breaks out of
 * them. A break counts by the close of a bar, never by its wick.
 */
import type { PriceActionRuleConfig } from '../../src/types/trading.js';
import { type Chart, nth } from './chart.js';

export interface Swing {
  isHigh: boolean;
  index: number;
  price: number;
  /** When it was certain, which is some bars later */
  atr: number;
}

/** Highs and lows by turns, once the bars on both sides of them have closed */
export function swingsOf({ bars, atr }: Chart, rules: PriceActionRuleConfig): Swing[] {
  const reach = rules.swingStrength;
  const swings: Swing[] = [];
  const add = (swing: Swing) => {
    const last = swings.at(-1);
    if (!last) {
      swings.push(swing);
      return;
    }
    const beyond = swing.isHigh ? swing.price - last.price : last.price - swing.price;
    if (last.isHigh !== swing.isHigh) {
      if (beyond >= rules.swingMinAtr * swing.atr) swings.push(swing);
    } else if (beyond > 0) {
      swings[swings.length - 1] = swing;
    }
  };

  for (let index = reach; index < bars.length - reach; index += 1) {
    const { open, high, low, close } = bars[index];
    const older = bars.slice(index - reach, index);
    const newer = bars.slice(index + 1, index + 1 + reach);
    const both = { index, atr: atr[index + reach] };
    const top = { ...both, isHigh: true, price: high };
    const bottom = { ...both, isHigh: false, price: low };
    const isTop = older.every((bar) => bar.high < high) && newer.every((bar) => bar.high <= high);
    const isBottom = older.every((bar) => bar.low > low) && newer.every((bar) => bar.low >= low);
    // A bar can be both. A green one was at its low first.
    if (isTop && close < open) add(top);
    if (isBottom) add(bottom);
    if (isTop && close >= open) add(top);
  }
  return swings;
}

/** 1 while the highs and the lows both rise, -1 while both fall, 0 for anything else */
export function trendOf(swings: Swing[], rules: PriceActionRuleConfig): 1 | 0 | -1 {
  const direction = (isHigh: boolean) => {
    const [last, newest] = swings.filter((swing) => swing.isHigh === isHigh).slice(-2);
    if (!newest) return 0;
    const move = newest.price - last.price;
    const equal = rules.structureEqualAtr * newest.atr;
    return move > equal ? 1 : move < -equal ? -1 : 0;
  };
  return direction(true) === direction(false) ? direction(true) : 0;
}

export interface Zone {
  bottom: number;
  top: number;
}

/** Where the price turned more than once, from the lowest up */
function zonesOf({ bars, atr }: Chart, swings: Swing[], rules: PriceActionRuleConfig): Zone[] {
  const oldest = bars.length - rules.srLookback;
  const width = rules.zoneWidthAtr * nth(atr, 1);
  const prices = swings.filter(({ index }) => index >= oldest).map(({ price }) => price);
  const groups: number[][] = [];
  for (const price of prices.sort((a, b) => a - b)) {
    const group = groups.at(-1);
    if (group && price - group[0] <= width) group.push(price);
    else groups.push([price]);
  }
  return groups
    .filter((group) => group.length >= rules.minTouches)
    .map((group) => ({ bottom: group[0], top: nth(group, 1) }));
}

/** The nearest zone below a price, or the one around it */
export const supportFor = (price: number, zones: Zone[]): Zone | undefined =>
  zones.findLast(({ bottom }) => bottom <= price);

/** What a BUY looks at. For a SELL the chart comes in upside down. */
export function structureOf(chart: Chart, rules: PriceActionRuleConfig) {
  const { bars, atr } = chart;
  const swings = swingsOf(chart, rules);
  const high = swings.findLast(({ isHigh }) => isHigh);
  const low = swings.findLast(({ isHigh }) => !isHigh);
  const isRising = trendOf(swings, rules) === 1;
  // A lower high on the way down already ends the rise, so its last low has a say as well
  const untilLow = swings.filter(({ index }) => low && index <= low.index);
  const wasRising = isRising || trendOf(untilLow, rules) === 1;
  /** The first bar since the swing that closed clear of it, or -1 */
  const brokenBy = (swing: Swing | undefined) =>
    bars.findIndex(({ close }, index) => {
      if (!swing || index <= swing.index) return false;
      const beyond = swing.isHigh ? close - swing.price : swing.price - close;
      return beyond > rules.bosBufferAtr * atr[index];
    });
  return {
    high,
    low,
    zones: zonesOf(chart, swings, rules),
    /** The last bar is the first to break the last high of a rising market: BOS */
    breaksOut: isRising && brokenBy(high) === bars.length - 1,
    /** The rise has lost its last low: CHoCH. True until there is a new low to go by. */
    isBroken: wasRising && brokenBy(low) >= 0,
  };
}
