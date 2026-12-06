import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Server,
  Trash2,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import { SUPPORTED_BROKER_OPTIONS } from '../../data/mockData';
import type { SupportedBrokerName } from '../../types/trading';

export const BrokerSetupCard: React.FC = () => {
  const {
    activeAccount,
    brokerCredentials,
    isBrokerConfigured,
    saveBrokerCredentials,
    clearBrokerCredentials,
  } = useTrading();

  const [selectedBroker, setSelectedBroker] = useState<SupportedBrokerName | ''>(
    brokerCredentials.brokerName
  );
  const [server, setServer] = useState<string>(brokerCredentials.server);
  const [password, setPassword] = useState<string>(brokerCredentials.password);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(!isBrokerConfigured);
  const [formError, setFormError] = useState<string | null>(null);

  // Sync form state whenever the active trading account or saved credentials change
  useEffect(() => {
    setSelectedBroker(brokerCredentials.brokerName);
    setServer(brokerCredentials.server);
    setPassword(brokerCredentials.password);
    setIsEditing(!brokerCredentials.configured);
    setFormError(null);
    setShowPassword(false);
  }, [activeAccount.id, brokerCredentials]);

  const currentOption = SUPPORTED_BROKER_OPTIONS.find((b) => b.name === selectedBroker);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBroker) {
      setFormError('กรุณาเลือกโบรกเกอร์จากรายการ (Exness, XM หรือ Murrand)');
      return;
    }
    if (!server.trim()) {
      setFormError('กรุณากรอกชื่อ Server ของโบรกเกอร์');
      return;
    }
    if (!password.trim()) {
      setFormError('กรุณากรอกรหัสผ่านบัญชีเทรด (Password)');
      return;
    }

    const ok = saveBrokerCredentials(selectedBroker, server, password);
    if (ok) {
      setFormError(null);
      setIsEditing(false);
    }
  };

  return (
    <section
      id="broker-setup-section"
      className={`rounded-2xl border bg-white p-4 shadow-sm sm:p-5 dark:bg-[#111827] ${
        isBrokerConfigured
          ? 'border-emerald-500/30 dark:border-emerald-500/25'
          : 'border-amber-500/45 ring-1 ring-amber-500/20'
      }`}
    >
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-slate-200/80 pb-3.5 dark:border-slate-800">
        <div className="flex items-start gap-2.5">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              isBrokerConfigured
                ? 'bg-emerald-500/15 text-emerald-500'
                : 'bg-amber-500/15 text-amber-500'
            }`}
          >
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
              กำหนดการเชื่อมต่อโบรกเกอร์ (ก่อน Start EA)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              บัญชี <span className="font-mono-num font-semibold">#{activeAccount.accountNumber}</span> •
              กรุณาเลือกโบรกเกอร์และกรอก Server / Password ด้วยตนเองก่อนเริ่มทำงาน EA
            </p>
          </div>
        </div>

        {isBrokerConfigured ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/[0.12] px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            พร้อม Start EA
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/[0.12] px-2.5 py-1 text-[11px] font-semibold text-amber-600 dark:text-amber-300">
            <Lock className="h-3.5 w-3.5" />
            ต้องกรอกก่อน Start EA
          </span>
        )}
      </div>

      {/* Saved / Ready Summary View */}
      {isBrokerConfigured && !isEditing ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">โบรกเกอร์ที่เลือก</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {brokerCredentials.brokerName}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Server</p>
              <p className="font-mono-num mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                {brokerCredentials.server}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Password</p>
              <p className="font-mono-num mt-1 text-sm font-bold tracking-widest text-slate-900 dark:text-white">
                ••••••••
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              บันทึกเมื่อ {brokerCredentials.updatedAt ?? 'เมื่อสักครู่'} • ข้อมูลพร้อมสำหรับการสั่ง Start EA
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Edit3 className="h-3.5 w-3.5" />
                แก้ไขข้อมูล
              </button>
              <button
                type="button"
                onClick={clearBrokerCredentials}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 px-3 py-1.5 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                ล้างข้อมูล
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Customer Entry Form */
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Broker Selector List: Exness, XM, Murrand */}
          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              1. เลือกโบรกเกอร์ <span className="text-rose-500">*</span>
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-3">
              {SUPPORTED_BROKER_OPTIONS.map((broker) => {
                const isSelected = selectedBroker === broker.name;
                return (
                  <button
                    key={broker.id}
                    type="button"
                    onClick={() => {
                      setSelectedBroker(broker.name);
                      setFormError(null);
                    }}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                      isSelected
                        ? 'border-sky-500 bg-sky-500/[0.10] ring-1 ring-sky-500/40'
                        : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                        {broker.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {broker.platform}
                      </p>
                    </div>
                    <div
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                        isSelected
                          ? 'border-sky-500 bg-sky-500 text-white'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Server & Password Inputs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                2. Server <span className="text-rose-500">*</span>
              </label>
              <div className="relative mt-1.5">
                <Server className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={server}
                  onChange={(e) => {
                    setServer(e.target.value);
                    setFormError(null);
                  }}
                  placeholder={currentOption?.serverPlaceholder ?? 'เช่น Exness-MT5Real14'}
                  className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                3. Password (รหัสผ่านบัญชีเทรด) <span className="text-rose-500">*</span>
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="กรอกรหัสผ่าน MT4 / MT5"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-10 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {isBrokerConfigured && (
              <button
                type="button"
                onClick={() => {
                  setSelectedBroker(brokerCredentials.brokerName);
                  setServer(brokerCredentials.server);
                  setPassword(brokerCredentials.password);
                  setIsEditing(false);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                ยกเลิก
              </button>
            )}
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-sky-500/20 transition hover:bg-sky-400 active:scale-[0.99] sm:w-auto sm:text-sm"
            >
              <CheckCircle2 className="h-4 w-4" />
              บันทึกและเชื่อมต่อโบรกเกอร์
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
