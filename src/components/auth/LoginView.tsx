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
  UserPlus,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import type { SignUpChoices } from '../../types/api';
import { SignUpForm } from './SignUpForm';

const SignInForm: React.FC<{ onSignUp: (choices: SignUpChoices | null) => void }> = ({
  onSignUp,
}) => {
  const { login, loadSignUpChoices, isBusy } = useTrading();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOpening, setIsOpening] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setErrorMsg(await login(identifier, password));
  };

  const handleSignUp = async () => {
    setIsOpening(true);
    onSignUp(await loadSignUpChoices());
    setIsOpening(false);
  };

  return (
    <>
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
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="you@example.com หรือ EABYM-12345"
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
              required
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
          disabled={isBusy}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 transition hover:from-sky-400 hover:to-indigo-500 active:scale-[0.99] disabled:opacity-60"
        >
          <span>{isBusy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <button
        type="button"
        disabled={isOpening}
        onClick={handleSignUp}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-500/40 py-3 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-500/10 active:scale-[0.99] disabled:opacity-60 dark:text-indigo-300"
      >
        <UserPlus className="h-4 w-4" />
        {isOpening ? 'กำลังเปิดแบบฟอร์ม...' : 'สมัครสมาชิก (Register)'}
      </button>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span>
          สมัครเองได้ และเริ่มใช้งานได้เมื่อผู้ดูแลระบบ (Admin) อนุมัติและกำหนดสิทธิ์ Plan ให้แล้ว
          หากลืมรหัสผ่าน กรุณาขอรหัสชั่วคราวจากผู้ดูแลระบบ
        </span>
      </div>
    </>
  );
};

export const LoginView: React.FC = () => {
  const { theme, toggleTheme } = useTrading();
  /** The sign-up form is open once they are there */
  const [signUpChoices, setSignUpChoices] = useState<SignUpChoices | null>(null);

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
                  ลงทะเบียนหรืออนุมัติลูกค้าใหม่ สร้าง Plan ใน Cockpit และกำหนดสิทธิ์ Plan เฉพาะรายบุคคล
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-4 backdrop-blur-md dark:border-slate-800 dark:bg-[#111827]/85">
                <SlidersHorizontal className="h-5 w-5 text-emerald-500" />
                <h3 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white">
                  Role: ลูกค้า (Client)
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  เห็นเฉพาะ Plan ที่ได้รับสิทธิ์ และจัดการข้อมูลส่วนตัวกับรหัสผ่านของตัวเอง
                </p>
              </div>
            </div>
          </div>

          {/* Right Auth Column (Full Width Mobile/Tablet Portrait -> 6 Cols Desktop) */}
          <div className="mx-auto w-full max-w-md space-y-4 lg:col-span-6 lg:max-w-lg">
            <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-xl backdrop-blur-xl sm:p-6 dark:border-slate-800 dark:bg-[#111827]/95">
              {signUpChoices ? (
                <SignUpForm choices={signUpChoices} onBack={() => setSignUpChoices(null)} />
              ) : (
                <SignInForm onSignUp={setSignUpChoices} />
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
