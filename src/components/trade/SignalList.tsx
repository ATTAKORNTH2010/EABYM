import React, { useState } from 'react';
import { Check, ChevronDown, Radar, X } from 'lucide-react';
import { formatMoment } from '../../format';
import type { PlanSignal } from '../../types/api';
import { formatMoney, formatPrice, SideBadge } from '../common/StatusBadge';
import { Card } from './Card';

/** How many there are before the button that shows the rest */
const FIRST = 10;

const OUTCOMES = {
  ready: {
    label: 'เข้าเงื่อนไข',
    style: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  filtered: {
    label: 'ไม่ผ่านตัวกรอง',
    style: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  },
  blocked: {
    label: 'ไม่เปิดออเดอร์',
    style: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
};

const secondsAfter = ({ barClosedAt, checkedAt }: PlanSignal) =>
  Math.round((Date.parse(checkedAt) - Date.parse(barClosedAt)) / 1000);

const Item: React.FC<{ signal: PlanSignal; currency: string }> = ({ signal, currency }) => {
  const { label, style } = OUTCOMES[signal.outcome];
  return (
    <li className="space-y-1.5 py-3 text-xs text-slate-600 dark:text-slate-300">
      <p className="flex flex-wrap items-center gap-1.5">
        <span className="text-sm font-bold text-slate-900 dark:text-white">{signal.symbol}</span>
        <SideBadge side={signal.side} />
        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${style}`}>{label}</span>
      </p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        แท่ง {signal.timeframe} ปิด {formatMoment(signal.barClosedAt)} • ตรวจหลังปิด{' '}
        {secondsAfter(signal)} วินาที • {signal.planName}
      </p>
      {signal.reason && <p className="break-words">{signal.reason}</p>}
      {signal.outcome === 'ready' && (
        <>
          <p className="font-mono-num flex flex-wrap gap-x-3 text-slate-800 dark:text-slate-100">
            <span>
              {signal.lot?.toFixed(2)} lot @ {formatPrice(signal.entryPrice)}
            </span>
            <span>SL {formatPrice(signal.stopLoss)}</span>
            <span>TP {formatPrice(signal.takeProfit)}</span>
          </p>
          <p>
            ถึง SL{' '}
            <span className="font-mono-num font-semibold text-rose-500">
              {formatMoney(-signal.loss!, true, currency)}
            </span>{' '}
            • ถึง TP{' '}
            <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
              {formatMoney(signal.gain!, true, currency)}
            </span>
          </p>
        </>
      )}
      <details className="group">
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 [&::-webkit-details-marker]:hidden">
          <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
          ค่าที่ตรวจพบ
        </summary>
        <ul className="mt-1.5 space-y-1">
          {signal.readings.map(({ code, passed, note }) => (
            <li key={code} className="flex gap-1.5">
              {passed ? (
                <Check aria-label="ผ่าน" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
              ) : (
                <X aria-label="ไม่ผ่าน" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
              )}
              <span className="min-w-0 break-words">
                <strong>{code}</strong> {note}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
};

/** What the plans of an account found, whether or not it could have been an order */
export const SignalList: React.FC<{ signals: PlanSignal[]; currency: string }> = ({
  signals,
  currency,
}) => {
  const [showsAll, setShowsAll] = useState(false);
  return (
    <Card icon={Radar} title="สัญญาณล่าสุด" className="lg:col-span-7">
      {signals.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          ยังไม่มีสัญญาณ เมื่อแท่งที่ปิดเข้าเงื่อนไขของตัวจับจังหวะ จะขึ้นที่นี่ภายใน 1 นาที
        </p>
      ) : (
        <ul className="-my-3 divide-y divide-slate-200/70 dark:divide-slate-800">
          {(showsAll ? signals : signals.slice(0, FIRST)).map((signal) => (
            <Item key={signal.id} signal={signal} currency={currency} />
          ))}
        </ul>
      )}
      {signals.length > FIRST && !showsAll && (
        <button
          type="button"
          onClick={() => setShowsAll(true)}
          className="mt-4 text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
        >
          ดูทั้งหมด ({signals.length})
        </button>
      )}
    </Card>
  );
};
