import React, { useState } from 'react';
import { Check, Lock, UserCheck, UserPlus } from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import { formatMoment } from '../../format';
import type { AdminData, SignUp } from '../../types/api';
import { ExpiryField, Field, inOneYear, TierPicker } from '../common/CustomerFields';

/** What the person filled in, and the rest of the Admin's form for the Admin to add */
const Request: React.FC<{ signUp: SignUp; admin: AdminData }> = ({ signUp, admin }) => {
  const { tiers, plans } = admin;
  const { approveSignUp, turnDownSignUp, isBusy } = useTrading();
  const planIdsOf = (code: string) => tiers.find((tier) => tier.code === code)?.planIds ?? [];

  const [tierCode, setTierCode] = useState(signUp.tierCode);
  const [subscriptionExpiresOn, setSubscriptionExpiresOn] = useState(inOneYear);
  const [pickedIds, setPickedIds] = useState(() => planIdsOf(signUp.tierCode));
  const [notes, setNotes] = useState('');
  const [isTurningDown, setIsTurningDown] = useState(false);

  // Without plans that were deleted while this was on screen
  const planIds = plans.map(({ id }) => id).filter((id) => pickedIds.includes(id));

  const handleTier = (code: string) => {
    setTierCode(code);
    if (planIdsOf(code).length > 0) setPickedIds(planIdsOf(code));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    approveSignUp(signUp, { tierCode, subscriptionExpiresOn, planIds, notes });
  };

  const contacts = [
    signUp.phone,
    signUp.lineHandle && `LINE ${signUp.lineHandle}`,
    signUp.telegramHandle && `Telegram ${signUp.telegramHandle}`,
  ].filter(Boolean);

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-2.5 sm:p-3.5 dark:border-slate-800 dark:bg-[#111827]"
    >
      <div className="break-words">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="min-w-0 text-sm font-bold text-slate-900 dark:text-white">
            {signUp.fullName}
          </span>
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
            รออนุมัติ
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          {signUp.email}
          {contacts.map((contact) => ` • ${contact}`)}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          ขอแพ็กเกจ {tiers.find((tier) => tier.code === signUp.tierCode)?.name} • ส่งเมื่อ{' '}
          {formatMoment(signUp.sentAt)}
        </p>
      </div>

      <TierPicker tiers={tiers} picked={tierCode} onPick={handleTier} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ExpiryField value={subscriptionExpiresOn} onChange={setSubscriptionExpiresOn} />
        <Field
          label="บันทึกภายใน (ไม่บังคับ)"
          maxLength={2000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="ลูกค้าไม่เห็นข้อความนี้"
        />
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Plan ที่จะเปิดสิทธิ์ให้ ({planIds.length}/{plans.length})
          {planIds.length === 0 && (
            <span className="ml-1.5 font-medium text-amber-700 dark:text-amber-300">
              ไม่เลือกก็อนุมัติได้ แล้วเปิดสิทธิ์ให้ภายหลัง
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {plans.map((plan) => {
            const isPicked = planIds.includes(plan.id);
            return (
              <button
                key={plan.id}
                type="button"
                aria-pressed={isPicked}
                onClick={() =>
                  setPickedIds(
                    isPicked ? planIds.filter((id) => id !== plan.id) : [...planIds, plan.id]
                  )
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                  isPicked
                    ? 'border-emerald-500/35 bg-emerald-500/[0.12] text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {isPicked ? (
                  <Check className="h-3 w-3 stroke-[2.8]" />
                ) : (
                  <Lock className="h-2.5 w-2.5" />
                )}
                {plan.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
        {isTurningDown ? (
          <>
            <span className="text-rose-600 dark:text-rose-300">คำขอนี้จะถูกลบ</span>
            <button
              type="button"
              onClick={() => setIsTurningDown(false)}
              className="rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => turnDownSignUp(signUp)}
              className="rounded-lg bg-rose-500 px-3 py-2 font-semibold text-white hover:bg-rose-400 disabled:opacity-60"
            >
              ยืนยันปฏิเสธ
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setIsTurningDown(true)}
              className="rounded-lg border border-rose-500/35 px-3 py-2 font-semibold text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
            >
              ปฏิเสธ
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-60"
            >
              <UserCheck className="h-3.5 w-3.5" />
              อนุมัติ & เปิดสิทธิ์ ({planIds.length} Plan)
            </button>
          </>
        )}
      </div>
    </form>
  );
};

/** People who asked for an account on the sign-in page */
export const SignUpRequests: React.FC<{ admin: AdminData }> = ({ admin }) =>
  admin.signUps.length > 0 && (
    <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-amber-500/[0.06] p-2.5 sm:p-3.5">
      <div>
        <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
          <UserPlus className="h-4 w-4 text-amber-500" />
          คำขอสมัครรออนุมัติ ({admin.signUps.length})
        </h3>
        <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
          ระบบไม่ได้ตรวจว่าอีเมลเป็นของผู้สมัครจริง ยืนยันกับเจ้าตัวก่อนอนุมัติ
        </p>
      </div>
      <div className="max-h-[680px] space-y-3 overflow-y-auto">
        {admin.signUps.map((signUp) => (
          <Request key={signUp.id} signUp={signUp} admin={admin} />
        ))}
      </div>
    </div>
  );
