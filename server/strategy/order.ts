/**
 * Turns a signal into the order to send: the entry, the stop loss, the take profit and the lot.
 * Gives the reason instead when it would not be the order that the plan asks for.
 */
import type { DayTraderGateConfig, RiskGuardConfig } from '../../src/types/trading.js';
import type { Signal } from './signal.js';

/** An instrument at the broker right now. Money is in the currency of the account. */
export interface Market {
  bid: number;
  ask: number;
  /** What it was at the close of most bars, which tells a wide spread from a usual one */
  usualSpread: number;
  /** Decimals in a price */
  digits: number;
  /** What one lot holds */
  contractSize: number;
  /** What one unit of the currency that the price is in is worth */
  quoteRate: number;
  /** To open and close one lot */
  commissionPerLot: number;
  minLot: number;
  maxLot: number;
  lotStep: number;
}

export interface Order {
  side: Signal['side'];
  lot: number;
  /** The price now. The broker opens at the price of the moment, which can be a little off. */
  entry: number;
  stopLoss: number;
  takeProfit: number;
  /** What is lost at the stop loss and won at the take profit, with the commission taken off */
  loss: number;
  gain: number;
}

const short = (value: number) => Number(value.toPrecision(4));

export function orderFor(
  { side, stop }: Pick<Signal, 'side' | 'stop'>,
  market: Market,
  equity: number,
  guard: Pick<
    RiskGuardConfig,
    'lotMode' | 'fixedLot' | 'riskPercentPerTrade' | 'minRewardRisk' | 'maxSpreadX'
  >,
  gate: Pick<DayTraderGateConfig, 'minStopSpreadX' | 'rejectMinLotOversize'>
): Order | { refusal: string } {
  if (stop === null) return { refusal: 'ยังหาจุดวาง SL ตามกฎของ Plan ไม่ได้' };
  const { bid, ask, digits, minLot, maxLot, lotStep } = market;
  const points = 10 ** digits;
  const toPrice = (inPoints: number) => Number((inPoints / points).toFixed(digits));

  // A BUY opens at the ask and closes at the bid, a SELL the other way round. The chart shows bids,
  // so the stop loss of a SELL has to make room for the spread.
  const isBuy = side === 'BUY';
  const spread = ask - bid;
  const entry = isBuy ? ask : bid;
  const stopLoss = toPrice(Math.round((isBuy ? stop : stop + spread) * points));
  const distance = isBuy ? entry - stopLoss : stopLoss - entry;
  if (distance <= 0) return { refusal: 'ราคาผ่านจุดวาง SL ไปแล้ว' };

  const spreadX = spread / Math.max(market.usualSpread, 1 / points);
  if (spreadX > guard.maxSpreadX) {
    return {
      refusal: `Spread กว้าง ${short(spreadX)} เท่าของปกติ เกินเพดาน ${guard.maxSpreadX} เท่า`,
    };
  }
  if (distance < gate.minStopSpreadX * spread) {
    return {
      refusal: `SL ห่าง ${short(distance)} แคบกว่า ${gate.minStopSpreadX} เท่าของ Spread`,
    };
  }

  // Rounded away from the entry: rounded towards it, the reward would fall short of the plan
  const target = entry + (isBuy ? 1 : -1) * guard.minRewardRisk * distance;
  const takeProfit = toPrice(
    isBuy ? Math.ceil(target * points - 1e-6) : Math.floor(target * points + 1e-6)
  );

  const moneyPerLot = (move: number) => move * market.contractSize * market.quoteRate;
  const lossPerLot = moneyPerLot(distance) + market.commissionPerLot;
  const risk = guard.riskPercentPerTrade / 100;
  const isFixed = guard.lotMode === 'fixed';
  const wanted = isFixed ? guard.fixedLot : (equity * risk) / lossPerLot;
  const roundedDown = Number((Math.floor(wanted / lotStep + 1e-9) * lotStep).toFixed(8));
  let lot = Math.min(roundedDown, maxLot);
  if (lot < minLot) {
    if (isFixed) {
      return { refusal: `Lot ที่ตั้งไว้ ${guard.fixedLot} ต่ำกว่าขั้นต่ำ ${minLot} ของคู่นี้` };
    }
    if (gate.rejectMinLotOversize) {
      const needed = Math.ceil((minLot * lossPerLot) / risk);
      return {
        refusal: `Equity น้อยไปสำหรับ ${minLot} lot ที่ความเสี่ยง ${guard.riskPercentPerTrade}% ต้องมีอย่างน้อย ${needed.toLocaleString('en-US')}`,
      };
    }
    lot = minLot;
  }
  return {
    side,
    lot,
    entry,
    stopLoss,
    takeProfit,
    loss: lot * lossPerLot,
    gain: lot * (moneyPerLot(Math.abs(takeProfit - entry)) - market.commissionPerLot),
  };
}
