import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  PauseCircle,
  Play,
  ShieldAlert,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import { AccountModeBadge, formatMoney } from './StatusBadge';

export const StopBotModal: React.FC = () => {
  const { stopModalOpen, setStopModalOpen, activePositions, floatingPnl, pauseBot, stopBot } =
    useTrading();

  if (!stopModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#111827]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                เลือกรูปแบบการหยุดบอท EA
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ขณะนี้มี {activePositions.length} ออเดอร์เปิดอยู่ ({formatMoney(floatingPnl, true)})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStopModalOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={pauseBot}
            className="flex w-full items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/[0.08] p-3.5 text-left transition hover:bg-amber-500/[0.14]"
          >
            <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                หยุดเปิดออเดอร์ใหม่เท่านั้น (Soft Stop — แนะนำ)
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                บอทจะไม่เปิดไม้เพิ่ม แต่ยังคงดูแล Trailing Stop และปิดออเดอร์เดิมตาม TP/SL อัตโนมัติ
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => stopBot(false)}
            className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left transition hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-800/60 dark:hover:bg-slate-800"
          >
            <Square className="mt-0.5 h-5 w-5 shrink-0 text-slate-500 dark:text-slate-300" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                หยุดบอททันที (คงออเดอร์ไว้ดูแลเอง)
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                ตัดการทำงาน EA ทั้งหมดทันที โดยไม่ปิดออเดอร์ที่เปิดค้างอยู่บนโบรกเกอร์
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => stopBot(true)}
            className="flex w-full items-start gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-left transition hover:bg-rose-500/[0.18]"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
            <div>
              <p className="text-sm font-semibold text-rose-600 dark:text-rose-300">
                หยุดฉุกเฉินและปิดทุกออเดอร์ทันที (Emergency Close All)
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                ปิดทุกออเดอร์ที่เปิดอยู่ตามราคาตลาดปัจจุบัน ({activePositions.length} ออเดอร์) และหยุดบอท
              </p>
            </div>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setStopModalOpen(false)}
          className="mt-4 w-full rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          ยกเลิก
        </button>
      </div>
    </div>
  );
};

export const StartBotModal: React.FC = () => {
  const {
    startModalOpen,
    setStartModalOpen,
    setActiveTab,
    activeAccount,
    activeBroker,
    brokerCredentials,
    isBrokerConfigured,
    selectedPlan,
    activeIndicators,
    riskGuard,
    marginLevel,
    startBot,
  } = useTrading();

  if (!startModalOpen || !selectedPlan) return null;

  const enabledIndicators = activeIndicators.filter((i) => i.enabled);

  const handleGoToBrokerSetup = () => {
    setStartModalOpen(false);
    setActiveTab('dashboard');
    window.setTimeout(() => {
      document.getElementById('broker-setup-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#111827]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isBrokerConfigured
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-amber-500/15 text-amber-500'
              }`}
            >
              {isBrokerConfigured ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <AlertTriangle className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                ตรวจสอบความพร้อมก่อนเริ่มบอท
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pre-Start Safety Checklist
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStartModalOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              บัญชีเทรดที่ใช้งาน
            </span>
            <span className="flex items-center gap-1.5 font-mono-num font-semibold text-slate-900 dark:text-white">
              <AccountModeBadge mode={activeAccount.mode} />#{activeAccount.accountNumber}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              {isBrokerConfigured ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              )}
              โบรกเกอร์ / Server / Password
            </span>
            {isBrokerConfigured ? (
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                {brokerCredentials.brokerName} ({brokerCredentials.server} • {activeBroker.latencyMs}ms)
              </span>
            ) : (
              <span className="font-semibold text-rose-500">ยังไม่กรอกข้อมูล</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Master Plan & Timeframe
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {selectedPlan.name} ({selectedPlan.timeframe})
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Indicators ที่เปิดใช้ ({enabledIndicators.length})
            </span>
            <span className="font-mono-num text-sky-600 dark:text-sky-400">
              {enabledIndicators.map((i) => i.code).join(', ')}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              กรอบความเสี่ยง (Risk Guard)
            </span>
            <span className="font-mono-num font-medium text-slate-900 dark:text-white">
              Max DD {riskGuard.maxDailyLossPercent}%/วัน • Margin{' '}
              {marginLevel > 0 ? `${Math.round(marginLevel)}%` : '100% Free'}
            </span>
          </div>
        </div>

        {!isBrokerConfigured && (
          <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
            ต้องเลือกโบรกเกอร์ (Exness, XM หรือ Murrand) และกรอก Server + Password ให้เรียบร้อยก่อนจึงจะสามารถสั่ง Start EA ได้
          </div>
        )}

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={() => setStartModalOpen(false)}
            className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            ยกเลิก
          </button>
          {isBrokerConfigured ? (
            <button
              type="button"
              onClick={startBot}
              className="flex flex-[1.5] items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" />
              ยืนยันเริ่มทำงาน EA
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGoToBrokerSetup}
              className="flex flex-[1.5] items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-white shadow-lg shadow-amber-500/25 transition hover:bg-amber-400 active:scale-[0.98]"
            >
              ไปกรอกข้อมูลโบรกเกอร์
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
