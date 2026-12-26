import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  ChevronDown,
  Cpu,
  Eye,
  Gauge,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  UserCheck,
  UserCircle2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import type * as Sample from '../../sample';
import type { SessionUser } from '../../types/api';
import type { NavTab } from '../../types/trading';
import { ChangePasswordModal } from '../auth/ChangePassword';
import { AccountModeBadge, formatMoney } from '../common/StatusBadge';

interface NavItem {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ElementType;
}

const DASHBOARD: NavItem = {
  id: 'dashboard',
  label: 'ภาพรวมพอร์ต',
  shortLabel: 'ภาพรวม',
  icon: LayoutDashboard,
};
const TECHNICAL: NavItem = {
  id: 'technical',
  label: 'Technical & Plan',
  shortLabel: 'Technical',
  icon: SlidersHorizontal,
};
const NOTIFICATIONS: NavItem = {
  id: 'notifications',
  label: 'การแจ้งเตือน',
  shortLabel: 'แจ้งเตือน',
  icon: Bell,
};
const TRADE: NavItem = {
  id: 'trade',
  label: 'เทรดตาม Plan',
  shortLabel: 'เทรด',
  icon: Activity,
};
const PROFILE: NavItem = {
  id: 'profile',
  label: 'โปรไฟล์ & บัญชี',
  shortLabel: 'โปรไฟล์',
  icon: UserCircle2,
};
const COCKPIT: NavItem = {
  id: 'cockpit',
  label: 'Setup Plan Cockpit',
  shortLabel: 'Cockpit',
  icon: Gauge,
};
const REGISTER: NavItem = {
  id: 'admin',
  label: 'Admin Register',
  shortLabel: 'Register',
  icon: UserPlus,
};

const SignUpCount: React.FC<{ count: number; className: string }> = ({ count, className }) =>
  count > 0 && (
    <span
      title={`คำขอสมัครรออนุมัติ ${count}`}
      className={`rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white ${className}`}
    >
      {count}
    </span>
  );

