import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, UserPlus } from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import type { SignUpChoices } from '../../types/api';
import { CustomerFields, Field, noDetails, STAR } from '../common/CustomerFields';

const HEADING = 'text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400';

/** The Admin's form for a new customer, with a password and without what the Admin decides */
export const SignUpForm: React.FC<{ choices: SignUpChoices; onBack: () => void }> = ({
  choices: { tiers },
  onBack,
}) => {
  const { signUp, isBusy } = useTrading();
  const [details, setDetails] = useState(() => noDetails(tiers[0].code));
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [isShown, setIsShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSent, setIsSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== repeated) {
      setError('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
      return;
    }
    const refused = await signUp({ ...details, password });
    setError(refused);
    setIsSent(!refused);
  };

  if (isSent) {
    return (
      <div className="space-y-3 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">ส่งคำขอสมัครแล้ว</h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          เมื่อผู้ดูแลระบบ (Admin) อนุมัติแล้ว เข้าสู่ระบบได้ด้วย{' '}
          <strong className="break-words text-slate-900 dark:text-white">{details.email}</strong>{' '}
          และรหัสผ่านที่คุณเพิ่งตั้ง
        </p>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          ระบบยังไม่ส่งข้อความแจ้งผล กรุณาสอบถามผู้ดูแลระบบ
        </p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับไปหน้าเข้าสู่ระบบ
        </button>
      </div>
    );
  }

  const passwordBox = {
    type: isShown ? 'text' : 'password',
    required: true,
    minLength: 10,
    maxLength: 200,
    autoComplete: 'new-password',
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-3 dark:border-slate-800">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <UserPlus className="h-4 w-4 text-indigo-500" />
          สมัครสมาชิก (Register)
        </h2>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          เข้าสู่ระบบ
        </button>
      </div>

      <div className="space-y-3">
        <p className={HEADING}>1. ข้อมูลของคุณ & แพ็กเกจ</p>
        <CustomerFields
          details={details}
          onChange={(change) => setDetails((now) => ({ ...now, ...change }))}
          tiers={tiers}
          tierLabel="ระดับแพ็กเกจที่ต้องการ"
        />
      </div>

      <div className="space-y-3 border-t border-slate-200/80 pt-4 dark:border-slate-800">
        <p className={HEADING}>2. ตั้งรหัสผ่าน (อย่างน้อย 10 ตัวอักษร)</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field
            {...passwordBox}
            label={<>รหัสผ่าน {STAR}</>}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Field
            {...passwordBox}
            label={<>รหัสผ่านอีกครั้ง {STAR}</>}
            value={repeated}
            onChange={(e) => setRepeated(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={isShown}
            onChange={() => setIsShown((shown) => !shown)}
            className="h-4 w-4 accent-indigo-500"
          />
          แสดงรหัสผ่าน
        </label>
      </div>

      <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300">
        ผู้ดูแลระบบ (Admin) เป็นผู้อนุมัติ พร้อมกำหนดสิทธิ์ Plan และวันหมดอายุ
        คุณจะเข้าสู่ระบบได้หลังจากนั้น
      </p>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isBusy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-500 active:scale-[0.99] disabled:opacity-60"
      >
        <UserPlus className="h-4 w-4" />
        {isBusy ? 'กำลังส่งคำขอ...' : 'ส่งคำขอสมัคร'}
      </button>
    </form>
  );
};
