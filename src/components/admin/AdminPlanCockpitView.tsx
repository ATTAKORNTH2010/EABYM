import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  Compass,
  Copy,
  Cpu,
  Flame,
  Gauge,
  Layers,
  Pencil,
  Plus,
  Radar,
  Save,
  ShieldAlert,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import {
  AVAILABLE_SYMBOLS,
  AVAILABLE_TIMEFRAMES,
  CANDLESTICK_PATTERNS,
  FLAT_BY_OPTIONS,
  KNOWLEDGE_INDICATOR_LIBRARY,
  MTF_PROFILES,
  SL_RULE_OPTIONS,
  STRATEGY_STYLES,
  TRIGGER_CODES,
  computePlanConfigHash,
  createDefaultCockpitPreset,
  instantiateIndicatorFromTemplate,
  isTriggerOnly,
  planProblems,
  templateOf,
} from '../../data/knowledgeLibrary';
import { timeframeProblem } from '../../data/marketHours';
import type { AdminData, PlanInput } from '../../types/api';
import type {
  FlatByRule,
  IndicatorConfig,
  MasterPlan,
  MtfProfile,
  SlRule,
  TriggerCode,
} from '../../types/trading';
import { RiskBadge } from '../common/StatusBadge';

interface PlanDraft extends PlanInput {
  editingId: string | null; // null = Creating New Plan (Full Unfolded Flight Deck)
}

/** The values the Cockpit sets now. An older plan can also hold some that have moved or gone since. */
function valuesNow<T extends object>(now: T, saved: T): T {
  const names = Object.keys(now) as (keyof T)[];
  return Object.fromEntries(names.map((name) => [name, saved[name]])) as T;
}

function planToDraft(plan: MasterPlan): PlanDraft {
  const preset = createDefaultCockpitPreset();
  return {
    editingId: plan.id,
    name: plan.name,
    version: plan.version,
    subtitle: plan.subtitle,
    description: plan.description,
    situation: plan.situation,
    masterName: plan.masterName,
    masterBadge: plan.masterBadge,
    riskLevel: plan.riskLevel,
    symbols: [...plan.symbols],
    timeframe: plan.timeframe,
    style: plan.style,
    monthlyReturnRange: plan.monthlyReturnRange,
    minCapitalUsd: plan.minCapitalUsd,
    defaultLot: plan.defaultLot,
    defaultRiskPercent: plan.defaultRiskPercent,
    defaultMaxOrders: plan.defaultMaxOrders,
    indicators: plan.indicators.map((ind) => {
      const now = templateOf(ind.code)?.params ?? ind.params;
      return { ...ind, params: ind.params.filter(({ key }) => now.some((p) => p.key === key)) };
    }),
    cockpit: plan.cockpit
      ? {
          candlestick: valuesNow(preset.candlestick, plan.cockpit.candlestick),
          priceAction: valuesNow(preset.priceAction, plan.cockpit.priceAction),
          dayTraderGate: valuesNow(preset.dayTraderGate, plan.cockpit.dayTraderGate),
          trigger: plan.cockpit.trigger,
        }
      : preset,
  };
}

function createEmptyDraft(masterName: string): PlanDraft {
  const defaultIndicators: IndicatorConfig[] = [
    instantiateIndicatorFromTemplate(KNOWLEDGE_INDICATOR_LIBRARY[0], 'core', true), // CANDLE
    instantiateIndicatorFromTemplate(KNOWLEDGE_INDICATOR_LIBRARY[1], 'core', true), // PA_MTF
    instantiateIndicatorFromTemplate(KNOWLEDGE_INDICATOR_LIBRARY[6], 'core', true), // ATR
    instantiateIndicatorFromTemplate(KNOWLEDGE_INDICATOR_LIBRARY[2], 'addon', false), // SR_ZONE
    instantiateIndicatorFromTemplate(KNOWLEDGE_INDICATOR_LIBRARY[3], 'addon', false), // ORB
  ];

  return {
    editingId: null,
    name: 'XAU Price Action Sniper',
    version: 'v1.0',
    subtitle: 'แผนสร้างใหม่จากคลังความรู้ Basic-Trade + Day-Trader Risk Gate',
    description:
      'ผสานการอ่านโครงสร้างตลาด MTF + แท่งเทียนยืนยันแท่งปิด (shift 1) และผ่าน Risk Gate คุม R:R และลิมิตรายวันก่อนเปิดออเดอร์ทุกไม้',
    situation: null,
    masterName,
    masterBadge: 'KB Certified',
    riskLevel: 'medium',
    symbols: ['XAUUSD'],
    timeframe: 'M15',
    style: 'Price Action + Candlestick',
    monthlyReturnRange: '',
    minCapitalUsd: 1000,
    defaultLot: 0.1,
    defaultRiskPercent: 1.0,
    defaultMaxOrders: 3,
    indicators: defaultIndicators,
    cockpit: createDefaultCockpitPreset(),
  };
}

/** Reusable Tactile Aircraft Toggle Switch */
const CockpitToggle: React.FC<{
  checked: boolean;
  onChange: () => void;
  label: string;
  sublabel?: string;
  accent?: 'emerald' | 'cyan' | 'amber' | 'rose';
  locked?: boolean;
}> = ({ checked, onChange, label, sublabel, accent = 'emerald', locked = false }) => {
  const ledClass = {
    emerald: checked ? 'bg-emerald-400 cockpit-led-green' : 'bg-slate-600',
    cyan: checked ? 'bg-sky-400 cockpit-led-cyan' : 'bg-slate-600',
    amber: checked ? 'bg-amber-400 cockpit-led-amber' : 'bg-slate-600',
    rose: checked ? 'bg-rose-400 cockpit-led-rose' : 'bg-slate-600',
  }[accent];

  const trackClass = {
    emerald: checked ? 'bg-emerald-500/80 border-emerald-400/60' : 'bg-slate-800 border-slate-700',
    cyan: checked ? 'bg-sky-500/80 border-sky-400/60' : 'bg-slate-800 border-slate-700',
    amber: checked ? 'bg-amber-500/80 border-amber-400/60' : 'bg-slate-800 border-slate-700',
    rose: checked ? 'bg-rose-500/80 border-rose-400/60' : 'bg-slate-800 border-slate-700',
  }[accent];

  return (
    <button
      type="button"
      disabled={locked}
      onClick={() => !locked && onChange()}
      className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
        checked
          ? 'border-slate-700 bg-slate-900/90 text-white'
          : 'border-slate-800/90 bg-slate-950/60 text-slate-400 hover:border-slate-700'
      } ${locked ? 'cursor-not-allowed opacity-90' : 'cursor-pointer'}`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className={`h-2 w-2 shrink-0 rounded-full transition-all ${ledClass}`} />
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-slate-100">{label}</p>
          {sublabel && <p className="truncate text-[10px] text-slate-400">{sublabel}</p>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <span className="font-mono-num text-[9px] font-bold tracking-wider uppercase text-slate-300">
          {locked ? 'LOCKED' : checked ? 'ON' : 'OFF'}
        </span>
        <div
          className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors ${trackClass}`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
              checked ? 'translate-x-4' : 'translate-x-0.5'
            }`}
          />
        </div>
      </div>
    </button>
  );
};

/** Reusable Calibrated Cockpit Slider Gauge */
const CockpitSlider: React.FC<{
  label: string;
  code?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (val: number) => void;
  accentText?: string;
}> = ({
  label,
  code,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
  accentText = 'text-sky-400',
}) => {
  const pct = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/75 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium text-slate-200">{label}</p>
          {code && <p className="font-mono-num text-[9px] text-slate-500">{code}</p>}
        </div>
        <span
          className={`font-mono-num shrink-0 rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs font-bold ${accentText}`}
        >
          {value}
          {unit}
        </span>
      </div>

      <div className="relative mt-2">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="eabym-slider w-full bg-slate-800"
          style={{
            background: `linear-gradient(to right, #0284c7 0%, #38bdf8 ${pct}%, #1e293b ${pct}%, #1e293b 100%)`,
          }}
        />
      </div>

      <div className="font-mono-num mt-1 flex justify-between text-[9px] text-slate-500">
        <span>
          {min}
          {unit}
        </span>
        <span>
          {max}
          {unit}
        </span>
      </div>
    </div>
  );
};

