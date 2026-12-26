import React from 'react';
import type { AccountMode, BotStatus, RiskLevel, TradeRecord } from '../../types/trading';

/** '$1,234.50', or '1,234.50 EUR' for another currency */
export function formatMoney(value: number, showSign = false, currency = 'USD'): string {
  const abs = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const amount = currency === 'USD' ? `$${abs}` : `${abs} ${currency}`;
  if (value < 0) return `-${amount}`;
  return showSign && value > 0 ? `+${amount}` : amount;
}

export const formatPrice = (price: number | null) =>
  price === null ? '-' : price.toLocaleString('en-US', { maximumFractionDigits: 6 });

export function formatUptime(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export const BotStatusBadge: React.FC<{ status: BotStatus; compact?: boolean }> = ({
  status,
  compact = false,
}) => {
  const config = {
    running: {
      dot: 'bg-emerald-400',
      ping: 'bg-emerald-400',
      wrap: 'bg-emerald-500/[0.12] text-emerald-600 dark:text-emerald-300 border-emerald-500/25',
      label: compact ? 'Running' : 'กำลังทำงาน',
    },
    paused: {
      dot: 'bg-amber-400',
      ping: '',
      wrap: 'bg-amber-500/[0.12] text-amber-600 dark:text-amber-300 border-amber-500/25',
      label: compact ? 'Paused' : 'หยุดเปิดไม้ใหม่',
    },
    stopped: {
      dot: 'bg-rose-400',
      ping: '',
      wrap: 'bg-rose-500/[0.12] text-rose-600 dark:text-rose-300 border-rose-500/25',
      label: compact ? 'Stopped' : 'หยุดทำงาน',
    },
  }[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${config.wrap}`}
    >
      <span className="relative flex h-2 w-2">
        {config.ping && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${config.ping}`}
          />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${config.dot}`} />
      </span>
      {config.label}
    </span>
  );
};

export const SideBadge: React.FC<{ side: TradeRecord['side'] }> = ({ side }) => (
  <span
    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
      side === 'BUY'
        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
        : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
    }`}
  >
    {side}
  </span>
);

export const AccountModeBadge: React.FC<{ mode: AccountMode }> = ({ mode }) =>
  mode === 'real' ? (
    <span className="inline-flex items-center rounded-md border border-emerald-500/30 bg-emerald-500/[0.12] px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-emerald-600 uppercase dark:text-emerald-300">
      REAL
    </span>
  ) : (
    <span className="inline-flex items-center rounded-md border border-sky-500/30 bg-sky-500/[0.12] px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-sky-600 uppercase dark:text-sky-300">
      DEMO
    </span>
  );

export const RiskBadge: React.FC<{ level: RiskLevel }> = ({ level }) => {
  const styles = {
    low: {
      cls: 'bg-emerald-500/[0.12] text-emerald-600 dark:text-emerald-300 border-emerald-500/25',
      text: 'ความเสี่ยงต่ำ',
    },
    medium: {
      cls: 'bg-amber-500/[0.12] text-amber-600 dark:text-amber-300 border-amber-500/25',
      text: 'ความเสี่ยงกลาง',
    },
    high: {
      cls: 'bg-rose-500/[0.12] text-rose-600 dark:text-rose-300 border-rose-500/25',
      text: 'ความเสี่ยงสูง',
    },
  }[level];

  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles.cls}`}>
      {styles.text}
    </span>
  );
};
