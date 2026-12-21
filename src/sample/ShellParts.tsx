/** What the sample screens add around the page: the EA's state and the notifications */
import React from 'react';
import { Bell, Play, Square, Wifi } from 'lucide-react';
import { BotStatusBadge, formatUptime } from '../components/common/StatusBadge';
import { useSample } from './SampleContext';

/** Bottom of the sidebar: a panel on desktop, a single button on the tablet rail */
export const EnginePanel: React.FC = () => {
  const {
    botStatus,
    uptimeSeconds,
    selectedPlan,
    setActiveTab,
    setStopModalOpen,
    setStartModalOpen,
  } = useSample();

  const handleBotToggleClick = () => {
    if (botStatus === 'running') {
      setStopModalOpen(true);
    } else if (selectedPlan) {
      setStartModalOpen(true);
    } else {
      setActiveTab('technical');
    }
  };

  return (
    <>
      <div className="hidden rounded-xl border border-slate-200 bg-slate-50 p-3 xl:block dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            EA Engine (ตัวอย่าง)
          </span>
          <BotStatusBadge status={botStatus} compact />
        </div>
        <p className="mt-1.5 truncate text-xs font-semibold text-slate-900 dark:text-white">
          {selectedPlan ? selectedPlan.name : 'ยังไม่มีสิทธิ์ Plan'}
        </p>
        <p className="font-mono-num mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          {selectedPlan ? `Uptime ${formatUptime(uptimeSeconds)}` : 'รอ Admin กำหนดสิทธิ์'}
        </p>
        <button
          type="button"
          onClick={handleBotToggleClick}
          disabled={!selectedPlan && botStatus !== 'running'}
          className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
            botStatus === 'running'
              ? 'bg-rose-500/[0.12] text-rose-600 hover:bg-rose-500/20 dark:text-rose-300'
              : 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-400'
          }`}
        >
          {botStatus === 'running' ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop / Pause EA
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" />
              Start EA
            </>
          )}
        </button>
      </div>

      {/* Compact Tablet Rail Start/Stop Button */}
      <button
        type="button"
        onClick={handleBotToggleClick}
        disabled={!selectedPlan && botStatus !== 'running'}
        title={botStatus === 'running' ? 'หยุดบอท EA' : 'เริ่มบอท EA'}
        className={`flex h-11 w-full items-center justify-center rounded-xl transition disabled:opacity-40 xl:hidden ${
          botStatus === 'running'
            ? 'bg-rose-500/15 text-rose-500 hover:bg-rose-500/25'
            : 'bg-emerald-500 text-white hover:bg-emerald-400'
        }`}
      >
        {botStatus === 'running' ? (
          <Square className="h-4 w-4 fill-current" />
        ) : (
          <Play className="h-4 w-4 fill-current" />
        )}
      </button>
    </>
  );
};

/** VPS Latency Pill (Desktop) */
export const VpsPill: React.FC = () => {
  const { activeBroker } = useSample();
  return (
    <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 lg:inline-flex dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
      <Wifi className="h-3.5 w-3.5 text-emerald-500" />
      <span>{activeBroker.vpsRegion}</span>
      <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
        {activeBroker.latencyMs}ms
      </span>
    </div>
  );
};

/** Bot status and notification bell, in the header */
export const HeaderStatus: React.FC = () => {
  const { botStatus, setActiveTab } = useSample();
  return (
    <>
      <div className="hidden md:block">
        <BotStatusBadge status={botStatus} compact />
      </div>
      <button
        type="button"
        onClick={() => setActiveTab('notifications')}
        aria-label="การแจ้งเตือน"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:text-white"
      >
        <Bell className="h-4 w-4" />
        <UnreadCount className="absolute -top-1 -right-1 text-[10px]" />
      </button>
    </>
  );
};

export const UnreadCount: React.FC<{ className: string }> = ({ className }) => {
  const { unreadCount } = useSample();
  if (unreadCount === 0) return null;
  return (
    <span
      className={`flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 font-bold text-white ${className}`}
    >
      {unreadCount}
    </span>
  );
};
