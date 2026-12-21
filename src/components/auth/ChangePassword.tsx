import React, { useState } from 'react';
import { AlertCircle, KeyRound, LogOut, X } from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import type { SessionUser } from '../../types/api';

const BOX =
  'mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white';

/** The current password is not asked for after signing in with a temporary one */
const PasswordForm: React.FC<{ user: SessionUser; onDone?: () => void }> = ({ user, onDone }) => {
  const { changePassword, isBusy } = useTrading();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeated, setRepeated] = useState('');
  const [isShown, setIsShown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next !== repeated) {
      setError('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน');
      return;
    }
    const refused = await changePassword(next, user.mustChangePassword ? undefined : current);
    setError(refused);
    if (!refused) onDone?.();
  };

  const boxes = [
    ...(user.mustChangePassword
      ? []
      : [{ label: 'รหัสผ่านปัจจุบัน', value: current, set: setCurrent, isNew: false }]),
    {
      label: 'รหัสผ่านใหม่ (อย่างน้อย 10 ตัวอักษร)',
      value: next,
      set: setNext,
      isNew: true,
    },
    { label: 'รหัสผ่านใหม่อีกครั้ง', value: repeated, set: setRepeated, isNew: true },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tells password managers whose password this is */}
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
        บัญชี
        <input
          type="email"
          readOnly
          autoComplete="username"
          value={user.email}
          className={`${BOX} opacity-70`}
        />
      </label>
      {boxes.map(({ label, value, set, isNew }) => (
        <label
          key={label}
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          {label}
          <input
            type={isShown ? 'text' : 'password'}
            required
            minLength={isNew ? 10 : undefined}
            maxLength={200}
            autoComplete={isNew ? 'new-password' : 'current-password'}
            value={value}
            onChange={(e) => {
              set(e.target.value);
              setError(null);
            }}
            className={BOX}
          />
        </label>
      ))}
      <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
        <input
          type="checkbox"
          checked={isShown}
          onChange={() => setIsShown((shown) => !shown)}
          className="h-4 w-4 accent-sky-500"
        />
        แสดงรหัสผ่าน
      </label>

      <button
        type="submit"
        disabled={isBusy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 transition hover:from-sky-400 hover:to-indigo-500 disabled:opacity-60"
      >
        <KeyRound className="h-4 w-4" />
        {isBusy ? 'กำลังบันทึก...' : 'บันทึกรหัสผ่านใหม่'}
      </button>
    </form>
  );
};

/** Shown instead of everything else to people who signed in with a temporary password */
export const NewPasswordView: React.FC<{ user: SessionUser }> = ({ user }) => {
  const { logout } = useTrading();
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xl sm:p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">ตั้งรหัสผ่านของคุณ</h1>
        <p className="mt-1 mb-5 text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-slate-400">
          สวัสดี {user.fullName} คุณเข้าสู่ระบบด้วยรหัสชั่วคราว
          กรุณาตั้งรหัสผ่านใหม่ก่อนเริ่มใช้งาน ผู้ดูแลระบบจะไม่เห็นรหัสที่คุณตั้ง
        </p>
        <PasswordForm user={user} />
        <button
          type="button"
          onClick={logout}
          className="mt-4 flex w-full items-center justify-center gap-2 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <LogOut className="h-3.5 w-3.5" />
          ออกจากระบบ
        </button>
      </div>
    </main>
  );
};

export const ChangePasswordModal: React.FC<{ user: SessionUser; onClose: () => void }> = ({
  user,
  onClose,
}) => (
  <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-sm sm:items-center sm:p-4">
    <div className="max-h-dvh w-full max-w-md overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#111827]">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">เปลี่ยนรหัสผ่าน</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิด"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <PasswordForm user={user} onDone={onClose} />
    </div>
  </div>
);
