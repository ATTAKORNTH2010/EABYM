import React, { useState } from 'react';
import { Building2, KeyRound, RefreshCw, Trash2, Wifi, WifiOff } from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import { formatMoment } from '../../format';
import type { Account } from '../../types/api';

const BUTTON =
  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-60';
const PLAIN =
  'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800';

const STATES = {
  connected: {
    box: 'border-emerald-500/25 bg-emerald-500/[0.05]',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
  reconnecting: {
    box: 'border-amber-500/35 bg-amber-500/[0.06]',
    text: 'text-amber-600 dark:text-amber-300',
  },
  disconnected: {
    box: 'border-rose-500/35 bg-rose-500/[0.05]',
    text: 'text-rose-600 dark:text-rose-300',
  },
};

/** In place of the broker section, for an account that is read with an API key */
export const ExnessConnection: React.FC<{
  account: Account;
  /** An Admin only looks */
  canEdit: boolean;
  onNewKey: () => void;
}> = ({ account, canEdit, onNewKey }) => {
  const { refreshAccount, disconnectExness, isBusy } = useTrading();
  const [isDeleting, setIsDeleting] = useState(false);
  const { connection, problem, leverage } = account;
  const hasKey = connection !== 'disconnected' || problem !== null;
  const { box, text } = STATES[connection];

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#111827]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base dark:text-white">
          <Building2 className="h-4 w-4 text-sky-500" />
          การเชื่อมต่อ Exness
        </h2>
        {canEdit && hasKey && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => refreshAccount(account)}
            className={`${BUTTON} ${PLAIN}`}
          >
            <RefreshCw className={`h-3.5 w-3.5 text-sky-500 ${isBusy ? 'animate-spin' : ''}`} />
            {connection === 'disconnected' ? 'ลองอีกครั้ง' : 'ดึงข้อมูลล่าสุด'}
          </button>
        )}
      </div>

      <div className={`rounded-xl border p-3.5 ${box}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
            #{account.accountNumber}
          </p>
          <span className={`inline-flex items-center gap-1 text-xs font-semibold ${text}`}>
            {connection === 'connected' ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            {connection === 'connected' && `เชื่อมต่อแล้ว (${account.latencyMs ?? '-'} ms)`}
            {connection === 'reconnecting' && 'ดึงข้อมูลล่าสุดไม่ได้ ระบบจะลองใหม่เอง'}
            {connection === 'disconnected' && (hasKey ? 'ต้องใส่ API Key ใหม่' : 'ไม่ได้เชื่อมต่อ')}
          </span>
        </div>
        {problem && (
          <p className="mt-2 text-xs leading-relaxed break-words text-slate-600 dark:text-slate-300">
            {problem}
          </p>
        )}

        <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-500/15 pt-3 text-xs sm:grid-cols-4">
          {[
            { label: 'ประเภทบัญชี', value: account.accountType ?? '-' },
            {
              label: 'Leverage',
              value: leverage && /^\d+$/.test(leverage) ? `1:${leverage}` : (leverage ?? '-'),
            },
            { label: 'สกุลเงิน', value: account.currency },
            {
              label: 'ข้อมูล ณ เวลา',
              value: account.syncedAt ? formatMoment(account.syncedAt) : '-',
            },
          ].map((item) => (
            <div key={item.label}>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">{item.label}</dt>
              <dd className="font-semibold break-words text-slate-800 dark:text-slate-100">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {canEdit && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={onNewKey} className={`${BUTTON} ${PLAIN}`}>
            <KeyRound className="h-3.5 w-3.5 text-sky-500" />
            {hasKey ? 'เปลี่ยน API Key' : 'ใส่ API Key'}
          </button>
          {hasKey && !isDeleting && (
            <button
              type="button"
              onClick={() => setIsDeleting(true)}
              className={`${BUTTON} ${PLAIN}`}
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
              เลิกเชื่อมต่อ
            </button>
          )}
          {hasKey && isDeleting && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  await disconnectExness(account);
                  setIsDeleting(false);
                }}
                className={`${BUTTON} border-rose-500 bg-rose-500 text-white hover:bg-rose-400`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                ยืนยันลบ API Key ออกจาก EABYM
              </button>
              <button
                type="button"
                onClick={() => setIsDeleting(false)}
                className={`${BUTTON} ${PLAIN}`}
              >
                ยกเลิก
              </button>
              <p className="w-full text-[11px] text-slate-500 dark:text-slate-400">
                ข้อมูลที่ดึงมาแล้วยังอยู่ กุญแจใน Exness ต้องไปลบที่ API Management เอง
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
};
