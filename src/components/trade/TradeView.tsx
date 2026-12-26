/** Where a customer starts a plan and sees what it finds. Nothing here opens an order yet. */
import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CreditCard,
  ListChecks,
  Play,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import { SESSION_FILTERS } from '../../data/marketHours';
import { DEFAULT_RISK_GUARD } from '../../data/riskGuard';
import { formatMoment, formatSecond } from '../../format';
import type { Account, CustomerData, CustomerPlan } from '../../types/api';
import { BotStatusBadge } from '../common/StatusBadge';
import { Card } from './Card';
import { SignalList } from './SignalList';

const BUTTON =
  'inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50';

const { sessionFilter, maxDailyLossPercent } = DEFAULT_RISK_GUARD;
const session = SESSION_FILTERS[sessionFilter];

const LIMITS = [
  { label: 'เวลาเปิดออเดอร์', value: `${session.name} ${session.hours}` },
  { label: 'SL และ TP', value: 'ตั้งไปพร้อมออเดอร์ ให้ Exness ปิดเอง ระบบไม่เลื่อนให้' },
  {
    label: 'ขาดทุนต่อวัน',
    value: `ถึง ${maxDailyLossPercent}% แล้วไม่เปิดเพิ่ม เริ่มนับเมื่อระบบส่งออเดอร์จริง`,
  },
  { label: 'ข่าว', value: 'ยังไม่มีตัวกรองข่าว ช่วงข่าวแรงต้องกดหยุดเอง' },
  { label: 'กราฟ', value: 'ดูในโปรแกรมของ Exness' },
];

const Rows: React.FC<{ rows: { label: string; value: React.ReactNode }[] }> = ({ rows }) => (
  <dl className="space-y-2.5 text-xs">
    {rows.map(({ label, value }) => (
      <div key={label} className="flex gap-3">
        <dt className="w-28 shrink-0 text-slate-500 dark:text-slate-400">{label}</dt>
        <dd className="min-w-0 font-medium break-words text-slate-800 dark:text-slate-100">
          {value}
        </dd>
      </div>
    ))}
  </dl>
);

const StatusCard: React.FC<{ account: Account; hasKey: boolean; canEdit: boolean }> = ({
  account,
  hasKey,
  canEdit,
}) => {
  const { stopPlan, setActiveTab, isBusy } = useTrading();
  const { run, problem } = account;
  const notes = [
    run?.isLate &&
      (run.checkNote
        ? 'แท่งที่ปิดล่าสุดยังไม่ได้ตรวจ'
        : 'แท่งที่ปิดล่าสุดยังไม่ได้ตรวจ ถ้าแท่งถัดไปยังเป็นแบบนี้ ให้กดหยุดแล้วเริ่มใหม่'),
    run?.checkNote,
    problem !== run?.checkNote && problem,
    run?.hasNewerValues && 'Admin แก้ Plan นี้หลังจากเริ่ม ค่าใหม่จะใช้เมื่อหยุดแล้วเริ่มใหม่',
  ].filter((note) => typeof note === 'string');

  return (
    <Card
      icon={Activity}
      title="สถานะ"
      aside={<BotStatusBadge status={run ? 'running' : 'stopped'} />}
      className="lg:col-span-5"
    >
      {run ? (
        <Rows
          rows={[
            { label: 'Plan', value: `${run.plan.name} ${run.plan.version}` },
            { label: 'ตรวจแท่ง', value: `${run.plan.symbols.join(', ')} • ${run.plan.timeframe}` },
            { label: 'เริ่มเมื่อ', value: formatMoment(run.startedAt) },
            {
              label: 'ตรวจล่าสุด',
              value: run.checkedAt ? formatSecond(run.checkedAt) : 'ยังไม่ได้ตรวจ',
            },
            { label: 'ตรวจครั้งต่อไป', value: formatMoment(run.nextCheckAt) },
          ]}
        />
      ) : (
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {hasKey
            ? 'ยังไม่มี Plan ทำงาน เลือก Plan แล้วกดเริ่ม'
            : 'บัญชีนี้ยังไม่ได้เชื่อมกับ Exness ด้วย API Key จึงยังเริ่มไม่ได้'}
        </p>
      )}

      {notes.length > 0 && (
        <ul className="mt-4 space-y-1.5 rounded-xl border border-amber-500/35 bg-amber-500/[0.06] p-3 text-xs leading-relaxed text-amber-700 dark:text-amber-300">
          {notes.map((note) => (
            <li key={note} className="flex gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 break-words">{note}</span>
            </li>
          ))}
        </ul>
      )}

      {canEdit && run && (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => stopPlan(account)}
          className={`${BUTTON} mt-4 bg-rose-500 hover:bg-rose-400`}
        >
          <Square className="h-3.5 w-3.5 fill-current" />
          หยุด
        </button>
      )}
      {canEdit && !run && !hasKey && (
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`${BUTTON} mt-4 bg-sky-500 hover:bg-sky-400`}
        >
          ไปเชื่อมที่หน้าโปรไฟล์
        </button>
      )}
    </Card>
  );
};

