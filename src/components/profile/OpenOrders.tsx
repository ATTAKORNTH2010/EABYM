import React from 'react';
import { formatMoment } from '../../format';
import type { OpenOrder } from '../../types/api';
import { formatMoney } from '../common/StatusBadge';

const formatPrice = (price: number | null) =>
  price === null ? '-' : price.toLocaleString('en-US', { maximumFractionDigits: 6 });

export const OpenOrders: React.FC<{
  orders: OpenOrder[];
  currency: string;
  /** The broker reports the total only, so each order is worked out from the latest price */
  isEstimate: boolean;
}> = ({ orders, currency, isEstimate }) => (
  <div>
    <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200">
      ออเดอร์ที่เปิดอยู่ ({orders.length})
    </h3>
    {orders.length === 0 ? (
      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">ไม่มีออเดอร์ที่เปิดอยู่</p>
    ) : (
      <ul className="mt-1.5 divide-y divide-slate-200/60 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 dark:divide-slate-800/70 dark:border-slate-800 dark:bg-slate-900/50">
        {orders.map((order) => (
          <li key={order.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="font-bold text-slate-900 dark:text-white">{order.symbol}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    order.side === 'BUY'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                      : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                  }`}
                >
                  {order.side}
                </span>
                <span className="font-mono-num text-slate-600 dark:text-slate-300">
                  {order.lot.toFixed(2)} @ {formatPrice(order.openPrice)}
                </span>
              </p>
              <p className="font-mono-num mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                SL {formatPrice(order.stopLoss)} • TP {formatPrice(order.takeProfit)}
              </p>
              <p className="mt-0.5 text-[10px] break-words text-slate-400">
                #{order.ticket} • เปิด {formatMoment(order.openedAt)}
              </p>
            </div>
            <span
              className={`font-mono-num shrink-0 text-sm font-bold ${
                order.profit === null
                  ? 'text-slate-400'
                  : order.profit >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-500'
              }`}
            >
              {order.profit === null ? '-' : formatMoney(order.profit, true, currency)}
            </span>
          </li>
        ))}
      </ul>
    )}
    {isEstimate && orders.length > 1 && (
      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        กำไรรายออเดอร์คำนวณจากราคาล่าสุด อาจต่างจากใน Exness เล็กน้อย ยอดรวมที่ตรงกันคือ Floating P/L
      </p>
    )}
  </div>
);
