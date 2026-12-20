import React from 'react';
import {
  Clock,
  Layers,
  Lock,
  PauseCircle,
  Play,
  Shield,
  SlidersHorizontal,
  Square,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import { BrokerSetupCard } from '../common/BrokerSetupCard';
import {
  AccountModeBadge,
  BotStatusBadge,
  RiskBadge,
  formatMoney,
  formatUptime,
} from '../common/StatusBadge';

export const DashboardView: React.FC = () => {
  const {
    activeAccount,
    activeBroker,
    brokerCredentials,
    isBrokerConfigured,
    activePositions,
    floatingPnl,
    equity,
    freeMargin,
    marginLevel,
    dailyPnl,
    dailyPnlPercent,
    botStatus,
    uptimeSeconds,
    selectedPlan,
    activePersonalPlan,
    activeIndicators,
    isPlanCustomized,
    hasUnsavedTechnicalChanges,
    riskGuard,
    setActiveTab,
    setStopModalOpen,
    setStartModalOpen,
    pauseBot,
    closePosition,
    pushToast,
  } = useTrading();

  const enabledIndicators = activeIndicators.filter((i) => i.enabled);
  const dailyDrawdownUsed = dailyPnlPercent < 0 ? Math.abs(dailyPnlPercent) : 0;
  const ddProgress = Math.min(100, (dailyDrawdownUsed / riskGuard.maxDailyLossPercent) * 100);

  const handleStartClick = () => {
    if (!selectedPlan) {
      pushToast({
        type: 'danger',
        title: 'ยังไม่มีสิทธิ์ Plan',
        description: 'กรุณาติดต่อ Admin เพื่อเปิดสิทธิ์ Master Trade Plan',
      });
      return;
    }
    if (!isBrokerConfigured) {
      pushToast({
        type: 'warning',
        title: 'กรุณากำหนดโบรกเกอร์ก่อน Start EA',
        description: 'เลือก Exness / XM / Murrand และกรอก Server + Password ด้านล่างให้ครบก่อน',
      });
      document.getElementById('broker-setup-section')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    setStartModalOpen(true);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Hero EA Control & Start/Stop Card */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-gradient-to-br dark:from-[#121a2d] dark:via-[#111827] dark:to-[#0f172a]">
        <div className="pointer-events-none absolute -top-20 -right-16 h-48 w-48 rounded-full bg-sky-500/10 blur-3xl dark:bg-sky-500/15" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <BotStatusBadge status={botStatus} />
              <AccountModeBadge mode={activeAccount.mode} />
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300">
                <Clock className="h-3 w-3 text-sky-500" />
                <span className="font-mono-num">{formatUptime(uptimeSeconds)}</span>
              </span>
              {hasUnsavedTechnicalChanges && (
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                  มีค่า Config รอซิงค์
                </span>
              )}
            </div>

            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
                {activePersonalPlan
                  ? activePersonalPlan.name
                  : selectedPlan
                  ? selectedPlan.name
                  : 'ยังไม่มีสิทธิ์ Plan จาก Admin'}
                {activePersonalPlan ? (
                  <span className="ml-2 rounded-md border border-violet-500/35 bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-600 align-middle dark:text-violet-300">
                    Plan ส่วนตัว
                  </span>
                ) : (
                  selectedPlan && (
                    <span className="ml-2 font-mono-num text-xs font-medium text-slate-400">
                      {selectedPlan.version}
                    </span>
                  )
                )}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                {selectedPlan ? (
                  <>
                    โดย{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {selectedPlan.masterName}
                    </span>{' '}
                    • {selectedPlan.symbols.join(', ')} ({selectedPlan.timeframe}) • โบรกเกอร์:{' '}
                    {isBrokerConfigured ? (
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {brokerCredentials.brokerName} ({brokerCredentials.server})
                      </span>
                    ) : (
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        ยังไม่ได้กรอกข้อมูลโบรกเกอร์
                      </span>
                    )}
                  </>
                ) : (
                  'กรุณาติดต่อผู้ดูแลระบบ (Admin) เพื่อเปิดสิทธิ์ Master Trade Plan ก่อนเริ่มรันบอท'
                )}
              </p>
            </div>

            {selectedPlan && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <RiskBadge level={selectedPlan.riskLevel} />
                {enabledIndicators.map((ind) => (
                  <span
                    key={ind.id}
                    className="font-mono-num rounded-md border border-sky-500/20 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300"
                  >
                    {ind.code}
                  </span>
                ))}
                {isPlanCustomized && (
                  <span className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-300">
                    ปรับแต่งเพิ่มแล้ว
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Primary Start / Soft Stop / Stop & Config CTA Group */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('technical')}
              className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:col-span-1 sm:text-sm dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-4 w-4 text-sky-500" />
              ตั้งค่า Plan / Indicator
            </button>

            {botStatus === 'running' ? (
              <>
                <button
                  type="button"
                  onClick={pauseBot}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-600 transition hover:bg-amber-500/[0.18] sm:text-sm dark:text-amber-300"
                >
                  <PauseCircle className="h-4 w-4" />
                  Soft Stop
                </button>
                <button
                  type="button"
                  onClick={() => setStopModalOpen(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-rose-500/25 transition hover:bg-rose-400 active:scale-[0.98] sm:text-sm"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop EA
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleStartClick}
                disabled={!selectedPlan}
                className={`col-span-2 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:col-span-1 sm:text-sm ${
                  isBrokerConfigured
                    ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/25 hover:bg-emerald-400'
                    : 'border border-amber-500/40 bg-amber-500/15 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300'
                }`}
              >
                {isBrokerConfigured ? (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    {botStatus === 'paused' ? 'Resume EA' : 'Start EA'}
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    กรอกโบรกเกอร์ก่อน Start
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 4-Card Account & System Status Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm sm:p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Balance / Equity</span>
            <Wallet className="h-4 w-4 text-slate-400" />
          </div>
          <p className="font-mono-num mt-2 text-lg font-bold text-slate-900 sm:text-2xl dark:text-white">
            {formatMoney(equity)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Balance {formatMoney(activeAccount.balance)} • {activeAccount.currency}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm sm:p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>สถานะพอร์ตวันนี้</span>
            <Layers className="h-4 w-4 text-sky-500" />
          </div>
          <p
            className={`font-mono-num mt-2 text-lg font-bold sm:text-2xl ${
              floatingPnl >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatMoney(floatingPnl, true)}
          </p>
          <p className="font-mono-num mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            เปิดอยู่ {activePositions.length}/{riskGuard.maxOpenOrders} ออเดอร์ • วันนี้{' '}
            {formatMoney(dailyPnl, true)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm sm:p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Risk Guard & Margin</span>
            <Shield className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="font-mono-num mt-2 text-lg font-bold text-slate-900 sm:text-2xl dark:text-white">
            {marginLevel > 0 ? `${Math.round(marginLevel).toLocaleString()}%` : '∞ Safe'}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  ddProgress > 70 ? 'bg-rose-500' : ddProgress > 40 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.max(6, ddProgress)}%` }}
              />
            </div>
            <span className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400">
              DD {dailyDrawdownUsed.toFixed(1)}%/{riskGuard.maxDailyLossPercent}%
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm sm:p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>สถานะโบรกเกอร์</span>
            <Wifi
              className={`h-4 w-4 ${isBrokerConfigured ? 'text-emerald-500' : 'text-amber-500'}`}
            />
          </div>
          <p className="mt-2 truncate text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
            {isBrokerConfigured ? brokerCredentials.brokerName : 'ยังไม่เชื่อมต่อ'}
          </p>
          <p
            className={`font-mono-num mt-1 truncate text-[11px] ${
              isBrokerConfigured
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {isBrokerConfigured
              ? `${brokerCredentials.server} • ${activeBroker.latencyMs} ms`
              : `Free ${formatMoney(freeMargin)} • ต้องกรอกก่อน Start`}
          </p>
        </div>
      </section>

      {/* Required Customer Broker / Server / Password Setup */}
      <BrokerSetupCard />

      {/* Active Open Positions */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-sky-500" />
            <h2 className="text-sm font-semibold text-slate-900 sm:text-base dark:text-white">
              ออเดอร์ที่เปิดอยู่ (Open Orders)
            </h2>
            <span className="font-mono-num rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {activePositions.length}
            </span>
          </div>
          {activePositions.length > 0 && (
            <button
              type="button"
              onClick={() => setStopModalOpen(true)}
              className="text-xs font-medium text-rose-500 hover:underline"
            >
              ตัวเลือกหยุด / ปิดทั้งหมด...
            </button>
          )}
        </div>

        {activePositions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-7 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {selectedPlan
              ? `ไม่มีออเดอร์ที่เปิดอยู่ในขณะนี้ — ระบบพร้อมทำงานตามแผน ${selectedPlan.name}`
              : 'ไม่มีออเดอร์ที่เปิดอยู่ในขณะนี้ — รอ Admin เปิดสิทธิ์ Master Trade Plan'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {activePositions.map((pos) => {
              const net = pos.profit + pos.swap + pos.commission;
              const isPos = net >= 0;
              return (
                <div
                  key={pos.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 transition hover:border-sky-500/35 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {pos.symbol}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            pos.side === 'BUY'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                              : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                          }`}
                        >
                          {pos.side}
                        </span>
                        <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                          {pos.lot.toFixed(2)} Lot
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {pos.ticket} • {pos.planName}
                      </p>
                    </div>

                    <div className="text-right">
                      <p
                        className={`font-mono-num text-sm font-bold ${
                          isPos
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatMoney(net, true)}
                      </p>
                      <p className="font-mono-num text-[10px] text-slate-400">
                        เปิดเมื่อ {pos.openTime}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-end border-t border-slate-200/60 pt-2.5 dark:border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => closePosition(pos.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-rose-500/40 hover:text-rose-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-rose-300"
                    >
                      <X className="h-3 w-3" />
                      ปิดออเดอร์นี้
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