const PlanOption: React.FC<{ plan: CustomerPlan; isChosen: boolean; onChoose: () => void }> = ({
  plan,
  isChosen,
  onChoose,
}) => {
  const filters = plan.indicators.filter(({ code }) => code !== plan.trigger);
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-xl border p-3.5 transition has-[:disabled]:cursor-default has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky-500/50 ${
        isChosen
          ? 'border-sky-500/60 bg-sky-500/[0.07]'
          : 'border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/50'
      }`}
    >
      <input
        type="radio"
        name="plan"
        checked={isChosen}
        onChange={onChoose}
        className="mt-0.5 h-4 w-4 shrink-0 accent-sky-500"
      />
      <span className="min-w-0 space-y-1 text-xs text-slate-600 dark:text-slate-300">
        <span className="block text-sm font-bold break-words text-slate-900 dark:text-white">
          {plan.name}{' '}
          <span className="font-mono-num text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {plan.version}
          </span>
        </span>
        <span className="block font-semibold">
          {plan.symbols.join(', ')} • {plan.timeframe}
        </span>
        <span className="block">
          จับจังหวะด้วย {plan.trigger ?? '-'}
          {filters.length > 0 && ` • ตัวกรอง ${filters.map(({ code }) => code).join(', ')}`}
        </span>
        <span className="block">
          เสี่ยง {plan.defaultRiskPercent}% ของ Equity ต่อไม้ • TP ไกล {plan.minRewardRisk}{' '}
          เท่าของ SL
        </span>
        {plan.cannotRun && (
          <span className="block font-medium text-amber-700 dark:text-amber-300">
            ยังเริ่มไม่ได้: {plan.cannotRun}
          </span>
        )}
      </span>
    </label>
  );
};

const PlanChoice: React.FC<{
  account: Account;
  plans: CustomerPlan[];
  hasKey: boolean;
  canEdit: boolean;
}> = ({ account, plans, hasKey, canEdit }) => {
  const { startPlan, isBusy } = useTrading();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const chosenId = account.run ? account.planId : (pickedId ?? account.planId);
  const chosen = plans.find(({ id }) => id === chosenId);

  return (
    <Card icon={ListChecks} title="เลือก Plan" className="lg:col-span-7">
      {plans.length === 0 && (
        <p className="text-xs text-slate-600 dark:text-slate-300">
          ยังไม่มีสิทธิ์ Plan กรุณาติดต่อ Admin
        </p>
      )}
      <fieldset disabled={!canEdit || account.run !== null} className="grid gap-2.5">
        <legend className="sr-only">Plan ที่จะใช้กับบัญชีนี้</legend>
        {plans.map((plan) => (
          <PlanOption
            key={plan.id}
            plan={plan}
            isChosen={plan === chosen}
            onChoose={() => setPickedId(plan.id)}
          />
        ))}
      </fieldset>

      {canEdit && plans.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {account.run ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              กดหยุดก่อน แล้วจึงเปลี่ยน Plan ได้
            </p>
          ) : (
            <button
              type="button"
              disabled={isBusy || !hasKey || !chosen || chosen.cannotRun !== null}
              onClick={() => chosen && startPlan(account, chosen)}
              className={`${BUTTON} bg-emerald-600 hover:bg-emerald-500`}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              เริ่มบันทึกสัญญาณ
            </button>
          )}
        </div>
      )}
    </Card>
  );
};

export const TradeView: React.FC<{ customer: CustomerData; account: Account | undefined }> = ({
  customer: { plans, brokers, signals },
  account,
}) => {
  const { session: signedIn, setActiveTab } = useTrading();
  const canEdit = signedIn?.user?.role === 'customer'; // an Admin only looks
  const isExness = brokers.some(({ id, platform }) => id === account?.brokerId && platform === 'API');
  const hasKey =
    isExness && (account?.connection !== 'disconnected' || account.problem !== null);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div>
        <h1 className="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
          เทรดตาม Plan
        </h1>
        <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
          ระบบตรวจเงื่อนไขของ Plan ทุกครั้งที่แท่งปิด
        </p>
      </div>

      <p className="rounded-xl border border-sky-500/30 bg-sky-500/[0.07] px-3.5 py-3 text-xs leading-relaxed text-sky-800 dark:text-sky-200">
        <strong>ตอนนี้บันทึกสัญญาณอย่างเดียว ยังไม่ส่งออเดอร์ไป Exness</strong>{' '}
        ใช้ดูว่า Plan จะเปิดออเดอร์เมื่อไร กี่ lot และวาง SL กับ TP ตรงไหน
      </p>

      {account ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-5">
          <StatusCard account={account} hasKey={hasKey} canEdit={canEdit} />
          <PlanChoice
            key={account.id}
            account={account}
            plans={plans}
            hasKey={hasKey}
            canEdit={canEdit}
          />
          <SignalList
            key={`${account.id} signals`}
            signals={signals.filter(({ accountId }) => accountId === account.id)}
            currency={account.currency}
          />
          <Card icon={ShieldCheck} title="ขอบเขตของระบบ" className="lg:col-span-5">
            <Rows rows={LIMITS} />
          </Card>
        </div>
      ) : (
        <Card icon={CreditCard} title="ยังไม่มีบัญชีเทรด">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            ต้องเชื่อมบัญชี Exness ด้วย API Key ก่อน จึงจะเริ่ม Plan ได้
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`${BUTTON} mt-4 bg-sky-500 hover:bg-sky-400`}
            >
              ไปเชื่อมที่หน้าโปรไฟล์
            </button>
          )}
        </Card>
      )}
    </div>
  );
};