export const AdminPlanCockpitView: React.FC<{ admin: AdminData }> = ({ admin }) => {
  const { plans: allMasterPlans, customers } = admin;
  const { session, saveMasterPlan, deleteMasterPlan, pushToast, isBusy } = useTrading();
  const adminName = session?.user?.displayName ?? '';

  /** The first plan, or a new one while there are none */
  const firstDraft = (plans: MasterPlan[]): PlanDraft =>
    plans.length > 0 ? planToDraft(plans[0]) : createEmptyDraft(adminName);

  const [draft, setDraft] = useState<PlanDraft>(() => firstDraft(allMasterPlans));
  const [libFilter, setLibFilter] = useState<'all' | 'Basic-Trade' | 'Day-Trader' | 'Classic'>(
    'all'
  );
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const isNewMode = draft.editingId === null;

  const configHash = useMemo(() => computePlanConfigHash(draft), [draft]);
  const problems = useMemo(() => planProblems(draft), [draft]);
  const cannotStart = timeframeProblem(draft.timeframe);

  const breakEvenPct = useMemo(() => {
    const r = draft.cockpit.dayTraderGate.minRewardRisk;
    return ((1 / (1 + r)) * 100).toFixed(1);
  }, [draft.cockpit.dayTraderGate.minRewardRisk]);

  const handleLoadPlan = (plan: MasterPlan) => {
    setDraft(planToDraft(plan));
  };

  const scrollToBay = (bayId: string) => {
    document.getElementById(bayId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /**
   * The settings start below the plan list, out of sight on a phone. Takes the Admin to them, with
   * the plan name ready to type where there is a mouse (a phone would open its keyboard).
   */
  const showSettings = () => {
    window.requestAnimationFrame(() => {
      scrollToBay('cockpit-bay-01');
      if (!window.matchMedia('(pointer: fine)').matches) return;
      const name = document.getElementById('cockpit-plan-name');
      if (name instanceof HTMLInputElement) {
        name.focus({ preventScroll: true });
        name.select();
      }
    });
  };

  const handleNewPlan = () => {
    // A new plan already open keeps what the Admin has set so far
    if (!isNewMode) {
      setDraft(createEmptyDraft(adminName));
      pushToast({
        type: 'info',
        title: 'เริ่มสร้าง Plan ใหม่',
        description: 'ตั้งชื่อและค่าในหมวด BAY 01–05 แล้วกด สร้างและบันทึก Plan ใหม่',
      });
    }
    showSettings();
  };

  const handleCloneCurrent = () => {
    setDraft((prev) => ({
      ...prev,
      editingId: null,
      name: `${prev.name} (Copy)`,
      version: 'v1.0',
    }));
    pushToast({
      type: 'info',
      title: 'คัดลอกค่าเข้าสู่โหมดสร้าง Plan ใหม่แล้ว',
      description: 'ตั้งชื่อใหม่และปรับค่าในหมวด BAY 01–05 แล้วกด สร้างและบันทึก Plan ใหม่',
    });
    showSettings();
  };

  const handleSavePlan = async () => {
    if (!draft.name.trim()) {
      pushToast({ type: 'warning', title: 'กรุณาระบุชื่อ Plan' });
      return;
    }
    if (draft.symbols.length === 0) {
      pushToast({ type: 'warning', title: 'กรุณาเลือกอย่างน้อย 1 คู่เงิน (Symbol)' });
      return;
    }
    if (draft.indicators.length === 0) {
      pushToast({ type: 'warning', title: 'กรุณาเพิ่มอย่างน้อย 1 Indicator เข้า Plan' });
      return;
    }
    if (problems.length > 0) {
      pushToast({
        type: 'warning',
        title: 'Plan นี้ยังเปิดออเดอร์ไม่ได้ จึงยังไม่บันทึก',
        description: problems[0],
      });
      return;
    }

    const { editingId, ...values } = draft;
    const subtitle = draft.subtitle.trim() || 'กลยุทธ์ที่ออกแบบจากคลังความรู้ EABYM';
    const saved = await saveMasterPlan(editingId, {
      ...values,
      name: draft.name.trim(),
      version: draft.version.trim() || 'v1.0',
      subtitle,
      description: draft.description.trim() || subtitle,
      masterName: draft.masterName.trim() || adminName,
      masterBadge: draft.masterBadge.trim() || 'KB Certified',
      monthlyReturnRange: draft.monthlyReturnRange.trim() || '-',
    });
    const stored = saved?.admin.plans.find((plan) => plan.id === saved.planId);
    if (stored) setDraft(planToDraft(stored));
  };

  const planToDelete = allMasterPlans.find((plan) => plan.id === deleteConfirmId);
  const handleConfirmDelete = async () => {
    if (!planToDelete) return;
    setDeleteConfirmId(null);
    const left = await deleteMasterPlan(planToDelete);
    if (left) setDraft(firstDraft(left.plans));
  };

  const toggleSymbol = (sym: string) => {
    setDraft((prev) => ({
      ...prev,
      symbols: prev.symbols.includes(sym)
        ? prev.symbols.filter((s) => s !== sym)
        : [...prev.symbols, sym],
    }));
  };

  const togglePattern = (patternId: string) => {
    setDraft((prev) => {
      const exists = prev.cockpit.candlestick.patterns.includes(patternId);
      return {
        ...prev,
        cockpit: {
          ...prev.cockpit,
          candlestick: {
            ...prev.cockpit.candlestick,
            patterns: exists
              ? prev.cockpit.candlestick.patterns.filter((id) => id !== patternId)
              : [...prev.cockpit.candlestick.patterns, patternId],
          },
        },
      };
    });
  };

  const addIndicatorToPlan = (templateId: string) => {
    const tpl = KNOWLEDGE_INDICATOR_LIBRARY.find((t) => t.id === templateId);
    if (!tpl) return;
    if (draft.indicators.some((i) => i.id === tpl.id)) return;
    setDraft((prev) => ({
      ...prev,
      indicators: [...prev.indicators, instantiateIndicatorFromTemplate(tpl)],
    }));
  };

  const removeIndicatorFromPlan = (indicatorId: string) => {
    setDraft((prev) => ({
      ...prev,
      indicators: prev.indicators.filter((i) => i.id !== indicatorId),
    }));
  };

  const updateDraftIndicator = (
    indicatorId: string,
    updater: (ind: IndicatorConfig) => IndicatorConfig
  ) => {
    setDraft((prev) => ({
      ...prev,
      indicators: prev.indicators.map((i) => (i.id === indicatorId ? updater(i) : i)),
    }));
  };

  const isOn = (code: string) => draft.indicators.some((ind) => ind.code === code && ind.enabled);

  /** For the modules with a BAY of their own, which a plan does not always have */
  const toggleModule = (code: string) => {
    const installed = draft.indicators.find((ind) => ind.code === code);
    if (installed) updateDraftIndicator(installed.id, (x) => ({ ...x, enabled: !x.enabled }));
    else addIndicatorToPlan(templateOf(code)!.id);
  };

  /** Also switches it on, and those that cannot be one of its filters off */
  const chooseTrigger = (trigger: TriggerCode) => {
    setDraft((prev) => {
      const installed = prev.indicators.some((ind) => ind.code === trigger);
      const added = installed ? [] : [instantiateIndicatorFromTemplate(templateOf(trigger)!)];
      return {
        ...prev,
        cockpit: { ...prev.cockpit, trigger },
        indicators: [...prev.indicators, ...added].map((ind) => {
          if (ind.code === trigger) return { ...ind, category: 'core', enabled: true };
          return isTriggerOnly(ind.code) ? { ...ind, enabled: false } : ind;
        }),
      };
    });
  };

  const { trigger } = draft.cockpit;
  /** What has to be true for a BUY, the trigger first */
  const buyRules = [
    { code: trigger, rule: trigger && templateOf(trigger)?.opens },
    ...draft.indicators
      .filter((ind) => ind.enabled && ind.code !== trigger)
      .map(({ code }) => ({ code, rule: templateOf(code)?.passes })),
  ].filter(({ rule }) => rule);
  const slRule = SL_RULE_OPTIONS.find((rule) => rule.id === draft.cockpit.dayTraderGate.slRule);
  const mtfProfileMeta = MTF_PROFILES[draft.cockpit.priceAction.mtfProfile];
  const filteredLibrary = KNOWLEDGE_INDICATOR_LIBRARY.filter(
    (item) => libFilter === 'all' || item.source === libFilter
  );
  const affectedCustomersForDelete = deleteConfirmId
    ? customers.filter((c) => c.planIds.includes(deleteConfirmId)).length
    : 0;

  const BAY_SHORTCUTS = [
    { id: 'cockpit-bay-01', code: 'BAY 01', label: 'ข้อมูล Plan & ตลาด', icon: Compass },
    { id: 'cockpit-bay-02', code: 'BAY 02', label: 'แท่งเทียน (Part A)', icon: Flame },
    { id: 'cockpit-bay-03', code: 'BAY 03', label: 'Price Action / MTF', icon: Radar },
    { id: 'cockpit-bay-04', code: 'BAY 04', label: `Indicators (${draft.indicators.length})`, icon: Sliders },
    { id: 'cockpit-bay-05', code: 'BAY 05', label: 'Risk Gate (Day-Trader)', icon: ShieldAlert },
  ];

  return (
    <div className="space-y-4 pb-6">
      {/* OVERHEAD AVIONICS ANNUNCIATOR BAR */}
      <section className="cockpit-bezel relative overflow-hidden rounded-2xl border border-slate-700/80 bg-gradient-to-b from-[#0f172a] via-[#0b1220] to-[#080d18] p-4 text-slate-100 shadow-xl sm:p-5">
        <div className="pointer-events-none absolute -top-20 right-10 h-44 w-44 rounded-full bg-sky-500/15 blur-3xl" />

        {/* Top Telemetry LED Strip */}
        <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 font-mono-num text-[10px] font-bold tracking-wider text-sky-300 uppercase">
              <Gauge className="h-3.5 w-3.5" />
              FLIGHT DECK • FULL COCKPIT PLAN STUDIO
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono-num text-[10px] font-semibold text-slate-300">
              <span
                className={`h-2 w-2 rounded-full ${
                  isNewMode ? 'bg-sky-400 cockpit-led-cyan' : 'bg-amber-400 cockpit-led-amber'
                }`}
              />
              {isNewMode ? 'NEW PLAN — FULL DECK EXPANDED' : 'EDIT MODE — ALL BAYS OPEN'}
            </span>
            <span className="hidden items-center gap-1.5 rounded-md border border-slate-800 bg-slate-950 px-2 py-1 font-mono-num text-[10px] text-slate-400 sm:inline-flex">
              HASH: <strong className="text-sky-300">{configHash}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[10px]">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 cockpit-led-green" />
              SHIFT-1 ONLY
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 cockpit-led-green" />
              EXIT UNBLOCKED
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-amber-300">
              BE WR ({draft.cockpit.dayTraderGate.minRewardRisk}R): <strong>{breakEvenPct}%</strong>
            </span>
          </div>
        </div>

        {/* Main Header + Action Controls (Delete only for a saved plan) */}
        <div className="relative mt-3.5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
              {draft.name || 'Plan ใหม่ยังไม่มีชื่อ'}{' '}
              <span className="font-mono-num text-xs font-medium text-sky-400">{draft.version}</span>
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              กางแผงควบคุมครบทั้ง 5 หมวดจาก{' '}
              <span className="text-sky-300">./Basic-Trade</span> และ{' '}
              <span className="text-emerald-300">./day-trader-skill</span> •{' '}
              {draft.symbols.join(', ') || 'ยังไม่เลือกคู่เงิน'} ({draft.timeframe}) •{' '}
              {draft.indicators.filter((i) => i.enabled).length}/{draft.indicators.length} Indicators ON
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {isNewMode && allMasterPlans.length > 0 && (
              <button
                type="button"
                onClick={() => handleLoadPlan(allMasterPlans[0])}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                กลับดู Plan เดิม
              </button>
            )}
            {!isNewMode && (
              <button
                type="button"
                onClick={handleNewPlan}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/45 bg-sky-500/20 px-3.5 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/30"
              >
                <Plus className="h-4 w-4" />
                สร้าง Plan ใหม่
              </button>
            )}

            <button
              type="button"
              onClick={handleCloneCurrent}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              <Copy className="h-3.5 w-3.5" />
              โคลนเป็น Plan ใหม่
            </button>

            {draft.editingId && (
              <button
                type="button"
                onClick={() => setDeleteConfirmId(draft.editingId)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" />
                ลบ Plan
              </button>
            )}

            <button
              type="button"
              onClick={handleSavePlan}
              disabled={isBusy}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-60 sm:col-span-1"
            >
              <Save className="h-4 w-4" />
              {isNewMode ? 'สร้างและบันทึก Plan ใหม่' : 'บันทึกการแก้ไข Plan'}
            </button>
          </div>
        </div>
      </section>

      {/* EXISTING MASTER PLAN SELECTOR STRIP (compact horizontal bar so full width goes to the unfolded Flight Deck) */}
      <section className="rounded-2xl border border-slate-800 bg-[#0c1322] p-3 text-slate-100 shadow-md">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-mono-num text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            <Layers className="h-3.5 w-3.5 text-sky-400" />
            คลัง MASTER PLANS ({allMasterPlans.length} แผน) — แตะเพื่อแก้ไข หรือกด + สร้าง Plan ใหม่
          </span>
          <span className="font-mono-num text-[10px] text-slate-500">
            ALL 5 COCKPIT BAYS UNFOLDED
          </span>
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          {/* New Plan Launch Tile */}
          <button
            type="button"
            onClick={handleNewPlan}
            className={`flex min-w-[175px] shrink-0 flex-col justify-center rounded-xl border border-dashed p-2.5 text-left transition ${
              isNewMode
                ? 'border-sky-400 bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/50'
                : 'border-sky-500/40 bg-sky-500/[0.06] text-sky-300 hover:bg-sky-500/15'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Plus className="h-4 w-4" />
              สร้าง Plan ใหม่
            </div>
            <p className="mt-1 text-[10px] text-sky-300/80">
              ไปที่หมวดตั้งค่า BAY 01–05
            </p>
          </button>

          {allMasterPlans.length === 0 && (
            <div className="flex min-w-[220px] flex-1 items-center rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-2.5 text-[11px] leading-relaxed text-slate-400">
              ยังไม่มี Plan ที่บันทึกไว้ Plan ที่บันทึกแล้วจะขึ้นตรงนี้ แตะเพื่อแก้ไขหรือลบ
            </div>
          )}

          {allMasterPlans.map((plan) => {
            const isSelected = draft.editingId === plan.id;
            const grantedCount = customers.filter((c) => c.planIds.includes(plan.id)).length;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => handleLoadPlan(plan)}
                className={`min-w-[205px] shrink-0 rounded-xl border p-2.5 text-left transition ${
                  isSelected
                    ? 'border-amber-400/80 bg-amber-500/15 ring-1 ring-amber-400/40'
                    : 'border-slate-800 bg-slate-950/75 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        isSelected ? 'bg-amber-400 cockpit-led-amber' : 'bg-emerald-500/70'
                      }`}
                    />
                    <span className="truncate text-xs font-bold text-white">{plan.name}</span>
                  </div>
                  <span className="font-mono-num shrink-0 text-[10px] text-slate-400">
                    {plan.version}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1.5">
                  <RiskBadge level={plan.riskLevel} />
                  <span className="font-mono-num text-[10px] text-slate-400">
                    {plan.timeframe} • {plan.indicators.length} IND • {grantedCount} ราย
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* QUICK-JUMP AVIONICS BAY INDEX BAR (All bays below remain OPEN simultaneously!) */}
      <nav
        aria-label="หมวดตั้งค่าของ Plan"
        className="rounded-2xl border border-slate-800 bg-[#0b1220] p-1.5"
      >
        <p className="px-1.5 pb-1.5 pt-0.5 text-[11px] text-slate-400">
          หมวดตั้งค่าของ{' '}
          <span className="font-semibold text-slate-200">
            {isNewMode ? 'Plan ใหม่ (ยังไม่บันทึก)' : draft.name || 'Plan นี้'}
          </span>{' '}
          — แตะเพื่อเลื่อนลงไปยังหมวดนั้น
        </p>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {BAY_SHORTCUTS.map((bay) => {
            const Icon = bay.icon;
            return (
              <button
                key={bay.id}
                type="button"
                onClick={() => scrollToBay(bay.id)}
                className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-left text-slate-200 transition hover:border-sky-500/50 hover:bg-sky-500/10 sm:flex-1 sm:justify-center"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                <div>
                  <p className="font-mono-num text-[9px] font-bold tracking-wider text-sky-400">
                    {bay.code}
                  </p>
                  <p className="whitespace-nowrap text-[11px] font-semibold">{bay.label}</p>
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ===================================================================== */}
      {/* FULL UNFOLDED FLIGHT DECK — ALL 5 AVIONICS BAYS VISIBLE AT ONCE       */}
      {/* ===================================================================== */}

      {/* BAY 01: OVERHEAD PLAN IDENTITY & INSTRUMENT MATRIX (FULL WIDTH) */}
      <section
        id="cockpit-bay-01"
        className="cockpit-bezel cockpit-bay space-y-4 rounded-2xl border border-slate-800 bg-[#0c1322] p-4 text-slate-100 shadow-lg sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <p className="font-mono-num text-[10px] font-bold tracking-widest text-sky-400">
              BAY 01 // OVERHEAD PLAN IDENTITY & SYMBOL MATRIX
            </p>
            <h2 className="text-sm font-bold text-white sm:text-base">
              ข้อมูลแผนหลัก คู่เงิน กรอบเวลา และระดับความเสี่ยง
            </h2>
          </div>
          <span className="font-mono-num rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] text-sky-300">
            {draft.editingId ? `PLAN ${draft.editingId.slice(-8)}` : 'NEW-PLAN-SETUP'}
          </span>
        </div>

        {/* What the Admin is doing now, and where Save and Delete are */}
        {isNewMode ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/40 bg-sky-500/10 p-3 text-xs leading-relaxed text-sky-100/85">
            <Plus className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
            <div className="space-y-1">
              <p className="font-bold text-white">กำลังสร้าง Plan ใหม่ — ยังไม่ได้บันทึก</p>
              <p>
                ตั้งชื่อและตั้งค่าทั้ง 5 หมวดในหน้านี้ (BAY 01–05) แล้วกด{' '}
                <strong className="text-white">สร้างและบันทึก Plan ใหม่</strong>
              </p>
              <p>
                ปุ่ม <strong className="text-rose-300">ลบ Plan</strong>{' '}
                จะแสดงเมื่อเปิด Plan ที่บันทึกแล้วจากคลัง Master Plans ด้านบน
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100/85">
            <Pencil className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div className="space-y-1">
              <p className="font-bold text-white">กำลังแก้ไข Plan ที่บันทึกแล้ว</p>
              <p>
                แก้ค่าในหมวด BAY 01–05 แล้วกด{' '}
                <strong className="text-white">บันทึกการแก้ไข Plan</strong> หรือกด{' '}
                <strong className="text-rose-300">ลบ Plan</strong> เพื่อลบแผนนี้
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label
              htmlFor="cockpit-plan-name"
              className="text-[11px] font-semibold text-slate-300"
            >
              ชื่อ Master Plan *
            </label>
            <input
              id="cockpit-plan-name"
              type="text"
              value={draft.name}
              onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
              placeholder="เช่น XAU Price Action Pro"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-white focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-[11px] font-semibold text-slate-300">เวอร์ชัน</label>
            <input
              type="text"
              value={draft.version}
              onChange={(e) => setDraft((p) => ({ ...p, version: e.target.value }))}
              placeholder="v1.0"
              className="font-mono-num mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-sky-300 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <label className="text-[11px] font-semibold text-slate-300">ผู้สร้าง (Master)</label>
            <input
              type="text"
              value={draft.masterName}
              onChange={(e) => setDraft((p) => ({ ...p, masterName: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <label className="text-[11px] font-semibold text-slate-300">สไตล์กลยุทธ์ (Dropdown)</label>
            <select
              value={draft.style}
              onChange={(e) => setDraft((p) => ({ ...p, style: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white focus:border-sky-500 focus:outline-none"
            >
              {STRATEGY_STYLES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Symbol LED Matrix + Timeframe & Risk Class Rockers */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3 lg:col-span-5">
            <p className="font-mono-num mb-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              SYMBOL PUSH-BUTTON MATRIX
            </p>
            <div className="grid grid-cols-3 gap-2">
              {AVAILABLE_SYMBOLS.map((sym) => {
                const on = draft.symbols.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleSymbol(sym)}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-2 font-mono-num text-xs font-bold transition ${
                      on
                        ? 'border-sky-500/70 bg-sky-500/20 text-sky-200'
                        : 'border-slate-800 bg-slate-900/80 text-slate-500 hover:border-slate-700 hover:text-slate-300'
                    }`}
                  >
                    <span>{sym}</span>
                    <span
                      className={`h-2 w-2 rounded-full ${
                        on ? 'bg-sky-400 cockpit-led-cyan' : 'bg-slate-700'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3 lg:col-span-4">
            <p className="font-mono-num mb-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              ENTRY TIMEFRAME (SHIFT 1) & RISK CLASS
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {AVAILABLE_TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, timeframe: tf }))}
                  className={`rounded-lg border py-1.5 font-mono-num text-xs font-bold transition ${
                    draft.timeframe === tf
                      ? 'border-emerald-500/70 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {(
                [
                  {
                    id: 'low',
                    label: 'LOW ต่ำ',
                    activeCls: 'border-emerald-500 bg-emerald-500/20 text-emerald-300',
                  },
                  {
                    id: 'medium',
                    label: 'MED กลาง',
                    activeCls: 'border-amber-500 bg-amber-500/20 text-amber-300',
                  },
                  {
                    id: 'high',
                    label: 'HIGH สูง',
                    activeCls: 'border-rose-500 bg-rose-500/20 text-rose-300',
                  },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, riskLevel: r.id }))}
                  className={`rounded-lg border py-1.5 font-mono-num text-[11px] font-bold transition ${
                    draft.riskLevel === r.id
                      ? r.activeCls
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/75 p-3 lg:col-span-3">
            <p className="font-mono-num text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              CAPITAL & REFERENCE
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-slate-400">ทุนแนะนำ ($)</label>
                <input
                  type="number"
                  min={100}
                  step={100}
                  value={draft.minCapitalUsd}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, minCapitalUsd: Number(e.target.value) || 0 }))
                  }
                  className="font-mono-num mt-0.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400">ช่วงอ้างอิง/เดือน</label>
                <input
                  type="text"
                  value={draft.monthlyReturnRange}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, monthlyReturnRange: e.target.value }))
                  }
                  placeholder="ไม่ระบุ"
                  className="font-mono-num mt-0.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-emerald-300"
                />
              </div>
            </div>
            <input
              type="text"
              value={draft.subtitle}
              onChange={(e) => setDraft((p) => ({ ...p, subtitle: e.target.value }))}
              placeholder="คำอธิบายสั้นของแผน..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-200"
            />
          </div>
        </div>

        {/* What customers read when they choose between their plans */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {(
            [
              {
                field: 'description',
                label: 'คำจำกัดความ',
                hint: 'Plan นี้ทำอะไร เข้าเมื่อไร วาง SL กับ TP อย่างไร',
              },
              {
                field: 'situation',
                label: 'สถานการณ์ที่ใช้',
                hint: 'ใช้ตอนตลาดเป็นแบบไหน ดูจากกราฟอย่างไร เลือกตลาดไหน และตอนไหนไม่ควรใช้',
              },
            ] as const
          ).map(({ field, label, hint }) => (
            <label key={field} className="block text-[11px] font-semibold text-slate-300">
              {label}
              <textarea
                rows={6}
                maxLength={2000}
                value={draft[field] ?? ''}
                onChange={(e) => setDraft((p) => ({ ...p, [field]: e.target.value }))}
                placeholder={hint}
                className="mt-1 block w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-relaxed font-normal text-white focus:border-sky-500 focus:outline-none"
              />
            </label>
          ))}
        </div>
      </section>

      {/* MID INSTRUMENT PANEL: BAY 02 (CANDLESTICK) + BAY 03 (PRICE ACTION / MTF) SIDE-BY-SIDE */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* BAY 02: CANDLESTICK PATTERN RADAR (Basic-Trade Part A) */}
        <section
          id="cockpit-bay-02"
          className="cockpit-bezel cockpit-bay space-y-3.5 rounded-2xl border border-slate-800 bg-[#0c1322] p-4 text-slate-100 shadow-lg sm:p-5 xl:col-span-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <p className="font-mono-num text-[10px] font-bold tracking-widest text-amber-400">
                BAY 02 // CANDLESTICK RADAR (./Basic-Trade Part A)
              </p>
              <h2 className="text-sm font-bold text-white">
                ปุ่มเลือกรูปแบบแท่งเทียน 1–3 แท่ง & สกอร์บาร์ OHLC
              </h2>
            </div>
            <div className="w-48">
              <CockpitToggle
                checked={isOn('CANDLE')}
                onChange={() => toggleModule('CANDLE')}
                label="CANDLE ENGINE"
                accent="amber"
              />
            </div>
          </div>

          {/* 14 Pattern Illuminated Push-Buttons */}
          <div className="space-y-2.5">
            {([1, 2, 3] as const).map((barCount) => {
              const group = CANDLESTICK_PATTERNS.filter((pt) => pt.bars === barCount);
              return (
                <div
                  key={barCount}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5"
                >
                  <p className="font-mono-num mb-2 text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                    {barCount}-BAR PATTERNS (
                    {group.filter((g) => draft.cockpit.candlestick.patterns.includes(g.id)).length}/
                    {group.length} ARMED)
                  </p>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {group.map((pt) => {
                      const armed = draft.cockpit.candlestick.patterns.includes(pt.id);
                      const ledColor =
                        pt.bias === 'bullish'
                          ? 'bg-emerald-400 cockpit-led-green'
                          : pt.bias === 'bearish'
                          ? 'bg-rose-400 cockpit-led-rose'
                          : 'bg-amber-400 cockpit-led-amber';
                      return (
                        <button
                          key={pt.id}
                          type="button"
                          onClick={() => togglePattern(pt.id)}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition ${
                            armed
                              ? 'border-sky-500/60 bg-sky-500/15 text-white'
                              : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                armed ? ledColor : 'bg-slate-700'
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-[11px] font-semibold">{pt.name}</p>
                              <p className="truncate text-[9px] text-slate-400">
                                {pt.thaiName} • {pt.rating}
                              </p>
                            </div>
                          </div>
                          {armed && <Check className="h-3.5 w-3.5 shrink-0 text-sky-300" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Confirm Bars & Confidence Score Detent Controls */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
              <p className="text-[11px] font-semibold text-slate-200">
                แท่งรอยืนยัน (confirmBars)
              </p>
              <div className="mt-1.5 grid grid-cols-3 gap-1">
                {[
                  { val: 0, label: '0 ทันที' },
                  { val: 1, label: '1 แท่ง' },
                  { val: 2, label: '2 แท่ง' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        cockpit: {
                          ...p.cockpit,
                          candlestick: { ...p.cockpit.candlestick, confirmBars: opt.val },
                        },
                      }))
                    }
                    className={`rounded-lg border py-1 text-[10px] font-bold transition ${
                      draft.cockpit.candlestick.confirmBars === opt.val
                        ? 'border-amber-500/70 bg-amber-500/20 text-amber-300'
                        : 'border-slate-800 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
              <p className="text-[11px] font-semibold text-slate-200">
                คะแนนขั้นต่ำ (Confidence A8.2)
              </p>
              <div className="mt-1.5 grid grid-cols-5 gap-1">
                {[1, 2, 3, 4, 5].map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        cockpit: {
                          ...p.cockpit,
                          candlestick: { ...p.cockpit.candlestick, minConfidenceScore: sc },
                        },
                      }))
                    }
                    className={`rounded-lg border py-1 font-mono-num text-[11px] font-bold transition ${
                      draft.cockpit.candlestick.minConfidenceScore === sc
                        ? 'border-emerald-500/70 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-800 bg-slate-900 text-slate-400'
                    }`}
                  >
                    ≥{sc}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* All 9 OHLC & Candlestick Sliders (KB A8.3) */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <CockpitSlider
              label="ขนาดแท่งขั้นต่ำ"
              code="minRangeAtr"
              value={draft.cockpit.candlestick.minRangeAtr}
              min={0.5}
              max={1.5}
              step={0.1}
              unit="x"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    candlestick: { ...p.cockpit.candlestick, minRangeAtr: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="ไส้ต่อ Body"
              code="shadowBodyMult"
              value={draft.cockpit.candlestick.shadowBodyMult}
              min={1.5}
              max={3.0}
              step={0.1}
              unit="x"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    candlestick: { ...p.cockpit.candlestick, shadowBodyMult: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="ไส้เทียบ Range"
              code="shadowRangePct"
              value={draft.cockpit.candlestick.shadowRangePct}
              min={50}
              max={75}
              step={5}
              unit="%"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    candlestick: { ...p.cockpit.candlestick, shadowRangePct: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="ทะลุ Body"
              code="penetrationPct"
              value={draft.cockpit.candlestick.penetrationPct}
              min={30}
              max={70}
              step={5}
              unit="%"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    candlestick: { ...p.cockpit.candlestick, penetrationPct: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="เผื่อ Gap"
              code="gapTolAtr"
              value={draft.cockpit.candlestick.gapTolAtr}
              min={0}
              max={0.2}
              step={0.01}
              unit="x"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    candlestick: { ...p.cockpit.candlestick, gapTolAtr: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="Tick Volume"
              code="volMult"
              value={draft.cockpit.candlestick.volMult}
              min={1.0}
              max={2.0}
              step={0.1}
              unit="x"
              accentText="text-emerald-400"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    candlestick: { ...p.cockpit.candlestick, volMult: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="Trend EMA"
              code="trendEmaPeriod"
              value={draft.cockpit.candlestick.trendEmaPeriod}
              min={10}
              max={50}
              step={1}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    candlestick: { ...p.cockpit.candlestick, trendEmaPeriod: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="ระยะเทรนด์ขั้นต่ำ"
              code="trendMinAtr"
              value={draft.cockpit.candlestick.trendMinAtr}
              min={0.5}
              max={3.0}
              step={0.1}
              unit="x"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    candlestick: { ...p.cockpit.candlestick, trendMinAtr: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="SL Buffer"
              code="slBufferAtr"
              value={draft.cockpit.candlestick.slBufferAtr}
              min={0.1}
              max={1.0}
              step={0.1}
              unit="x"
              accentText="text-amber-400"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    candlestick: { ...p.cockpit.candlestick, slBufferAtr: v },
                  },
                }))
              }
            />
          </div>
        </section>

        {/* BAY 03: PRICE ACTION & MULTI-TIMEFRAME AUTOPILOT (Basic-Trade Part B) */}
        <section
          id="cockpit-bay-03"
          className="cockpit-bezel cockpit-bay space-y-3.5 rounded-2xl border border-slate-800 bg-[#0c1322] p-4 text-slate-100 shadow-lg sm:p-5 xl:col-span-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <p className="font-mono-num text-[10px] font-bold tracking-widest text-sky-400">
                BAY 03 // PRICE ACTION & MTF AUTOPILOT (./Basic-Trade Part B)
              </p>
              <h2 className="text-sm font-bold text-white">
                โครงสร้างตลาด MTF, โซน S/R, BOS / CHoCH และ Range Mode
              </h2>
            </div>
            <div className="w-48">
              <CockpitToggle
                checked={isOn('PA_MTF')}
                onChange={() => toggleModule('PA_MTF')}
                label="PA / MTF ENGINE"
                accent="cyan"
              />
            </div>
          </div>

          {/* MTF Profile Dropdown + Live Weight Telemetry */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold text-white">ชุดน้ำหนัก Multi-Timeframe (Dropdown)</p>
                <p className="text-[10px] text-slate-400">{mtfProfileMeta.description}</p>
              </div>
              <select
                value={draft.cockpit.priceAction.mtfProfile}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    cockpit: {
                      ...p.cockpit,
                      priceAction: {
                        ...p.cockpit.priceAction,
                        mtfProfile: e.target.value as MtfProfile,
                      },
                    },
                  }))
                }
                className="rounded-xl border border-sky-500/40 bg-slate-900 px-3 py-2 text-xs font-bold text-sky-300 focus:outline-none"
              >
                {(Object.keys(MTF_PROFILES) as MtfProfile[]).map((key) => (
                  <option key={key} value={key}>
                    {MTF_PROFILES[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {mtfProfileMeta.weights.map((item) => (
                <div
                  key={item.tf}
                  className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 font-mono-num text-[11px]"
                >
                  <span className="font-bold text-slate-300">{item.tf}</span>
                  <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                    {item.weight}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Price Action Trigger Toggle Switches */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <CockpitToggle
              checked={draft.cockpit.priceAction.pinBarEnabled}
              onChange={() =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: {
                      ...p.cockpit.priceAction,
                      pinBarEnabled: !p.cockpit.priceAction.pinBarEnabled,
                    },
                  },
                }))
              }
              label="Pin Bar @ S/R Zone"
              sublabel="ไส้ถึงแนวรับ/ต้าน (B4.1)"
              accent="cyan"
            />
            <CockpitToggle
              checked={draft.cockpit.priceAction.engulfingAtZoneEnabled}
              onChange={() =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: {
                      ...p.cockpit.priceAction,
                      engulfingAtZoneEnabled: !p.cockpit.priceAction.engulfingAtZoneEnabled,
                    },
                  },
                }))
              }
              label="Engulfing @ Zone"
              sublabel="กลืนแท่งก่อนที่แนวรับ/ต้าน (B4.2)"
              accent="cyan"
            />
            <CockpitToggle
              checked={draft.cockpit.priceAction.insideBarEnabled}
              onChange={() =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: {
                      ...p.cockpit.priceAction,
                      insideBarEnabled: !p.cockpit.priceAction.insideBarEnabled,
                    },
                  },
                }))
              }
              label="Inside Bar Breakout"
              sublabel="รอแท่งปิดทะลุกรอบ (B4.3)"
              accent="cyan"
            />
            <CockpitToggle
              checked={draft.cockpit.priceAction.rangeMode}
              onChange={() =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: {
                      ...p.cockpit.priceAction,
                      rangeMode: !p.cockpit.priceAction.rangeMode,
                    },
                  },
                }))
              }
              label="Range Mode (Sideway)"
              sublabel="ยังไม่มีผลกับการเปิดออเดอร์"
              accent="amber"
            />
          </div>

          {/* All 11 Structure / S/R / BOS Sliders (KB B11.2) */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <CockpitSlider
              label="MTF Buy ขั้นต่ำ"
              code="mtfBuyMin"
              value={draft.cockpit.priceAction.mtfBuyMin}
              min={0}
              max={100}
              step={5}
              accentText="text-emerald-400"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: { ...p.cockpit.priceAction, mtfBuyMin: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="MTF Sell สูงสุด"
              code="mtfSellMax"
              value={draft.cockpit.priceAction.mtfSellMax}
              min={-100}
              max={0}
              step={5}
              accentText="text-rose-400"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: { ...p.cockpit.priceAction, mtfSellMax: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="Swing Fractal (k)"
              code="swingStrength"
              value={draft.cockpit.priceAction.swingStrength}
              min={1}
              max={10}
              step={1}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: { ...p.cockpit.priceAction, swingStrength: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="Swing ขั้นต่ำ"
              code="swingMinAtr"
              value={draft.cockpit.priceAction.swingMinAtr}
              min={0}
              max={3.0}
              step={0.1}
              unit="x"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: { ...p.cockpit.priceAction, swingMinAtr: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="EQH / EQL"
              code="structureEqualAtr"
              value={draft.cockpit.priceAction.structureEqualAtr}
              min={0}
              max={0.5}
              step={0.05}
              unit="x"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: { ...p.cockpit.priceAction, structureEqualAtr: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="BOS / CHoCH Buffer"
              code="bosBufferAtr"
              value={draft.cockpit.priceAction.bosBufferAtr}
              min={0}
              max={0.5}
              step={0.05}
              unit="x"
              accentText="text-amber-400"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: { ...p.cockpit.priceAction, bosBufferAtr: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="S/R Lookback"
              code="srLookback"
              value={draft.cockpit.priceAction.srLookback}
              min={50}
              max={500}
              step={10}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: { ...p.cockpit.priceAction, srLookback: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="ความกว้างโซน S/R"
              code="zoneWidthAtr"
              value={draft.cockpit.priceAction.zoneWidthAtr}
              min={0.1}
              max={1.0}
              step={0.05}
              unit="x"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: { ...p.cockpit.priceAction, zoneWidthAtr: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="จุดสัมผัสขั้นต่ำในโซน"
              code="minTouches"
              value={draft.cockpit.priceAction.minTouches}
              min={2}
              max={5}
              step={1}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: { ...p.cockpit.priceAction, minTouches: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="ระยะถือว่าถึงโซน"
              code="nearZoneAtr"
              value={draft.cockpit.priceAction.nearZoneAtr}
              min={0.1}
              max={1.0}
              step={0.1}
              unit="x"
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: { ...p.cockpit.priceAction, nearZoneAtr: v },
                  },
                }))
              }
            />
            <CockpitSlider
              label="หน้ารอ BOS (แท่ง)"
              code="triggerWindowBars (ยังไม่มีผล)"
              value={draft.cockpit.priceAction.triggerWindowBars}
              min={1}
              max={30}
              step={1}
              onChange={(v) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    priceAction: { ...p.cockpit.priceAction, triggerWindowBars: v },
                  },
                }))
              }
            />
          </div>
        </section>
      </div>

      {/* LOWER PEDESTAL: BAY 04 (INDICATOR RACK) + BAY 05 (DAY-TRADER RISK GATE) */}
      <section
        id="cockpit-bay-04"
        className="cockpit-bezel cockpit-bay space-y-4 rounded-2xl border border-slate-800 bg-[#0c1322] p-4 text-slate-100 shadow-lg sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <p className="font-mono-num text-[10px] font-bold tracking-widest text-emerald-400">
              BAY 04 // KNOWLEDGE INDICATOR MODULE RACK
            </p>
            <h2 className="text-sm font-bold text-white sm:text-base">
              ติดตั้งและปรับแต่ง Indicator จากคลังความรู้เข้าสู่ Plan (Core / Add-on)
            </h2>
          </div>
          <div className="flex flex-wrap gap-1">
            {(['all', 'Basic-Trade', 'Day-Trader', 'Classic'] as const).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => setLibFilter(src)}
                className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition ${
                  libFilter === src
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                {src === 'all' ? 'ทั้งหมด' : src}
              </button>
            ))}
          </div>
        </div>

        {/* What opens an order */}
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-amber-500/30 bg-slate-950/75 p-3 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <label htmlFor="cockpit-trigger" className="text-[11px] font-semibold text-slate-300">
              ตัวจับจังหวะ (เลือก 1 ตัว)
            </label>
            <select
              id="cockpit-trigger"
              value={trigger ?? ''}
              onChange={(e) => chooseTrigger(e.target.value as TriggerCode)}
              className="mt-1.5 w-full rounded-xl border border-amber-500/40 bg-slate-900 px-3 py-2 text-xs font-semibold text-white focus:outline-none"
            >
              {!trigger && <option value="">ยังไม่ได้เลือก</option>}
              {TRIGGER_CODES.map((code) => (
                <option key={code} value={code}>
                  {code} · {templateOf(code)?.name}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              ตัวนี้บอกว่าจะเปิดออเดอร์เมื่อไร Indicator ตัวอื่นที่เปิดไว้เป็นตัวกรอง
              ต้องผ่านครบทุกตัวในแท่งเดียวกัน
            </p>
          </div>

          <div className="space-y-2 text-xs leading-relaxed text-slate-300 lg:col-span-8">
            {trigger && (
              <>
                <p className="font-bold text-white">Plan นี้เปิด BUY เมื่อแท่ง {draft.timeframe} ปิด และ</p>
                <ul className="space-y-1">
                  {buyRules.map(({ code, rule }) => (
                    <li key={code} className="flex items-start gap-2">
                      <span
                        className={`font-mono-num shrink-0 rounded px-1.5 text-[10px] font-bold ${
                          code === trigger
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {code}
                      </span>
                      {rule}
                    </li>
                  ))}
                </ul>
                <p>SELL ใช้กฎเดียวกันแบบกลับด้าน</p>
                <p>
                  {slRule?.detail} แล้ววาง TP ห่างจากราคาเข้า{' '}
                  {draft.cockpit.dayTraderGate.minRewardRisk} เท่าของระยะ SL
                </p>
                <p className={cannotStart ? 'text-amber-300' : 'text-slate-400'}>
                  {cannotStart ?? 'ตอนนี้ระบบบันทึกสัญญาณตามกฎนี้อย่างเดียว ยังไม่ส่งออเดอร์'}
                </p>
              </>
            )}
            {problems.length > 0 && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-rose-200">
                <p className="font-bold">ต้องแก้ก่อนบันทึก</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Indicator Knowledge Dock */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
          <p className="mb-2 flex items-center gap-1.5 font-mono-num text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            <BookOpen className="h-3.5 w-3.5 text-sky-400" />
            คลัง Indicator พร้อมติดตั้ง (แตะเพื่อเพิ่มลง Plan)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {filteredLibrary.map((tpl) => {
              const installed = draft.indicators.some((i) => i.id === tpl.id);
              const sourceBadge = {
                'Basic-Trade': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
                'Day-Trader': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
                Classic: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
              }[tpl.source];

              return (
                <button
                  key={tpl.id}
                  type="button"
                  disabled={installed}
                  onClick={() => addIndicatorToPlan(tpl.id)}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                    installed
                      ? 'cursor-default border-emerald-500/30 bg-emerald-500/[0.06] opacity-75'
                      : 'border-slate-800 bg-slate-900/70 hover:border-sky-500/50 hover:bg-slate-900'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-num text-xs font-bold text-white">{tpl.code}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${sourceBadge}`}
                      >
                        {tpl.source}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-slate-300">{tpl.name}</p>
                  </div>
                  <span
                    className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                      installed
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-sky-500/20 text-sky-300'
                    }`}
                  >
                    {installed ? 'ON' : '+ ADD'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mounted Indicator Blades */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {draft.indicators.map((ind) => (
            <div
              key={ind.id}
              className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      ind.enabled ? 'bg-emerald-400 cockpit-led-green' : 'bg-slate-600'
                    }`}
                  />
                  <span className="font-mono-num rounded bg-sky-500/20 px-2 py-0.5 text-xs font-bold text-sky-300">
                    {ind.code}
                  </span>
                  <span className="truncate text-xs font-bold text-white">{ind.name}</span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 font-mono-num text-[10px]">
                    <button
                      type="button"
                      onClick={() =>
                        updateDraftIndicator(ind.id, (x) => ({
                          ...x,
                          category: 'core',
                          enabled: true,
                        }))
                      }
                      className={`rounded px-2 py-0.5 font-bold ${
                        ind.category === 'core' ? 'bg-sky-500 text-slate-950' : 'text-slate-400'
                      }`}
                    >
                      CORE
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraftIndicator(ind.id, (x) => ({ ...x, category: 'addon' }))
                      }
                      className={`rounded px-2 py-0.5 font-bold ${
                        ind.category === 'addon' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                      }`}
                    >
                      ADD-ON
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateDraftIndicator(ind.id, (x) => ({ ...x, enabled: !x.enabled }))
                    }
                    className={`rounded-lg border px-2 py-0.5 font-mono-num text-[10px] font-bold transition ${
                      ind.enabled
                        ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {ind.enabled ? 'ON' : 'OFF'}
                  </button>

                  <button
                    type="button"
                    onClick={() => removeIndicatorFromPlan(ind.id)}
                    title="ถอด Indicator ออกจาก Plan"
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1 text-rose-400 hover:bg-rose-500/20"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {templateOf(ind.code)?.setIn && (
                <p className="mt-2.5 text-[11px] text-slate-400">
                  ปรับค่าของตัวนี้ใน {templateOf(ind.code)?.setIn}
                </p>
              )}

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ind.params.map((param) => (
                  <CockpitSlider
                    key={param.key}
                    label={param.label}
                    code={param.key}
                    value={param.value}
                    min={param.min}
                    max={param.max}
                    step={param.step}
                    unit={param.unit}
                    onChange={(val) =>
                      updateDraftIndicator(ind.id, (x) => ({
                        ...x,
                        params: x.params.map((p) =>
                          p.key === param.key ? { ...p, value: val } : p
                        ),
                      }))
                    }
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* BAY 05: DAY-TRADER RISK GATE & EXIT GUARD */}
      <section
        id="cockpit-bay-05"
        className="cockpit-bezel cockpit-bay space-y-4 rounded-2xl border border-slate-800 bg-[#0c1322] p-4 text-slate-100 shadow-lg sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <p className="font-mono-num text-[10px] font-bold tracking-widest text-rose-400">
              BAY 05 // DAY-TRADER RISK GATE & EXIT GUARD (./day-trader-skill)
            </p>
            <h2 className="text-sm font-bold text-white sm:text-base">
              กฎควบคุมความเสี่ยง 16 ข้อ, Exit Planner (R:R / Flat-by) และ Safety Interlocks
            </h2>
          </div>
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 font-mono-num text-xs text-amber-300">
            Break-Even ({draft.cockpit.dayTraderGate.minRewardRisk}R):{' '}
            <strong>{breakEvenPct}%</strong>
          </div>
        </div>

        {/* Exit Planner Dropdowns */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
            <label className="text-[11px] font-semibold text-slate-300">
              กฎวาง Stop Loss ก่อนเข้า (SL Rule Dropdown)
            </label>
            <select
              value={draft.cockpit.dayTraderGate.slRule}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    dayTraderGate: {
                      ...p.cockpit.dayTraderGate,
                      slRule: e.target.value as SlRule,
                    },
                  },
                }))
              }
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
            >
              {SL_RULE_OPTIONS.map((opt) => (
                <option
                  key={opt.id}
                  value={opt.id}
                  disabled={trigger && opt.triggers && !opt.triggers.includes(trigger)}
                >
                  {opt.label}
                  {opt.triggers && ` (ใช้กับ ${opt.triggers.join(', ')})`}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[10px] text-slate-400">{slRule?.detail}</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
            <label className="text-[11px] font-semibold text-slate-300">
              เวลาปิดสถานะบังคับ (Flat-by Dropdown)
            </label>
            <select
              value={draft.cockpit.dayTraderGate.flatBy}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  cockpit: {
                    ...p.cockpit,
                    dayTraderGate: {
                      ...p.cockpit.dayTraderGate,
                      flatBy: e.target.value as FlatByRule,
                    },
                  },
                }))
              }
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
            >
              {FLAT_BY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[10px] text-amber-300">
              ยังไม่มีผล: ออเดอร์จะเปิดอยู่จนกว่าราคาจะชน SL หรือ TP
            </p>
          </div>
        </div>

        {/* All 7 Risk Gate Sliders */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <CockpitSlider
            label="TP เป็นกี่เท่าของ SL (R:R)"
            code="minRewardRisk"
            value={draft.cockpit.dayTraderGate.minRewardRisk}
            min={1.0}
            max={5.0}
            step={0.1}
            unit="R"
            accentText="text-emerald-400"
            onChange={(v) =>
              setDraft((p) => ({
                ...p,
                cockpit: {
                  ...p.cockpit,
                  dayTraderGate: { ...p.cockpit.dayTraderGate, minRewardRisk: v },
                },
              }))
            }
          />
          <CockpitSlider
            label="ความเสี่ยงต่อไม้"
            code="defaultRiskPercent"
            value={draft.defaultRiskPercent}
            min={0.5}
            max={5.0}
            step={0.25}
            unit="%"
            accentText="text-amber-400"
            onChange={(v) => setDraft((p) => ({ ...p, defaultRiskPercent: v }))}
          />
          <CockpitSlider
            label="Lot เริ่มต้น (Fixed)"
            code="defaultLot"
            value={draft.defaultLot}
            min={0.01}
            max={1.0}
            step={0.01}
            unit=" Lot"
            onChange={(v) => setDraft((p) => ({ ...p, defaultLot: v }))}
          />
          <CockpitSlider
            label="Spread สูงสุด"
            code="maxSpreadX"
            value={draft.cockpit.dayTraderGate.maxSpreadX}
            min={1.5}
            max={4.0}
            step={0.1}
            unit="x"
            accentText="text-rose-400"
            onChange={(v) =>
              setDraft((p) => ({
                ...p,
                cockpit: {
                  ...p.cockpit,
                  dayTraderGate: { ...p.cockpit.dayTraderGate, maxSpreadX: v },
                },
              }))
            }
          />
          <CockpitSlider
            label="SL ขั้นต่ำเทียบ Spread"
            code="minStopSpreadX"
            value={draft.cockpit.dayTraderGate.minStopSpreadX}
            min={1.5}
            max={5.0}
            step={0.5}
            unit="x"
            onChange={(v) =>
              setDraft((p) => ({
                ...p,
                cockpit: {
                  ...p.cockpit,
                  dayTraderGate: { ...p.cockpit.dayTraderGate, minStopSpreadX: v },
                },
              }))
            }
          />
          <CockpitSlider
            label="เทรดสูงสุด/วัน"
            code="maxTradesPerDay"
            value={draft.cockpit.dayTraderGate.maxTradesPerDay}
            min={1}
            max={20}
            step={1}
            unit=" ไม้"
            onChange={(v) =>
              setDraft((p) => ({
                ...p,
                cockpit: {
                  ...p.cockpit,
                  dayTraderGate: { ...p.cockpit.dayTraderGate, maxTradesPerDay: v },
                },
              }))
            }
          />
          <CockpitSlider
            label="ออเดอร์พร้อมกันสูงสุด"
            code="defaultMaxOrders"
            value={draft.defaultMaxOrders}
            min={1}
            max={10}
            step={1}
            unit=" ไม้"
            onChange={(v) => setDraft((p) => ({ ...p, defaultMaxOrders: v }))}
          />
        </div>

        {/* 4 Safety Interlocks */}
        <div className="grid grid-cols-1 gap-2 border-t border-slate-800 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <CockpitToggle
            checked={draft.cockpit.dayTraderGate.trailingOnlyReduceRisk}
            onChange={() =>
              setDraft((p) => ({
                ...p,
                cockpit: {
                  ...p.cockpit,
                  dayTraderGate: {
                    ...p.cockpit.dayTraderGate,
                    trailingOnlyReduceRisk: !p.cockpit.dayTraderGate.trailingOnlyReduceRisk,
                  },
                },
              }))
            }
            label="ห้ามขยับ SL ออก"
            sublabel="ยังไม่มี Trailing SL อยู่ที่เดิม"
            accent="emerald"
          />
          <CockpitToggle
            checked={draft.cockpit.dayTraderGate.rejectMinLotOversize}
            onChange={() =>
              setDraft((p) => ({
                ...p,
                cockpit: {
                  ...p.cockpit,
                  dayTraderGate: {
                    ...p.cockpit.dayTraderGate,
                    rejectMinLotOversize: !p.cockpit.dayTraderGate.rejectMinLotOversize,
                  },
                },
              }))
            }
            label="ห้ามปัด Lot ขึ้น"
            sublabel="ปฏิเสธเมื่อเกิน % Risk"
            accent="emerald"
          />
          <CockpitToggle
            checked={draft.cockpit.dayTraderGate.oncePerSession}
            onChange={() =>
              setDraft((p) => ({
                ...p,
                cockpit: {
                  ...p.cockpit,
                  dayTraderGate: {
                    ...p.cockpit.dayTraderGate,
                    oncePerSession: !p.cockpit.dayTraderGate.oncePerSession,
                  },
                },
              }))
            }
            label="Once Per Session"
            sublabel="ORB เข้าได้ครั้งเดียวต่อช่วงตลาด"
            accent="cyan"
          />
          <CockpitToggle
            checked={draft.cockpit.dayTraderGate.closedBarOnly}
            onChange={() => {}}
            label="Closed Bar Only"
            sublabel="shift 1 (ห้าม Repaint)"
            accent="emerald"
            locked
          />
        </div>
      </section>

      {/* BOTTOM COMMIT / SAVE BAR */}
      <div className="sticky bottom-16 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700/80 bg-[#0b1220]/95 px-4 py-3 text-slate-100 shadow-2xl backdrop-blur-xl md:bottom-4">
        <div className="flex items-center gap-2 text-xs">
          <Cpu className="h-4 w-4 text-sky-400" />
          <span className="font-semibold text-white">{draft.name || 'New Plan'}</span>
          {isNewMode && (
            <span className="shrink-0 rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
              ยังไม่บันทึก
            </span>
          )}
          <span className="font-mono-num hidden rounded bg-slate-800 px-2 py-0.5 text-[10px] text-sky-300 sm:inline">
            {configHash}
          </span>
          {problems.length > 0 && (
            <button
              type="button"
              onClick={() => scrollToBay('cockpit-bay-04')}
              className="shrink-0 rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-200"
            >
              ต้องแก้ {problems.length} จุด
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {draft.editingId && (
            <button
              type="button"
              onClick={() => setDeleteConfirmId(draft.editingId)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/25"
            >
              <Trash2 className="h-3.5 w-3.5" />
              ลบ Plan
            </button>
          )}
          <button
            type="button"
            onClick={handleSavePlan}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {isNewMode ? 'สร้างและบันทึก Plan ใหม่' : 'บันทึกการแก้ไข Plan'}
          </button>
        </div>
      </div>

      {/* Delete Plan Confirmation Modal (Admin Only) */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-2xl border border-rose-500/35 bg-white p-5 shadow-2xl sm:rounded-2xl dark:bg-[#111827]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  ยืนยันการลบ Master Plan
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  คุณกำลังจะลบแผน{' '}
                  <strong className="text-slate-900 dark:text-white">{planToDelete?.name}</strong>{' '}
                  ออกจากระบบ
                  {affectedCustomersForDelete > 0 && (
                    <>
                      {' '}
                      (มีลูกค้า <strong>{affectedCustomersForDelete} ราย</strong>{' '}
                      ที่ได้รับสิทธิ์แผนนี้และจะถูกยกเลิกสิทธิ์อัตโนมัติ)
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-500 py-2.5 text-xs font-bold text-white hover:bg-rose-400"
              >
                <Trash2 className="h-4 w-4" />
                ยืนยันลบ Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
