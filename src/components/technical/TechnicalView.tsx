import React, { useState } from 'react';
import {
  Award,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  PauseCircle,
  Play,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import { FLAT_BY_OPTIONS } from '../../data/knowledgeLibrary';
import type { FlatByRule } from '../../types/trading';
import { BotStatusBadge, RiskBadge, formatUptime } from '../common/StatusBadge';

/**
 * Dropdown choices: the presets plus the plan's own value and the value in use.
 * Cockpit sliders allow values between presets (e.g. 1.8R), and a <select> with no
 * matching option shows its first one instead.
 */
function dropdownChoices(presets: number[], ...values: (number | undefined)[]): number[] {
  const known = values.filter((v) => v !== undefined);
  return [...new Set([...presets, ...known])].sort((a, b) => a - b);
}

export const TechnicalView: React.FC = () => {
  const {
    role,
    setActiveTab,
    activeCustomer,
    plans,
    allMasterPlans,
    selectedPlan,
    selectPlan,
    personalPlans,
    activePersonalPlanId,
    activePersonalPlan,
    savePersonalPlan,
    loadPersonalPlan,
    deletePersonalPlan,
    resetToMasterPlan,
    activeIndicators,
    toggleIndicator,
    updateIndicatorParam,
    isPlanCustomized,
    hasUnsavedTechnicalChanges,
    applyTechnicalConfig,
    riskGuard,
    updateRiskGuard,
    botStatus,
    uptimeSeconds,
    setStartModalOpen,
    setStopModalOpen,
    pauseBot,
    activeAccount,
    brokerCredentials,
    isBrokerConfigured,
  } = useTrading();

  const [mobileSection, setMobileSection] = useState<'plan' | 'indicators' | 'risk'>('plan');
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [personalName, setPersonalName] = useState('');
  const [personalNote, setPersonalNote] = useState('');

  const coreIndicators = activeIndicators.filter((i) => i.category === 'core');
  const addonIndicators = activeIndicators.filter((i) => i.category === 'addon');

  // Empty state if Admin has not granted any Plan to this customer
  if (plans.length === 0 || !selectedPlan) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-2xl border border-amber-500/30 bg-white p-6 text-center shadow-sm dark:bg-[#111827]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            ยังไม่มี Plan ที่ได้รับสิทธิ์ใช้งาน
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-slate-400">
            บัญชีของ{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {activeCustomer.fullName}
            </span>{' '}
            ({activeCustomer.id}) ยังไม่ได้รับสิทธิ์ Master Trade Plan จากผู้ดูแลระบบ กรุณาติดต่อ Admin เพื่อเปิดสิทธิ์แผนการเทรด
          </p>
          {role === 'admin' && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <ShieldCheck className="h-4 w-4" />
              ไปหน้า Admin Register เพื่อเปิดสิทธิ์ Plan
            </button>
          )}
        </div>
      </div>
    );
  }

  const openSavePersonalModal = () => {
    setPersonalName(
      activePersonalPlan ? activePersonalPlan.name : `${selectedPlan.name} (สูตรส่วนตัว)`
    );
    setPersonalNote(activePersonalPlan?.note ?? '');
    setSaveModalOpen(true);
  };

  const handleSaveAsNewPersonal = (e: React.FormEvent) => {
    e.preventDefault();
    savePersonalPlan(personalName, personalNote);
    setSaveModalOpen(false);
  };

  const handleOverwritePersonal = () => {
    if (!activePersonalPlan) return;
    savePersonalPlan(personalName, personalNote, activePersonalPlan.id);
    setSaveModalOpen(false);
  };

  const canReset = isPlanCustomized || Boolean(activePersonalPlan) || hasUnsavedTechnicalChanges;
  const masterGate = selectedPlan.cockpit?.dayTraderGate;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Start / Stop Engine Master Control Bar */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                ควบคุมกลยุทธ์ & บอท EA (Technical)
              </h1>
              <BotStatusBadge status={botStatus} />
              {activePersonalPlan && (
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/35 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-600 dark:text-violet-300">
                  <BookmarkCheck className="h-3 w-3" />
                  Plan ส่วนตัว: {activePersonalPlan.name}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              แผนหลัก:{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {selectedPlan.name}
              </span>{' '}
              • บัญชี <span className="font-mono-num">#{activeAccount.accountNumber}</span> (
              {isBrokerConfigured ? brokerCredentials.brokerName : 'ยังไม่กรอกโบรกเกอร์'}) •{' '}
              <span className="font-mono-num inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-sky-500" />
                {formatUptime(uptimeSeconds)}
              </span>
            </p>
          </div>

          {/* Tactile Start / Soft-Stop / Stop Controls */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            {botStatus !== 'running' ? (
              <button
                type="button"
                onClick={() => setStartModalOpen(true)}
                className={`col-span-2 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition active:scale-[0.98] sm:col-span-1 ${
                  isBrokerConfigured
                    ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/25 hover:bg-emerald-400'
                    : 'border border-amber-500/40 bg-amber-500/15 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300'
                }`}
              >
                {isBrokerConfigured ? (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    {botStatus === 'paused' ? 'Resume (ทำงานต่อ)' : 'Start EA'}
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    กรอกโบรกเกอร์ก่อน Start
                  </>
                )}
              </button>
            ) : (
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
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-rose-500/25 transition hover:bg-rose-400 active:scale-[0.98] sm:text-sm"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop EA
                </button>
              </>
            )}

            <button
              type="button"
              onClick={applyTechnicalConfig}
              disabled={!hasUnsavedTechnicalChanges}
              className={`col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition sm:col-span-1 sm:text-sm ${
                hasUnsavedTechnicalChanges
                  ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/25 hover:bg-sky-400 active:scale-[0.98]'
                  : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-600'
              }`}
            >
              <Save className="h-4 w-4" />
              {hasUnsavedTechnicalChanges ? 'ซิงค์ค่าไป EA' : 'ซิงค์ล่าสุดแล้ว'}
            </button>
          </div>
        </div>

        {/* User Personal Plan Save / Reset Action Bar */}
        <div className="mt-4 flex flex-col gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/60">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {activePersonalPlan
                ? `กำลังใช้ Plan ส่วนตัว "${activePersonalPlan.name}" (อ้างอิง ${selectedPlan.name})`
                : isPlanCustomized
                ? `ปรับแต่งค่าเพิ่มจาก Master Plan "${selectedPlan.name}" แล้ว`
                : `กำลังใช้ค่ามาตรฐานจาก Master Plan "${selectedPlan.name}"`}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              สามารถบันทึกชุด Indicator & Risk Guard ที่ปรับไว้เป็น Plan ส่วนตัว หรือ Reset กลับค่าเริ่มต้นได้ตลอดเวลา
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openSavePersonalModal}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-violet-500 active:scale-[0.98] sm:flex-initial"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              บันทึกเป็น Plan ส่วนตัว
            </button>

            <button
              type="button"
              onClick={resetToMasterPlan}
              disabled={!canReset}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-initial dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset กลับค่า Master
            </button>
          </div>
        </div>
      </section>

      {/* Mobile Sub-Section Switcher */}
      <div className="flex gap-1.5 rounded-xl border border-slate-200/80 bg-white p-1 lg:hidden dark:border-slate-800 dark:bg-[#111827]">
        {[
          { id: 'plan' as const, label: `1. Plan (${plans.length})` },
          { id: 'indicators' as const, label: '2. ปรับ Indicator' },
          { id: 'risk' as const, label: '3. Risk Guard' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobileSection(tab.id)}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
              mobileSection === tab.id
                ? 'bg-sky-500 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Responsive Split Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN: Personal Plans + Entitled Master Plans + Risk Guard */}
        <div
          className={`space-y-5 lg:col-span-5 ${
            mobileSection === 'indicators' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* User's Saved Personal Plans Section */}
          {personalPlans.length > 0 && (
            <section
              className={`space-y-2.5 rounded-2xl border border-violet-500/30 bg-violet-500/[0.04] p-4 dark:bg-violet-500/[0.06] ${
                mobileSection === 'risk' ? 'hidden lg:block' : 'block'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <BookmarkCheck className="h-4 w-4 text-violet-500" />
                  Plan ส่วนตัวของฉัน ({personalPlans.length})
                </h2>
                <span className="text-[11px] text-violet-600 dark:text-violet-300">
                  แตะเพื่อเลือกใช้
                </span>
              </div>

              <div className="space-y-2">
                {personalPlans.map((pp) => {
                  const isActive = activePersonalPlanId === pp.id;
                  const onCount = pp.indicators.filter((i) => i.enabled).length;
                  return (
                    <div
                      key={pp.id}
                      className={`rounded-xl border p-3 transition ${
                        isActive
                          ? 'border-violet-500 bg-white ring-1 ring-violet-500/40 dark:bg-[#131a2e]'
                          : 'border-slate-200/80 bg-white/85 hover:border-violet-400/50 dark:border-slate-800 dark:bg-[#111827]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => loadPersonalPlan(pp.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                              {pp.name}
                            </span>
                            <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-300">
                              ส่วนตัว
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            อ้างอิง: {pp.basePlanName} ({pp.basePlanVersion}) • {onCount} Indicators •
                            Risk {pp.riskGuard.riskPercentPerTrade}%
                          </p>
                          {pp.note && (
                            <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                              “{pp.note}”
                            </p>
                          )}
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          {isActive ? (
                            <span className="rounded-lg bg-violet-600 px-2 py-1 text-[10px] font-bold text-white">
                              ใช้งานอยู่
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => loadPersonalPlan(pp.id)}
                              className="rounded-lg border border-violet-500/35 px-2 py-1 text-[10px] font-semibold text-violet-600 hover:bg-violet-500/10 dark:text-violet-300"
                            >
                              ใช้สูตรนี้
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deletePersonalPlan(pp.id)}
                            title="ลบ Plan ส่วนตัว"
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Entitled Master Trade Plans Catalog */}
          <section
            className={`space-y-3 ${mobileSection === 'risk' ? 'hidden lg:block' : 'block'}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                  <Award className="h-4 w-4 text-sky-500" />
                  Plan ที่คุณมีสิทธิ์ใช้งาน
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  แสดงเฉพาะรูปแบบการเทรดของ {activeCustomer.fullName} ตามสิทธิ์ที่ Admin กำหนด
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/[0.12] px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                ได้รับสิทธิ์ {plans.length} แผน
              </span>
            </div>

            <div className="space-y-3">
              {plans.map((plan) => {
                const isSelected = plan.id === selectedPlan.id && !activePersonalPlan;
                const isBaseOfPersonal = plan.id === selectedPlan.id && Boolean(activePersonalPlan);
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => selectPlan(plan.id)}
                    className={`group w-full rounded-2xl border p-4 text-left transition-all ${
                      isSelected
                        ? 'border-sky-500 bg-sky-500/[0.06] ring-1 ring-sky-500/40 dark:bg-sky-500/[0.08]'
                        : isBaseOfPersonal
                        ? 'border-violet-500/45 bg-violet-500/[0.04]'
                        : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {plan.name}
                          </span>
                          <span className="font-mono-num rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {plan.version}
                          </span>
                          <RiskBadge level={plan.riskLevel} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {plan.subtitle}
                        </p>
                      </div>

                      <div
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                          isSelected
                            ? 'border-sky-500 bg-sky-500 text-white'
                            : isBaseOfPersonal
                            ? 'border-violet-500 bg-violet-500 text-white'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {(isSelected || isBaseOfPersonal) && (
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800/90 dark:text-slate-200">
                        <Sparkles className="h-3 w-3 text-amber-500" />
                        {plan.masterName}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {plan.symbols.join(' / ')} • {plan.timeframe}
                      </span>
                      <span className="ml-auto inline-flex items-center gap-1 text-slate-400">
                        <Users className="h-3 w-3" />
                        {plan.activeSubscribers.toLocaleString()}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-900/70">
                      <div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">อ้างอิง/เดือน</p>
                        <p className="font-mono-num mt-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          {plan.monthlyReturnRange}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">Win Rate</p>
                        <p className="font-mono-num mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
                          {plan.winRate}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">Max DD</p>
                        <p className="font-mono-num mt-0.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                          {plan.maxDrawdown}%
                        </p>
                      </div>
                    </div>

                    {(isSelected || isBaseOfPersonal) && (
                      <p className="mt-2.5 border-t border-sky-500/20 pt-2.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {plan.description}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                {plans.length < allMasterPlans.length
                  ? 'ต้องการเปิดใช้งาน Plan อื่นเพิ่มเติม กรุณาติดต่อ Admin'
                  : 'บัญชีนี้ได้รับสิทธิ์ใช้งานครบทุก Plan แล้ว'}
              </span>
              {role === 'admin' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('cockpit')}
                  className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  เปิด Cockpit สร้าง/แก้ Plan →
                </button>
              )}
            </div>
          </section>

          {/* Risk Guard & Day-Trader Exit Guard */}
          <section
            className={`rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-[#111827] ${
              mobileSection === 'plan' ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="mb-3.5 flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <ShieldAlert className="h-4 w-4 text-amber-500" />
                  Risk Guard & การคุมความเสี่ยง
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  เกราะป้องกันพอร์ตอัตโนมัติ (บันทึกคู่กับ Plan ส่วนตัวได้)
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  รูปแบบการคำนวณ Lot Size
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {[
                    { id: 'auto_risk' as const, label: 'Auto % Risk (แนะนำ)' },
                    { id: 'fixed' as const, label: 'Fixed Lot คงที่' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateRiskGuard({ lotMode: opt.id })}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        riskGuard.lotMode === opt.id
                          ? 'border-sky-500 bg-sky-500/[0.12] text-sky-600 dark:text-sky-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {riskGuard.lotMode === 'auto_risk' ? (
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300">ความเสี่ยงต่อออเดอร์</span>
                    <span className="font-mono-num font-bold text-sky-600 dark:text-sky-400">
                      {riskGuard.riskPercentPerTrade}% / ออเดอร์
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={5}
                    step={0.25}
                    value={riskGuard.riskPercentPerTrade}
                    onChange={(e) =>
                      updateRiskGuard({ riskPercentPerTrade: parseFloat(e.target.value) })
                    }
                    className="eabym-slider mt-2 w-full bg-slate-200 dark:bg-slate-800"
                  />
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300">ขนาด Lot คงที่</span>
                    <span className="font-mono-num font-bold text-sky-600 dark:text-sky-400">
                      {riskGuard.fixedLot.toFixed(2)} Lot
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.01}
                    max={1.0}
                    step={0.01}
                    value={riskGuard.fixedLot}
                    onChange={(e) => updateRiskGuard({ fixedLot: parseFloat(e.target.value) })}
                    className="eabym-slider mt-2 w-full bg-slate-200 dark:bg-slate-800"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">
                    หยุดบอทอัตโนมัติเมื่อขาดทุนต่อวันเกิน
                  </span>
                  <span className="font-mono-num font-bold text-rose-500">
                    -{riskGuard.maxDailyLossPercent.toFixed(1)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={0.5}
                  value={riskGuard.maxDailyLossPercent}
                  onChange={(e) =>
                    updateRiskGuard({ maxDailyLossPercent: parseFloat(e.target.value) })
                  }
                  className="eabym-slider mt-2 w-full bg-slate-200 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    R:R ขั้นต่ำ (Exit Planner)
                  </label>
                  <select
                    value={riskGuard.minRewardRisk}
                    onChange={(e) => updateRiskGuard({ minRewardRisk: Number(e.target.value) })}
                    className="font-mono-num mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {dropdownChoices(
                      [1.0, 1.5, 2.0, 2.5, 3.0],
                      masterGate?.minRewardRisk,
                      riskGuard.minRewardRisk
                    ).map((r) => (
                      <option key={r} value={r}>
                        {r.toFixed(1)}R (BE {((1 / (1 + r)) * 100).toFixed(0)}%)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    เทรดสูงสุดต่อวัน
                  </label>
                  <select
                    value={riskGuard.maxTradesPerDay}
                    onChange={(e) => updateRiskGuard({ maxTradesPerDay: Number(e.target.value) })}
                    className="font-mono-num mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {dropdownChoices(
                      [2, 3, 4, 6, 8, 10, 15],
                      masterGate?.maxTradesPerDay,
                      riskGuard.maxTradesPerDay
                    ).map((n) => (
                      <option key={n} value={n}>
                        {n} ไม้/วัน
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    ออเดอร์เปิดพร้อมกันสูงสุด
                  </label>
                  <select
                    value={riskGuard.maxOpenOrders}
                    onChange={(e) => updateRiskGuard({ maxOpenOrders: Number(e.target.value) })}
                    className="font-mono-num mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {dropdownChoices(
                      [1, 2, 3, 4, 5, 6, 8, 10],
                      selectedPlan.defaultMaxOrders,
                      riskGuard.maxOpenOrders
                    ).map((n) => (
                      <option key={n} value={n}>
                        {n} ออเดอร์
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    งดเทรดก่อน/หลังข่าวแดง
                  </label>
                  <select
                    value={riskGuard.newsFilterMinutes}
                    onChange={(e) =>
                      updateRiskGuard({ newsFilterMinutes: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value={0}>ปิดตัวกรองข่าว</option>
                    <option value={15}>±15 นาที</option>
                    <option value={30}>±30 นาที (แนะนำ)</option>
                    <option value={60}>±60 นาที</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  เวลาปิดสถานะบังคับ (Flat-by Window)
                </label>
                <select
                  value={riskGuard.flatBy}
                  onChange={(e) => updateRiskGuard({ flatBy: e.target.value as FlatByRule })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  {FLAT_BY_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  ช่วงเวลาตลาดที่อนุญาตให้ EA เทรด
                </label>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'all' as const, label: '24 ชม.' },
                    { id: 'london_ny' as const, label: 'London + NY' },
                    { id: 'asian_london' as const, label: 'Asian + LDN' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => updateRiskGuard({ sessionFilter: s.id })}
                      className={`rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                        riskGuard.sessionFilter === s.id
                          ? 'border-sky-500 bg-sky-500/[0.12] text-sky-600 dark:text-sky-300'
                          : 'border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Core & Add-on Indicator Customizer (Config Focus — No Chart) */}
        <div
          className={`space-y-4 lg:col-span-7 ${
            mobileSection !== 'indicators' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Compact Active Config Summary Strip */}
          <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm sm:p-4 dark:border-slate-800 dark:bg-[#111827]">
            <div className="rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-900/70">
              <p className="text-[10px] text-slate-500 dark:text-slate-400">โหมดแผนปัจจุบัน</p>
              <p className="mt-0.5 truncate text-xs font-bold text-slate-900 dark:text-white">
                {activePersonalPlan ? activePersonalPlan.name : selectedPlan.name}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-900/70">
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Indicators เปิดใช้</p>
              <p className="font-mono-num mt-0.5 text-xs font-bold text-sky-600 dark:text-sky-400">
                {activeIndicators.filter((i) => i.enabled).length} / {activeIndicators.length} ตัว
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-900/70">
              <p className="text-[10px] text-slate-500 dark:text-slate-400">สถานะค่า Config</p>
              <p
                className={`mt-0.5 text-xs font-bold ${
                  activePersonalPlan
                    ? 'text-violet-500'
                    : hasUnsavedTechnicalChanges || isPlanCustomized
                    ? 'text-amber-500'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {activePersonalPlan
                  ? 'Plan ส่วนตัว'
                  : hasUnsavedTechnicalChanges
                  ? 'ปรับแต่งรอเซฟ'
                  : isPlanCustomized
                  ? 'ปรับแต่งเพิ่มแล้ว'
                  : 'ค่า Master'}
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3.5 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-sky-500" />
                  <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                    ปรับแต่ง Indicator เพิ่มจาก Plan
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  ปรับค่าแล้วกด <strong className="text-violet-500">บันทึกเป็น Plan ส่วนตัว</strong> หรือกด{' '}
                  <strong>Reset กลับค่า Master</strong> ได้ตลอดเวลา
                </p>
              </div>

              <div className="flex items-center gap-2">
                {isPlanCustomized ? (
                  <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                    Customized
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Master Default
                  </span>
                )}

                <button
                  type="button"
                  onClick={resetToMasterPlan}
                  disabled={!canReset}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3 w-3" />
                  คืนค่า Master
                </button>
              </div>
            </div>

            {/* Core Indicators Group */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  Core Indicators ของ Plan ({coreIndicators.length})
                </h3>
                <span className="text-[11px] text-slate-400">
                  ปรับแต่งละเอียดได้ภายใต้ช่วงที่แนะนำ
                </span>
              </div>

              {coreIndicators.map((ind) => (
                <div
                  key={ind.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num rounded-md bg-sky-500/15 px-2 py-0.5 text-xs font-bold text-sky-600 dark:text-sky-300">
                          {ind.code}
                        </span>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {ind.name}
                        </h4>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {ind.description}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-500/[0.12] px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                      Core ON
                    </span>
                  </div>

                  <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {ind.params.map((param) => {
                      const changed = param.value !== param.defaultValue;
                      const outOfRecommended =
                        param.recommendedRange &&
                        (param.value < param.recommendedRange[0] ||
                          param.value > param.recommendedRange[1]);

                      return (
                        <div
                          key={param.key}
                          className="rounded-lg border border-slate-200/70 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950/50"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {param.label}
                            </span>
                            <span
                              className={`font-mono-num font-bold ${
                                outOfRecommended
                                  ? 'text-amber-500'
                                  : changed
                                  ? 'text-sky-500'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {param.value}
                              {param.unit ?? ''}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={param.min}
                            max={param.max}
                            step={param.step}
                            value={param.value}
                            onChange={(e) =>
                              updateIndicatorParam(ind.id, param.key, parseFloat(e.target.value))
                            }
                            className="eabym-slider mt-2 w-full bg-slate-200 dark:bg-slate-800"
                          />
                          <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                            <span>
                              Master: <strong className="font-mono-num">{param.defaultValue}</strong>
                            </span>
                            {param.recommendedRange && (
                              <span
                                className={
                                  outOfRecommended ? 'font-medium text-amber-500' : ''
                                }
                              >
                                แนะนำ {param.recommendedRange[0]}–{param.recommendedRange[1]}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Add-on Filter Indicators Group */}
            <div className="mt-5 space-y-3 border-t border-slate-200/80 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  Add-on Indicators ปรับเพิ่มได้ ({addonIndicators.filter((i) => i.enabled).length}/
                  {addonIndicators.length} เปิดอยู่)
                </h3>
                <span className="text-[11px] text-slate-400">เปิด/ปิดตัวกรองเสริมเพิ่มเติม</span>
              </div>

              {addonIndicators.map((ind) => (
                <div
                  key={ind.id}
                  className={`rounded-xl border p-3.5 transition ${
                    ind.enabled
                      ? 'border-sky-500/35 bg-sky-500/[0.04] dark:bg-sky-500/[0.06]'
                      : 'border-slate-200/80 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-900/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-mono-num rounded-md px-2 py-0.5 text-xs font-bold ${
                            ind.enabled
                              ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                              : 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {ind.code}
                        </span>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {ind.name}
                        </h4>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {ind.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={ind.enabled}
                      onClick={() => toggleIndicator(ind.id)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                        ind.enabled ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                          ind.enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {ind.enabled && (
                    <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {ind.params.map((param) => (
                        <div
                          key={param.key}
                          className="rounded-lg border border-slate-200/70 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950/50"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {param.label}
                            </span>
                            <span className="font-mono-num font-bold text-sky-600 dark:text-sky-400">
                              {param.value}
                              {param.unit ?? ''}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={param.min}
                            max={param.max}
                            step={param.step}
                            value={param.value}
                            onChange={(e) =>
                              updateIndicatorParam(ind.id, param.key, parseFloat(e.target.value))
                            }
                            className="eabym-slider mt-2 w-full bg-slate-200 dark:bg-slate-800"
                          />
                          <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                            <span>Min {param.min}</span>
                            <span>ค่าเริ่มต้น {param.defaultValue}</span>
                            <span>Max {param.max}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Save as Personal Plan Modal */}
      {saveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <form
            onSubmit={handleSaveAsNewPersonal}
            className="w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="mb-4 flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-500">
                  <BookmarkPlus className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    บันทึกเป็น Plan ส่วนตัว
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    อ้างอิงจาก {selectedPlan.name} ({selectedPlan.version})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  ชื่อ Plan ส่วนตัว *
                </label>
                <input
                  type="text"
                  required
                  value={personalName}
                  onChange={(e) => setPersonalName(e.target.value)}
                  placeholder="เช่น Gold Scalper สูตรเสี่ยงต่ำของฉัน"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  โน้ตช่วยจำ (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  value={personalNote}
                  onChange={(e) => setPersonalNote(e.target.value)}
                  placeholder="เช่น เพิ่ม ADX ≥ 25 และตั้ง Risk 1%/ไม้"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                ค่าที่จะบันทึก: <strong>{activeIndicators.filter((i) => i.enabled).length} Indicators</strong> (
                {activeIndicators
                  .filter((i) => i.enabled)
                  .map((i) => i.code)
                  .join(', ')}
                ) • Risk{' '}
                <strong>
                  {riskGuard.lotMode === 'auto_risk'
                    ? `${riskGuard.riskPercentPerTrade}%/ไม้`
                    : `${riskGuard.fixedLot} Lot`}
                </strong>{' '}
                • Max DD <strong>{riskGuard.maxDailyLossPercent}%</strong> • R:R{' '}
                <strong>{riskGuard.minRewardRisk}R</strong>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              {activePersonalPlan && (
                <button
                  type="button"
                  onClick={handleOverwritePersonal}
                  className="flex-1 rounded-xl border border-violet-500/40 bg-violet-500/10 py-2.5 text-xs font-bold text-violet-600 hover:bg-violet-500/20 dark:text-violet-300"
                >
                  อัปเดตทับสูตรเดิม
                </button>
              )}
              <button
                type="submit"
                className="flex-1 rounded-xl bg-violet-600 py-2.5 text-xs font-bold text-white shadow-md hover:bg-violet-500"
              >
                {activePersonalPlan ? 'บันทึกเป็นสูตรใหม่' : 'ยืนยันบันทึก Plan ส่วนตัว'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
