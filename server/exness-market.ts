/**
 * What a plan has to know about the market at Exness: the names of its symbols, the bars that have
 * closed, and the terms that an order would be opened on.
 */
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import { candlesOf, type Connection, get, priceOf, quoteOf } from './exness.js';
import { Refusal } from './http.js';
import { type Bar, closesAt } from './strategy/chart.js';
import type { Market } from './strategy/order.js';
import { type Strategy, timeframesOf } from './strategy/signal.js';

const Instruments = z.object({ instruments: z.array(z.string()) });

/** Everything that the account may trade, whether its market is open or not */
export async function instrumentsOf(at: Connection): Promise<string[]> {
  const address = '/v1/configuration/accounts/{account}/instruments';
  return (await get(at, address, { tradable_only: 'true' }, Instruments)).instruments;
}

/** Some types of account have a few letters after every name, such as EURUSDm */
function nameIn(instruments: string[], symbol: string): string | undefined {
  if (instruments.includes(symbol)) return symbol;
  const variants = instruments.filter(
    (name) => name.startsWith(symbol) && /^[._-]?[a-z]{1,3}$/i.test(name.slice(symbol.length))
  );
  return variants.length === 1 ? variants[0] : undefined;
}

/** The plan's symbols as the account has them. Refuses if one is not there. */
export function namesIn(instruments: string[], symbols: string[]): string[] {
  const missing = symbols.filter((symbol) => !nameIn(instruments, symbol));
  if (missing.length > 0) throw new Refusal(409, `บัญชีนี้เทรด ${missing.join(', ')} ไม่ได้`);
  return symbols.map((symbol) => nameIn(instruments, symbol)!);
}

// ---------------------------------------------------------------- Bars

/** As many as Exness gives at once: an average is only as good as the bars before it */
const BARS = 1000;
/** How many bars tell what the spread usually is */
const SPREADS = 100;

/**
 * The bars that evaluate() needs, once the one that closes at a moment is there. Nothing if it does
 * not come: without a single trade there is no bar, such as when the market is closed.
 */
export async function barsOf(
  at: Connection,
  symbol: string,
  plan: Strategy,
  closedAt: number
): Promise<{ bars: Map<string, Bar[]>; usualSpread: number } | null> {
  const closedOf = async (timeframe: string) =>
    (await candlesOf(at, symbol, timeframe, closedAt, BARS))
      .map(({ time, bid, ask, volume }) => ({
        time: time.getTime(),
        ...bid, // As the chart shows them
        volume,
        spread: ask.close - bid.close,
      }))
      .filter((bar) => closesAt(bar, timeframe) <= closedAt);
  const isComplete = (bars: Bar[]) => {
    const last = bars.at(-1);
    return last !== undefined && closesAt(last, plan.timeframe) === closedAt;
  };

  let own = await closedOf(plan.timeframe);
  if (!isComplete(own)) {
    await sleep(5_000); // Exness may still be putting it away
    own = await closedOf(plan.timeframe);
    if (!isComplete(own)) return null;
  }
  const others = timeframesOf(plan).filter((timeframe) => timeframe !== plan.timeframe);
  const spreads = own.slice(-SPREADS).map(({ spread }) => spread);
  return {
    bars: new Map([
      [plan.timeframe, own],
      ...(await Promise.all(others.map(async (tf) => [tf, await closedOf(tf)] as const))),
    ]),
    usualSpread: spreads.sort((a, b) => a - b)[Math.floor(spreads.length / 2)],
  };
}

// ---------------------------------------------------------------- Terms

/** Right now, for an account in one currency. Gives the reason instead if no order can be opened. */
export async function marketOf(
  at: Connection,
  instruments: string[],
  symbol: string,
  usualSpread: number,
  currency: string
): Promise<Market | { refusal: string }> {
  const {
    bid,
    ask,
    contract_size: contractSize,
    quote_currency: quote,
    point_digits: digits,
    volume_min: minLot,
    volume_max: maxLot,
    volume_step: lotStep,
    trade_mode: tradeMode,
    commission_settings: commission,
  } = await quoteOf(at, symbol);
  if (tradeMode === 'trading_disabled') return { refusal: `Exness ปิดการเทรด ${symbol} อยู่` };
  if (!quote || digits == null || !minLot || !maxLot || !lotStep) {
    return { refusal: `Exness บอกเงื่อนไขของ ${symbol} มาไม่ครบ` };
  }

  /** What one unit of a currency is worth in another. NaN if the account has no such pair. */
  const rateOf = async (from: string, to: string): Promise<number> => {
    if (from === to) return 1;
    const direct = nameIn(instruments, from + to);
    if (direct) return (await priceOf(at, direct)).bid;
    const inverse = nameIn(instruments, to + from);
    return inverse ? 1 / (await priceOf(at, inverse)).bid : NaN;
  };

  /** To open and close one lot */
  const commissionOf = async (): Promise<number> => {
    const fee = commission?.commission_value;
    if (!fee?.amount) return 0;
    const amount = Math.abs(fee.amount) * (await rateOf(fee.currency, currency));
    switch (commission?.commission_type) {
      case 'per_lot_per_side':
        return 2 * amount;
      case 'per_lot_per_trade':
        return amount;
      case 'per_million_usd': // Of what is bought and of what is sold
        return (2 * amount * contractSize * ask * (await rateOf(quote, 'USD'))) / 1_000_000;
      default:
        return NaN;
    }
  };

  const [quoteRate, commissionPerLot] = await Promise.all([
    rateOf(quote, currency),
    commissionOf(),
  ]);
  if (Number.isNaN(quoteRate + commissionPerLot)) {
    return { refusal: `ยังคิดกำไรขาดทุนของ ${symbol} เป็น ${currency} ไม่ได้` };
  }
  return {
    bid,
    ask,
    usualSpread,
    digits,
    contractSize,
    quoteRate,
    commissionPerLot,
    minLot,
    maxLot,
    lotStep,
  };
}
