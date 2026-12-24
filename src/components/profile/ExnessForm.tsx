import React, { useState } from 'react';
import { AlertCircle, KeyRound, X } from 'lucide-react';
import { useTrading } from '../../context/TradingContext';

const BOX =
  'mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white';
const LABEL = 'block text-xs font-semibold text-slate-700 dark:text-slate-300';

/** Connects an account on Exness's own platform, or replaces the key of the account given */
export const ExnessForm: React.FC<{ accountNumber?: string; onClose: () => void }> = ({
  accountNumber,
  onClose,
}) => {
  const { connectExness, isBusy } = useTrading();
  const [typedNumber, setTypedNumber] = useState('');
  const [apiKeyId, setApiKeyId] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const refused = await connectExness({
      accountNumber: accountNumber ?? typedNumber,
      apiKeyId,
      privateKey,
    });
    setError(refused);
    if (!refused) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 !mt-0 flex items-end justify-center bg-slate-950/70 backdrop-blur-sm sm:items-center sm:p-4">
      <form
        onSubmit={handleSubmit}
        autoComplete="off"
        className="max-h-dvh w-full max-w-md overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#111827]"
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {accountNumber ? `ใส่ API Key ใหม่ให้บัญชี #${accountNumber}` : 'เชื่อมบัญชี Exness'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ol className="mb-4 list-decimal space-y-1 rounded-xl bg-slate-50 py-3 pr-3 pl-7 text-xs leading-relaxed text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
          <li>
            ใน Personal Area ของ Exness เปิด <strong>API Management</strong> แล้วสร้าง API key
          </li>
          <li>
            เลือก Trading แบบ <strong>Read-only</strong> และเลือกบัญชีที่จะเชื่อม ไม่ต้องจำกัด IP
          </li>
          <li>คัดลอกสองค่าที่ได้มาวางด้านล่าง ถ้าทำ Private key หายต้องสร้างใหม่</li>
        </ol>

        {error && (
          <div
            role="alert"
            className="mb-3.5 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-600 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{error}</span>
          </div>
        )}

        <div className="space-y-3.5">
          {!accountNumber && (
            <label className={LABEL}>
              เลขบัญชี (บนแพลตฟอร์ม Exness ไม่ใช่ MT4/MT5)
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={20}
                value={typedNumber}
                onChange={(e) => setTypedNumber(e.target.value)}
                className={`font-mono-num ${BOX}`}
              />
            </label>
          )}
          <label className={LABEL}>
            API Key ID
            <input
              type="text"
              required
              maxLength={200}
              spellCheck={false}
              placeholder="exnsk-..."
              value={apiKeyId}
              onChange={(e) => setApiKeyId(e.target.value)}
              className={`font-mono-num ${BOX}`}
            />
          </label>
          <label className={LABEL}>
            Private key
            {/* Hidden, but not a password box: browsers would offer to save it and then fill it in
                on the sign-in page */}
            <input
              type="text"
              required
              maxLength={1000}
              spellCheck={false}
              value={privateKey}
              onChange={(e) => setPrivateKey(e.target.value)}
              className={`font-mono-num [-webkit-text-security:disc] ${BOX}`}
            />
          </label>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Private key เก็บแบบเข้ารหัสและไม่แสดงให้ใครดูอีก EABYM ใช้อ่านข้อมูลบัญชีเท่านั้น
          ไม่มีส่วนที่ส่งคำสั่งซื้อขาย
        </p>

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={isBusy}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            {isBusy ? 'กำลังเชื่อมต่อ...' : 'เชื่อมบัญชี'}
          </button>
        </div>
      </form>
    </div>
  );
};
