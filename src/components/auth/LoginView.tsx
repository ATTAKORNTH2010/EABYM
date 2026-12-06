import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserCheck,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import { ADMIN_ACCOUNT } from '../../data/mockData';

export const LoginView: React.FC = () => {
  const { login, customers, theme, toggleTheme } = useTrading();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const result = login(identifier, password);
    if (!result.ok && result.error) {
      setErrorMsg(result.error);
    }
  };

  const handleQuickLogin = (email: string, pass: string, submitImmediately = false) => {
    setIdentifier(email);
    setPassword(pass);
    setErrorMsg(null);
    if (submitImmediately) {
      const result = login(email, pass);
      if (!result.ok && result.error) {
        setErrorMsg(result.error);
      }
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Subtle Ambient Background Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-24 h-80 w-80 rounded-full bg-sky-500/15 blur-3xl dark:bg-sky-500/15" />
        <div className="absolute right-0 bottom-0 h-80 w-80 rounded-full bg-indigo-500/15 blur-3xl dark:bg-indigo-500/15" />
      </div>

      {/* Minimal Top Bar */}
      <header className="pt-safe relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-cyan-500 to-emerald-500 text-white shadow-lg shadow-sky-500/20">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                EABYM
              </span>
              <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-600 dark:text-sky-300">
                EA PLATFORM
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Smart Automated Trading Control
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="สลับโหมดสี"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/80 text-slate-600 backdrop-blur-md transition hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:text-white"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </header>

      {/* Main Responsive Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 pt-2 pb-10 sm:px-6">
        <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left Showcase Column (Tablet Landscape / Desktop) */}
          <div className="hidden space-y-6 lg:col-span-6 lg:block">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-600 dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              Auto Role Detection • Mobile & Tablet Ready
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-900 xl:text-4xl dark:text-white">
                ควบคุมบอท EA และแผนจาก
                <span className="bg-gradient-to-r from-sky-400 to-emerald-400 bg-clip-text text-transparent">
                  {' '}
                  Master Trade{' '}
                </span>
                ในที่เดียว
              </h1>
              <p className="max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                เข้าสู่ระบบด้วยบัญชีเดียว ระบบจะตรวจสอบและแยกสิทธิ์การใช้งานอัตโนมัติระหว่างผู้ดูแลระบบ (Admin) และลูกค้า พร้อมโหลดเฉพาะ Master Plan ที่ได้รับอนุมัติ
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-4 backdrop-blur-md dark:border-slate-800 dark:bg-[#111827]/85">
                <ShieldCheck className="h-5 w-5 text-indigo-500" />
                <h3 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white">
                  Role: Admin อัตโนมัติ
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  เข้าถึงหน้า Register ลูกค้าใหม่ ผูกโบรกเกอร์ และกำหนดสิทธิ์ Plan เฉพาะรายบุคคล
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-4 backdrop-blur-md dark:border-slate-800 dark:bg-[#111827]/85">
                <SlidersHorizontal className="h-5 w-5 text-emerald-500" />
                <h3 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white">
                  Role: ลูกค้า (Client)
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  เห็นเฉพาะ Plan ที่ได้รับสิทธิ์ ปรับ Indicator เสริม สั่ง Start/Stop และรับแจ้งเตือนเรียลไทม์
                </p>
              </div>
            </div>
          </div>

          {/* Right Auth Column (Full Width Mobile/Tablet Portrait -> 6 Cols Desktop) */}
          <div className="mx-auto w-full max-w-md space-y-4 lg:col-span-6 lg:max-w-lg">
            {/* Login Card */}
            <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-xl backdrop-blur-xl sm:p-6 dark:border-slate-800 dark:bg-[#111827]/95">
              <div className="mb-5">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  เข้าสู่ระบบ (Sign In)
                </h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                  กรอกอีเมลหรือรหัสสมาชิก ระบบจะแยกสิทธิ์ Admin / ลูกค้าให้อัตโนมัติ
                </p>
              </div>

              {errorMsg && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    อีเมล หรือ รหัสสมาชิก
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="admin@eabym.io หรือ attakorn.th@eabym.io"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:bg-slate-950"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    รหัสผ่าน (Password)
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="กรอกรหัสผ่าน"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 transition hover:from-sky-400 hover:to-indigo-500 active:scale-[0.99]"
                >
                  <span>เข้าสู่ระบบ</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  ระบบปิดการสมัครสมาชิกด้วยตนเอง — เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถลงทะเบียนบัญชีลูกค้าและกำหนดสิทธิ์ Plan ได้
                </span>
              </div>
            </div>

            {/* Prototype Quick-Test Accounts Panel */}
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-[#111827]/90">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  บัญชีทดสอบสำหรับ Prototype (แตะเพื่อเข้าสู่ระบบ)
                </p>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  แยก Role อัตโนมัติ
                </span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                {/* Admin Quick Account */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/[0.07] p-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        <ShieldCheck className="h-3 w-3" />
                        ADMIN
                      </span>
                      <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {ADMIN_ACCOUNT.displayName}
                      </span>
                    </div>
                    <p className="font-mono-num mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {ADMIN_ACCOUNT.email} / {ADMIN_ACCOUNT.password}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickLogin(ADMIN_ACCOUNT.email, ADMIN_ACCOUNT.password, false)}
                      className="rounded-lg border border-indigo-500/30 px-2 py-1 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-500/10 dark:text-indigo-300"
                    >
                      กรอก
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickLogin(ADMIN_ACCOUNT.email, ADMIN_ACCOUNT.password, true)}
                      className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
                    >
                      เข้าเลย
                    </button>
                  </div>
                </div>

                {/* Customer Quick Accounts (including newly registered ones!) */}
                {customers.map((cust) => (
                  <div
                    key={cust.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-900/50"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-600 dark:text-sky-300">
                          <UserCheck className="h-3 w-3" />
                          ลูกค้า
                        </span>
                        <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {cust.fullName}
                        </span>
                        <span className="font-mono-num rounded bg-emerald-500/[0.12] px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                          {cust.allowedPlanIds.length} Plan
                        </span>
                        {cust.status === 'suspended' && (
                          <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-500">
                            Suspended
                          </span>
                        )}
                      </div>
                      <p className="font-mono-num mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {cust.email} / {cust.password}
                      </p>
                    </div>

                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleQuickLogin(cust.email, cust.password, false)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        กรอก
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickLogin(cust.email, cust.password, true)}
                        className="rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-400"
                      >
                        เข้าเลย
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