export const AppShell: React.FC<{
  user: SessionUser;
  /** The screens that still run on sample data. Nothing in Production. */
  sample: typeof Sample | null;
  children: React.ReactNode;
}> = ({ user, sample, children }) => {
  const {
    session,
    logout,
    role,
    isAdminPreviewingCustomer,
    exitCustomerPreview,
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    customer,
    setActiveCustomerId,
    activeAccount,
    setActiveAccountId,
    isBusy,
  } = useTrading();

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  // Every screen starts at its top, not where the last one was scrolled to
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  const customers = session?.admin?.customers ?? [];
  const signUpCount = session?.admin?.signUps.length ?? 0;
  const activeBroker = customer?.brokers.find((b) => b.id === activeAccount?.brokerId);

  const isAdmin = role === 'admin';
  const sidebarNavItems = [
    ...(sample ? [DASHBOARD, TECHNICAL, NOTIFICATIONS] : []),
    ...(isAdmin ? [PROFILE, COCKPIT, REGISTER] : [TRADE, PROFILE]),
  ];
  // Five at most: an Admin reaches the notifications with the bell
  const mobileNavItems = isAdmin
    ? [...(sample ? [DASHBOARD, TECHNICAL] : []), COCKPIT, REGISTER, PROFILE]
    : sidebarNavItems;

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {isBusy && (
        <div
          role="status"
          aria-label="กำลังบันทึก"
          className="fixed inset-x-0 top-0 z-50 h-1 animate-pulse bg-sky-500"
        />
      )}

      {/* Tablet & Desktop Left Navigation Rail / Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden border-r border-slate-200/80 bg-white/90 backdrop-blur-xl md:flex md:w-20 md:flex-col xl:w-64 dark:border-slate-800/80 dark:bg-[#0d1320]/95">
        {/* Brand */}
        <div className="flex h-16 items-center justify-center border-b border-slate-200/80 px-3 xl:justify-start xl:px-5 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-cyan-500 to-emerald-500 text-white shadow-lg shadow-sky-500/20">
              <Cpu className="h-5 w-5" />
            </div>
            <div className="hidden min-w-0 xl:block">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  EABYM
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    isAdmin
                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                      : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                  }`}
                >
                  {isAdmin ? 'ADMIN' : 'CLIENT'}
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {user.email}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 px-2.5 py-4 xl:px-3.5">
          {sidebarNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isAdminItem = item.id === 'admin' || item.id === 'cockpit';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={item.label}
                className={`group relative flex w-full items-center justify-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-all xl:justify-start ${
                  isActive
                    ? isAdminItem
                      ? 'bg-indigo-500/15 text-indigo-600 shadow-sm dark:text-indigo-300'
                      : 'bg-sky-500/[0.12] text-sky-600 shadow-sm dark:bg-sky-500/15 dark:text-sky-300'
                    : isAdminItem
                    ? 'text-indigo-600/80 hover:bg-indigo-500/10 hover:text-indigo-600 dark:text-indigo-300/80 dark:hover:text-indigo-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="hidden xl:inline">{item.label}</span>
                {sample && item.id === 'notifications' && (
                  <sample.UnreadCount className="absolute top-2 right-2 text-[10px] xl:static xl:ml-auto" />
                )}
                {item.id === 'admin' && signUpCount > 0 ? (
                  <SignUpCount
                    count={signUpCount}
                    className="absolute top-2 right-2 xl:static xl:ml-auto"
                  />
                ) : (
                  isAdminItem && (
                    <span className="hidden rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-bold text-indigo-500 xl:ml-auto xl:inline">
                      ONLY
                    </span>
                  )
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Sidebar Live Bot Control + Logout */}
        <div className="space-y-2 border-t border-slate-200/80 p-2.5 xl:p-4 dark:border-slate-800/80">
          {sample && <sample.EnginePanel />}

          {/* Logout Button in Sidebar */}
          <button
            type="button"
            onClick={logout}
            title="ออกจากระบบ"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-600 xl:justify-start dark:border-slate-800 dark:text-slate-400 dark:hover:text-rose-300"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className="hidden xl:inline">ออกจากระบบ (Logout)</span>
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-h-dvh flex-col md:pl-20 xl:pl-64">
        {/* Admin Customer-Preview Banner (only shown if Admin clicked Preview Customer) */}
        {isAdminPreviewingCustomer && (
          <div className="border-b border-indigo-500/30 bg-indigo-600 px-3 py-2 text-white sm:px-5">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 shrink-0" />
                <span>
                  โหมด Admin Preview (ดูอย่างเดียว): กำลังดูมุมมองของ{' '}
                  <strong>{customer?.profile.fullName ?? '...'}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={exitCustomerPreview}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/25"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                กลับสู่หน้า Admin
              </button>
            </div>
          </div>
        )}

        {/* Sticky Top Header (Mobile + Tablet + Desktop) */}
        <header className="pt-safe sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#090d16]/85">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-5 lg:px-6">
            {/* Left: Mobile Brand + Account Selector */}
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-emerald-500 text-white shadow-sm md:hidden">
                <Cpu className="h-4 w-4" />
              </div>

              {/* Account Selector Dropdown (Admin can inspect customers; Customer sees ONLY own accounts) */}
              <div className="relative min-w-0">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((o) => !o)}
                  disabled={!customer && customers.length === 0}
                  className="flex max-w-[180px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-left transition hover:border-sky-500/40 sm:max-w-none sm:gap-2 sm:px-3 dark:border-slate-800 dark:bg-slate-900/80"
                >
                  <div className="min-w-0">
                    {customer ? (
                      <>
                        <div className="flex items-center gap-1.5">
                          {activeAccount && <AccountModeBadge mode={activeAccount.mode} />}
                          <span className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-white">
                            {customer.profile.displayName}
                          </span>
                        </div>
                        <p className="font-mono-num hidden truncate text-[11px] text-slate-500 sm:block dark:text-slate-400">
                          {activeAccount
                            ? `#${activeAccount.accountNumber} • ${activeBroker?.name}`
                            : 'ยังไม่มีบัญชีเทรด'}{' '}
                          • {customer.plans.length} Plan
                        </p>
                      </>
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {customers.length === 0 ? 'ยังไม่มีลูกค้า' : 'กำลังโหลด...'}
                      </span>
                    )}
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>

                {accountMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setAccountMenuOpen(false)}
                    />
                    <div className="absolute left-0 z-20 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-[#121a2b]">
                      {customer && (
                        <>
                          <p className="px-2 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                            บัญชีเทรดของ {customer.profile.fullName}
                          </p>
                          {customer.accounts.length === 0 && (
                            <p className="px-2.5 py-2 text-xs text-slate-500 dark:text-slate-400">
                              ยังไม่มีบัญชีเทรด
                            </p>
                          )}
                          <div className="space-y-1">
                            {customer.accounts.map((acc) => {
                              const selected = acc.id === activeAccount?.id;
                              return (
                                <button
                                  key={acc.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveAccountId(acc.id);
                                    setAccountMenuOpen(false);
                                  }}
                                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition ${
                                    selected
                                      ? 'bg-sky-500/[0.12] text-sky-600 dark:text-sky-300'
                                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <AccountModeBadge mode={acc.mode} />
                                      <span className="font-mono-num text-xs font-semibold">
                                        #{acc.accountNumber}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                      {acc.label}
                                    </p>
                                  </div>
                                  <span className="font-mono-num text-xs font-semibold">
                                    {formatMoney(acc.balance, false, acc.currency)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}

                      {/* Only Admin can inspect other customers */}
                      {isAdmin && (
                        <div className="mt-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                          <p className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                            <Users className="h-3 w-3" />
                            Admin: ดูพอร์ตลูกค้า ({customers.length})
                          </p>
                          <div className="max-h-44 space-y-1 overflow-y-auto">
                            {customers.map((cust) => {
                              const selected = cust.id === customer?.profile.id;
                              return (
                                <button
                                  key={cust.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveCustomerId(cust.id);
                                    setAccountMenuOpen(false);
                                  }}
                                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                                    selected
                                      ? 'bg-indigo-500/[0.12] font-semibold text-indigo-600 dark:text-indigo-300'
                                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <span className="truncate">{cust.fullName}</span>
                                  <span className="font-mono-num shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                    {cust.planIds.length} Plan
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {sample && <sample.VpsPill />}
            </div>

            {/* Right: Role Badge + Bot Status + Notifications + Password + Theme + Logout */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <span
                title={isAdmin ? 'Admin' : 'ลูกค้า'}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold ${
                  isAdmin
                    ? 'border-indigo-500/35 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                    : 'border-sky-500/35 bg-sky-500/[0.12] text-sky-600 dark:text-sky-300'
                }`}
              >
                {isAdmin ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : (
                  <UserCheck className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">{isAdmin ? 'Admin' : 'ลูกค้า'}</span>
              </span>

              {sample && <sample.HeaderStatus />}

              <button
                type="button"
                onClick={() => setPasswordOpen(true)}
                aria-label="เปลี่ยนรหัสผ่าน"
                title="เปลี่ยนรหัสผ่าน"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:text-white"
              >
                <KeyRound className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="สลับโหมดสี"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:text-white"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={logout}
                aria-label="ออกจากระบบ"
                title="ออกจากระบบ"
                className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-600 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-600 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:text-rose-300"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">ออก</span>
              </button>
            </div>
          </div>
        </header>

        {/* Active Page Canvas */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-3 pt-4 pb-24 sm:px-5 sm:pt-5 md:pb-8 lg:px-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (< 768px) */}
      {mobileNavItems.length > 1 && (
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-xl md:hidden dark:border-slate-800/90 dark:bg-[#0d1320]/95">
          <div className="mx-auto flex max-w-md px-1 pt-1.5">
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const isAdminItem = item.id === 'admin' || item.id === 'cockpit';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition ${
                    isActive
                      ? isAdminItem
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-sky-600 dark:text-sky-400'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <div
                    className={`relative flex h-7 w-11 items-center justify-center rounded-full transition ${
                      isActive
                        ? isAdminItem
                          ? 'bg-indigo-500/15'
                          : 'bg-sky-500/[0.14]'
                        : ''
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                    {sample && item.id === 'notifications' && (
                      <sample.UnreadCount className="absolute -top-0.5 right-1.5 text-[9px]" />
                    )}
                    {item.id === 'admin' && (
                      <SignUpCount count={signUpCount} className="absolute -top-0.5 right-1.5" />
                    )}
                  </div>
                  <span className="text-[10px] font-medium">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {passwordOpen && <ChangePasswordModal user={user} onClose={() => setPasswordOpen(false)} />}
    </div>
  );
};
