import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Eye,
  Lock,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import type { AccountMode, CustomerRecord, UserProfile } from '../../types/trading';
import { AccountModeBadge, RiskBadge, formatMoney } from '../common/StatusBadge';

const TIER_DEFAULT_PLANS: Record<UserProfile['tier'], string[]> = {
  Starter: ['plan-steady-trend'],
  'Pro Trader': ['plan-gold-scalper', 'plan-steady-trend'],
  'VIP Institutional': [
    'plan-gold-scalper',
    'plan-steady-trend',
    'plan-smart-grid',
    'plan-london-breakout',
  ],
};

export const AdminRegisterView: React.FC = () => {
  const {
    role,
    isAdminAccount,
    setActiveTab,
    exitCustomerPreview,
    logout,
    customers,
    activeCustomer,
    allAccounts,
    brokers,
    allMasterPlans,
    registerCustomer,
    toggleCustomerPlanAccess,
    toggleCustomerStatus,
    previewAsCustomer,
  } = useTrading();

  const [mobilePanel, setMobilePanel] = useState<'register' | 'directory'>('register');
  const [searchQuery, setSearchQuery] = useState('');
  const [lastCreated, setLastCreated] = useState<CustomerRecord | null>(null);

  // Registration Form State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('123456');
  const [phone, setPhone] = useState('');
  const [tier, setTier] = useState<UserProfile['tier']>('Pro Trader');
  const [subscriptionExpiry, setSubscriptionExpiry] = useState('05 ธ.ค. 2027');
  const [lineHandle, setLineHandle] = useState('');
  const [telegramHandle, setTelegramHandle] = useState('');
  const [brokerId, setBrokerId] = useState(brokers[0]?.id ?? 'brk-exness');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountLabel, setAccountLabel] = useState('');
  const [accountMode, setAccountMode] = useState<AccountMode>('real');
  const [initialBalance, setInitialBalance] = useState('5000');
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>(
    TIER_DEFAULT_PLANS['Pro Trader']
  );
  const [notes, setNotes] = useState('');

  const filteredCustomers = useMemo(() => {
    if (!searchQuery.trim()) return customers;
    const q = searchQuery.toLowerCase();
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.tier.toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  // Strict Admin-Only Guard
  if (role !== 'admin') {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="rounded-2xl border border-rose-500/30 bg-white p-6 text-center shadow-sm dark:bg-[#111827]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            เฉพาะผู้ดูแลระบบ (Admin Only)
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-slate-400">
            หน้าลงทะเบียนลูกค้าและกำหนดสิทธิ์ Plan สงวนไว้สำหรับผู้ดูแลระบบเท่านั้น
            บัญชีลูกค้าไม่สามารถเข้าถึงส่วนนี้ได้
          </p>
          {isAdminAccount ? (
            <button
              type="button"
              onClick={exitCustomerPreview}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <ShieldCheck className="h-4 w-4" />
              กลับสู่โหมดผู้ดูแลระบบ (Admin)
            </button>
          ) : (
            <button
              type="button"
              onClick={logout}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-700"
            >
              <Lock className="h-4 w-4" />
              ออกจากระบบเพื่อเข้าสู่ระบบด้วยบัญชี Admin
            </button>
          )}
        </div>
      </div>
    );
  }

  const handleTierChange = (nextTier: UserProfile['tier']) => {
    setTier(nextTier);
    setSelectedPlanIds(TIER_DEFAULT_PLANS[nextTier]);
  };

  const toggleFormPlan = (planId: string) => {
    setSelectedPlanIds((prev) =>
      prev.includes(planId) ? prev.filter((id) => id !== planId) : [...prev, planId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !accountNumber.trim()) return;

    const created = registerCustomer({
      fullName,
      email,
      password: password.trim() || '123456',
      phone: phone.trim() || '080-000-0000',
      tier,
      subscriptionExpiry: subscriptionExpiry.trim() || '05 ธ.ค. 2027',
      lineHandle,
      telegramHandle,
      brokerId,
      accountNumber,
      accountLabel: accountLabel.trim() || `พอร์ตหลัก ${tier}`,
      accountMode,
      initialBalance: Math.max(0, Number(initialBalance) || 0),
      allowedPlanIds: selectedPlanIds,
      notes,
    });

    setLastCreated(created);
    setFullName('');
    setEmail('');
    setPassword('123456');
    setPhone('');
    setLineHandle('');
    setTelegramHandle('');
    setAccountNumber('');
    setAccountLabel('');
    setNotes('');
  };

  const activeCount = customers.filter((c) => c.status === 'active').length;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Admin Header Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-indigo-500/25 bg-white p-4 shadow-sm sm:p-5 dark:bg-gradient-to-br dark:from-[#161b33] dark:via-[#111827] dark:to-[#0f172a]">
        <div className="pointer-events-none absolute -top-16 -right-16 h-44 w-44 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/35 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-300">
                <Shield className="h-3.5 w-3.5" />
                ADMIN ONLY CONSOLE
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                ลงทะเบียนลูกค้า & กำหนดสิทธิ์เข้าถึง Master Plan
              </span>
            </div>
            <h1 className="mt-1.5 text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              ระบบลงทะเบียนลูกค้า (Admin Register)
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              สร้างบัญชีลูกค้าใหม่ ผูกโบรกเกอร์ และกำหนดสิทธิ์ Plan เฉพาะราย — หน้า Technical ของลูกค้าจะแสดงเฉพาะ Plan ที่ Admin อนุมัติเท่านั้น
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 md:shrink-0">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-center dark:border-slate-800 dark:bg-slate-900/70">
              <p className="text-[10px] text-slate-500 dark:text-slate-400">ลูกค้าทั้งหมด</p>
              <p className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                {customers.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-center dark:border-slate-800 dark:bg-slate-900/70">
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Active</p>
              <p className="font-mono-num text-base font-bold text-emerald-600 dark:text-emerald-400">
                {activeCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-center dark:border-slate-800 dark:bg-slate-900/70">
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Master Plans</p>
              <p className="font-mono-num text-base font-bold text-sky-600 dark:text-sky-400">
                {allMasterPlans.length}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Instant Preview Callout after Registration */}
      {lastCreated && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 sm:flex-row sm:items-center sm:p-4">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                ลงทะเบียน &quot;{lastCreated.fullName}&quot; ({lastCreated.id}) เรียบร้อยแล้ว
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                เปิดสิทธิ์ใช้งาน {lastCreated.allowedPlanIds.length} แผน • ข้อมูล Login:{' '}
                <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                  {lastCreated.email} / {lastCreated.password}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => previewAsCustomer(lastCreated.id)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-400"
          >
            <Eye className="h-3.5 w-3.5" />
            ดูมุมมองลูกค้านี้ทันที
          </button>
        </div>
      )}

      {/* Mobile Sub-Tab Switcher (< 1024px) */}
      <div className="flex gap-1.5 rounded-xl border border-slate-200/80 bg-white p-1 lg:hidden dark:border-slate-800 dark:bg-[#111827]">
        <button
          type="button"
          onClick={() => setMobilePanel('register')}
          className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
            mobilePanel === 'register'
              ? 'bg-indigo-500 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          + ลงทะเบียนลูกค้าใหม่
        </button>
        <button
          type="button"
          onClick={() => setMobilePanel('directory')}
          className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
            mobilePanel === 'directory'
              ? 'bg-indigo-500 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          รายชื่อลูกค้า & สิทธิ์ ({customers.length})
        </button>
      </div>

      {/* Responsive Split Workspace: 12-Col on Desktop/Tablet Landscape */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT: Admin Registration Form (6 cols) */}
        <form
          onSubmit={handleSubmit}
          className={`space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 lg:col-span-6 dark:border-slate-800 dark:bg-[#111827] ${
            mobilePanel === 'directory' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-indigo-500" />
              <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                ลงทะเบียนลูกค้าใหม่ (Register Customer)
              </h2>
            </div>
            <span className="rounded-md bg-indigo-500/[0.12] px-2 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
              Admin Form
            </span>
          </div>

          {/* Step 1: Customer Details */}
          <div className="space-y-3">
            <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              1. ข้อมูลลูกค้า & แพ็กเกจ
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  ชื่อ-นามสกุล <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="เช่น ธนพล วัฒนากูล"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  อีเมล (ใช้เข้าสู่ระบบ) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="customer@example.com"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  รหัสผ่านเริ่มต้น (Password) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="123456"
                  className="font-mono-num mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  เบอร์โทรศัพท์
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="089-xxx-xxxx"
                  className="font-mono-num mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  วันหมดอายุสิทธิ์
                </label>
                <input
                  type="text"
                  value={subscriptionExpiry}
                  onChange={(e) => setSubscriptionExpiry(e.target.value)}
                  placeholder="05 ธ.ค. 2027"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Package Tier Preset */}
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                ระดับแพ็กเกจ (กดเพื่อโหลดชุดสิทธิ์ Plan แนะนำ)
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(['Starter', 'Pro Trader', 'VIP Institutional'] as UserProfile['tier'][]).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleTierChange(t)}
                      className={`rounded-xl border px-2 py-2 text-center text-xs font-semibold transition ${
                        tier === t
                          ? 'border-indigo-500 bg-indigo-500/[0.12] text-indigo-600 dark:text-indigo-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      {t}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  LINE ID (แจ้งเตือน)
                </label>
                <input
                  type="text"
                  value={lineHandle}
                  onChange={(e) => setLineHandle(e.target.value)}
                  placeholder="@line_user"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Telegram Handle
                </label>
                <input
                  type="text"
                  value={telegramHandle}
                  onChange={(e) => setTelegramHandle(e.target.value)}
                  placeholder="@tg_user"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Step 2: Broker & Trading Account Binding */}
          <div className="space-y-3 border-t border-slate-200/80 pt-4 dark:border-slate-800">
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              <Building2 className="h-3.5 w-3.5 text-sky-500" />
              2. ผูกโบรกเกอร์ & บัญชีเทรดเริ่มต้น
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  โบรกเกอร์
                </label>
                <select
                  value={brokerId}
                  onChange={(e) => setBrokerId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  {brokers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.platform} • {b.server})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  หมายเลขบัญชีเทรด (MT4/MT5 ID) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="เช่น 66104928"
                  className="font-mono-num mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  ประเภทพอร์ต & ชื่อพอร์ต
                </label>
                <div className="mt-1 flex gap-1.5">
                  <select
                    value={accountMode}
                    onChange={(e) => setAccountMode(e.target.value as AccountMode)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="real">REAL</option>
                    <option value="demo">DEMO</option>
                  </select>
                  <input
                    type="text"
                    value={accountLabel}
                    onChange={(e) => setAccountLabel(e.target.value)}
                    placeholder="พอร์ตหลัก Gold"
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  ยอดเงินตั้งต้น (Balance USD)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  className="font-mono-num mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Step 3: Plan Entitlement Assignment */}
          <div className="space-y-3 border-t border-slate-200/80 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                3. กำหนดสิทธิ์ Plan ที่ลูกค้าใช้งานได้ ({selectedPlanIds.length}/
                {allMasterPlans.length})
              </p>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setActiveTab('cockpit')}
                  className="font-semibold text-indigo-500 hover:underline dark:text-indigo-400"
                >
                  + สร้าง Plan ใน Cockpit
                </button>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedPlanIds(allMasterPlans.map((p) => p.id))}
                  className="font-semibold text-sky-600 hover:underline dark:text-sky-400"
                >
                  เลือกทั้งหมด
                </button>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedPlanIds([])}
                  className="font-medium text-slate-500 hover:underline dark:text-slate-400"
                >
                  ล้างทั้งหมด
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {allMasterPlans.map((plan) => {
                const checked = selectedPlanIds.includes(plan.id);
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => toggleFormPlan(plan.id)}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition ${
                      checked
                        ? 'border-sky-500 bg-sky-500/[0.08] ring-1 ring-sky-500/30'
                        : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {plan.name}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                        {plan.symbols.join('/')} • {plan.timeframe} • {plan.monthlyReturnRange}
                      </p>
                      <div className="mt-1.5">
                        <RiskBadge level={plan.riskLevel} />
                      </div>
                    </div>
                    <div
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        checked
                          ? 'border-sky-500 bg-sky-500 text-white'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedPlanIds.length === 0 && (
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300">
                หมายเหตุ: หากไม่เลือก Plan ลูกค้าจะยังไม่เห็นแผนใด ๆ ในหน้า Technical จนกว่า Admin จะมาเปิดสิทธิ์ให้ภายหลัง
              </p>
            )}

            <div>
              <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                บันทึกภายใน (Admin Notes — ไม่บังคับ)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="เช่น แพ็กเกจรายปี โปรโมชันเปิดพอร์ตใหม่"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-500 active:scale-[0.99]"
          >
            <UserPlus className="h-4 w-4" />
            ยืนยันลงทะเบียนลูกค้า & กำหนดสิทธิ์ ({selectedPlanIds.length} Plan)
          </button>
        </form>

        {/* RIGHT: Customer Directory & Live Plan Permission Matrix (6 cols) */}
        <section
          className={`space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 lg:col-span-6 dark:border-slate-800 dark:bg-[#111827] ${
            mobilePanel === 'register' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-sky-500" />
              <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                รายชื่อลูกค้า & จัดการสิทธิ์ Plan
              </h2>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              แตะที่ชื่อ Plan เพื่อเปิด/ปิดสิทธิ์ทันที
            </span>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อลูกค้า, รหัส EABYM, อีเมล หรือแพ็กเกจ..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>

          {/* Customer Cards */}
          <div className="space-y-3 max-h-[680px] overflow-y-auto pr-0.5">
            {filteredCustomers.map((cust) => {
              const custAccounts = allAccounts.filter((a) => a.customerId === cust.id);
              const primaryAcc = custAccounts[0];
              const primaryBroker = brokers.find((b) => b.id === primaryAcc?.brokerId);
              const isCurrentPreview = cust.id === activeCustomer.id;

              return (
                <div
                  key={cust.id}
                  className={`rounded-2xl border p-3.5 transition ${
                    isCurrentPreview
                      ? 'border-sky-500/45 bg-sky-500/[0.04]'
                      : 'border-slate-200/80 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/45'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {cust.fullName}
                        </span>
                        <span className="font-mono-num rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {cust.id}
                        </span>
                        <span className="rounded bg-indigo-500/[0.12] px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                          {cust.tier}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {cust.email} • หมดอายุ {cust.subscriptionExpiry}
                      </p>
                      {primaryAcc && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <AccountModeBadge mode={primaryAcc.mode} />
                          <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-200">
                            #{primaryAcc.accountNumber}
                          </span>
                          <span className="text-slate-400">•</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {primaryBroker?.name} ({formatMoney(primaryAcc.balance)})
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleCustomerStatus(cust.id)}
                        className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                          cust.status === 'active'
                            ? 'border-emerald-500/30 bg-emerald-500/[0.12] text-emerald-600 dark:text-emerald-300'
                            : 'border-rose-500/30 bg-rose-500/[0.12] text-rose-600 dark:text-rose-300'
                        }`}
                      >
                        {cust.status === 'active' ? 'Active' : 'Suspended'}
                      </button>

                      <button
                        type="button"
                        onClick={() => previewAsCustomer(cust.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-sky-400"
                      >
                        <Eye className="h-3 w-3" />
                        ดูมุมมองลูกค้า
                      </button>
                    </div>
                  </div>

                  {/* Interactive Plan Permission Chips */}
                  <div className="mt-3 border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                        <UserCheck className="h-3.5 w-3.5 text-sky-500" />
                        สิทธิ์ Plan ({cust.allowedPlanIds.length}/{allMasterPlans.length})
                      </span>
                      {cust.allowedPlanIds.length === 0 && (
                        <span className="text-[10px] font-semibold text-rose-500">
                          ยังไม่มีสิทธิ์ Plan
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {allMasterPlans.map((plan) => {
                        const granted = cust.allowedPlanIds.includes(plan.id);
                        return (
                          <button
                            key={plan.id}
                            type="button"
                            onClick={() => toggleCustomerPlanAccess(cust.id, plan.id)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                              granted
                                ? 'border-emerald-500/35 bg-emerald-500/[0.12] text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
                                : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300 hover:text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-500 dark:hover:text-slate-300'
                            }`}
                          >
                            {granted ? (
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
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
