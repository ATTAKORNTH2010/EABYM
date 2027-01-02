import React from 'react';
import { Award, ChevronDown, Sparkles } from 'lucide-react';
import { formatDay } from '../../format';
import type { CustomerData, CustomerPlan } from '../../types/api';
import { PlanTexts } from '../common/PlanTexts';
import { RiskBadge } from '../common/StatusBadge';

const PlanCard: React.FC<{ plan: CustomerPlan }> = ({ plan }) => (
  <article className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900/50">
    <div className="flex flex-wrap items-center gap-1.5">
      <h3 className="min-w-0 text-sm font-bold break-words text-slate-900 sm:text-base dark:text-white">
        {plan.name}
      </h3>
      <span className="font-mono-num rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {plan.version}
      </span>
      <RiskBadge level={plan.riskLevel} />
    </div>
    <p className="mt-1 text-xs break-words text-slate-500 dark:text-slate-400">{plan.subtitle}</p>

    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
      <span className="inline-flex items-center gap-1">
        <Sparkles className="h-3 w-3 shrink-0 text-amber-500" />
        {plan.masterName}
      </span>
      <span>
        {plan.symbols.join(' / ')} • {plan.timeframe} • {plan.style}
      </span>
    </div>

    <dl className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
      {[
        { label: 'อ้างอิง/เดือน', value: plan.monthlyReturnRange },
        { label: 'ความเสี่ยงต่อไม้', value: `${plan.defaultRiskPercent}%` },
        { label: 'เปิดพร้อมกันสูงสุด', value: `${plan.defaultMaxOrders} ไม้` },
        { label: 'ทุนแนะนำ', value: `$${plan.minCapitalUsd.toLocaleString('en-US')}` },
      ].map((item) => (
        <div key={item.label} className="rounded-lg bg-white px-1.5 py-2 dark:bg-[#111827]">
          <dt className="text-[10px] text-slate-500 dark:text-slate-400">{item.label}</dt>
          <dd className="font-mono-num mt-0.5 text-xs font-bold break-words text-slate-900 dark:text-white">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>

    <details className="group mt-3 text-xs">
      <summary className="flex cursor-pointer list-none items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 [&::-webkit-details-marker]:hidden">
        <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
        รายละเอียดแผน
      </summary>
      <div className="mt-2 space-y-2.5 text-slate-600 dark:text-slate-300">
        <PlanTexts description={plan.description} situation={plan.situation} />
      </div>
      {plan.indicators.length > 0 && (
        <>
          <p className="mt-2.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Indicator ที่ใช้
          </p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {plan.indicators.map((indicator) => (
              <li
                key={indicator.id}
                className="rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300"
              >
                {indicator.name}
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  </article>
);

/** The first thing a customer sees after signing in */
export const GrantedPlans: React.FC<Pick<CustomerData, 'profile' | 'plans'>> = ({
  profile,
  plans,
}) => (
  <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
    <div className="mb-4 flex items-start justify-between gap-2">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base dark:text-white">
          <Award className="h-4 w-4 shrink-0 text-sky-500" />
          Plan ที่สมัครไว้
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          แพ็กเกจ {profile.tier} • ใช้ได้ถึง {formatDay(profile.subscriptionExpiresOn)}
        </p>
      </div>
      <span className="shrink-0 rounded-full border border-sky-500/25 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
        {plans.length} แผน
      </span>
    </div>

    {plans.length > 0 ? (
      <div className={`grid grid-cols-1 gap-3 ${plans.length > 1 ? 'lg:grid-cols-2' : ''}`}>
        {plans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} />
        ))}
      </div>
    ) : (
      <p className="rounded-xl border border-amber-500/35 bg-amber-500/[0.06] px-3.5 py-3 text-xs text-amber-700 dark:text-amber-300">
        ยังไม่มีสิทธิ์ Plan — กรุณาติดต่อ Admin
      </p>
    )}
  </section>
);
