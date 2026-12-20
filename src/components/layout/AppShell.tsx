import React, { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  ChevronDown,
  Cpu,
  Eye,
  Gauge,
  LayoutDashboard,
  LogOut,
  Moon,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Sun,
  UserCheck,
  UserCircle2,
  UserPlus,
  Users,
  Wifi,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import type { NavTab } from '../../types/trading';
import { AccountModeBadge, BotStatusBadge, formatUptime } from '../common/StatusBadge';

const BASE_NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'ภาพรวมพอร์ต', shortLabel: 'ภาพรวม', icon: LayoutDashboard },
  { id: 'technical', label: 'Technical & Plan', shortLabel: 'Technical', icon: SlidersHorizontal },
  { id: 'notifications', label: 'การแจ้งเตือน', shortLabel: 'แจ้งเตือน', icon: Bell },
  { id: 'profile', label: 'โปรไฟล์ & บัญชี', shortLabel: 'โปรไฟล์', icon: UserCircle2 },
];

const ADMIN_NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: React.ElementType }[] = [
  { id: 'cockpit', label: 'Setup Plan Cockpit', shortLabel: 'Cockpit', icon: Gauge },
  { id: 'admin', label: 'Admin Register', shortLabel: 'Register', icon: UserPlus },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    authSession,
    isAdminAccount,
    isAdminPreviewingCustomer,
    logout,
    exitCustomerPreview,
    activeTab,
    setActiveTab,
    role,
    theme,
    toggleTheme,
    customers,
    activeCustomer,
    setActiveCustomerId,
    accounts,
    activeAccount,
    setActiveAccountId,
    activeBroker,
    brokerCredentials,
    isBrokerConfigured,
    botStatus,
    uptimeSeconds,
    selectedPlan,
    plans,
    unreadCount,
    setStopModalOpen,
    setStartModalOpen,
  } = useTrading();

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const sidebarNavItems =
    role === 'admin' ? [...BASE_NAV_ITEMS, ...ADMIN_NAV_ITEMS] : BASE_NAV_ITEMS;
  const mobileNavItems =
    role === 'admin'
      ? [
          BASE_NAV_ITEMS[0],
          BASE_NAV_ITEMS[1],
          ADMIN_NAV_ITEMS[0],
          ADMIN_NAV_ITEMS[1],
          BASE_NAV_ITEMS[3],
        ]
      : BASE_NAV_ITEMS;

  const handleBotToggleClick = () => {
    if (botStatus === 'running') {
      setStopModalOpen(true);
    } else if (selectedPlan) {
      setStartModalOpen(true);
    } else {
      setActiveTab('technical');
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Tablet & Desktop Left Navigation Rail / Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden border-r border-slate-200/80 bg-white/90 backdrop-blur-xl md:flex md:w-20 md:flex-col xl:w-64 dark:border-slate-800/80 dark:bg-[#0d1320]/95">
        {/* Brand */}
        <div className="flex h-16 items-center justify-center border-b border-slate-200/80 px-3 xl:justify-start xl:px-5 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-cyan-500 to-emerald-500 text-white shadow-lg shadow-sky-500/20">
              <Cpu className="h-5 w-5" />
            </div>
            <div className="hidden xl:block">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  EABYM
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    role === 'admin'
                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                      : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                  }`}
                >
                  {role === 'admin' ? 'ADMIN' : 'CLIENT'}
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {authSession?.email ?? 'Smart EA Master Trade'}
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
                {item.id === 'notifications' && unreadCount > 0 && (
                  <span className="absolute top-2 right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white xl:static xl:ml-auto">
                    {unreadCount}
                  </span>
                )}
                {isAdminItem && (
                  <span className="hidden rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-bold text-indigo-500 xl:ml-auto xl:inline">
                    ONLY
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Sidebar Live Bot Control + Logout */}
        <div className="space-y-2 border-t border-slate-200/80 p-2.5 xl:p-4 dark:border-slate-800/80">
          <div className="hidden rounded-xl border border-slate-200 bg-slate-50 p-3 xl:block dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                EA Engine
              </span>
              <BotStatusBadge status={botStatus} compact />
            </div>
            <p className="mt-1.5 truncate text-xs font-semibold text-slate-900 dark:text-white">
              {selectedPlan ? selectedPlan.name : 'ยังไม่มีสิทธิ์ Plan'}
            </p>
            <p className="font-mono-num mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {selectedPlan ? `Uptime ${formatUptime(uptimeSeconds)}` : 'รอ Admin กำหนดสิทธิ์'}
            </p>
            <button
              type="button"
              onClick={handleBotToggleClick}
              disabled={!selectedPlan && botStatus !== 'running'}
              className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
                botStatus === 'running'
                  ? 'bg-rose-500/[0.12] text-rose-600 hover:bg-rose-500/20 dark:text-rose-300'
                  : 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-400'
              }`}
            >
              {botStatus === 'running' ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop / Pause EA
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Start EA
                </>
              )}
            </button>
          </div>

          {/* Compact Tablet Rail Start/Stop Button */}
          <button
            type="button"
            onClick={handleBotToggleClick}
            disabled={!selectedPlan && botStatus !== 'running'}
            title={botStatus === 'running' ? 'หยุดบอท EA' : 'เริ่มบอท EA'}
            className={`flex h-11 w-full items-center justify-center rounded-xl transition disabled:opacity-40 xl:hidden ${
              botStatus === 'running'
                ? 'bg-rose-500/15 text-rose-500 hover:bg-rose-500/25'
                : 'bg-emerald-500 text-white hover:bg-emerald-400'
            }`}
          >
            {botStatus === 'running' ? (
              <Square className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
          </button>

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
        {isAdminAccount && isAdminPreviewingCustomer && (
          <div className="border-b border-indigo-500/30 bg-indigo-600 px-3 py-2 text-white sm:px-5">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 shrink-0" />
                <span>
                  โหมด Admin Preview: กำลังดูมุมมองของ{' '}
                  <strong>{activeCustomer.fullName}</strong> (สิทธิ์ {plans.length} Plan)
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
                  className="flex max-w-[180px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-left transition hover:border-sky-500/40 sm:max-w-none sm:gap-2 sm:px-3 dark:border-slate-800 dark:bg-slate-900/80"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <AccountModeBadge mode={activeAccount.mode} />
                      <span className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-white">
                        {activeCustomer.displayName}
                      </span>
                    </div>
                    <p className="font-mono-num hidden truncate text-[11px] text-slate-500 sm:block dark:text-slate-400">
                      #{activeAccount.accountNumber} •{' '}
                      {isBrokerConfigured ? brokerCredentials.brokerName : 'ยังไม่กรอกโบรกเกอร์'} •{' '}
                      {plans.length} Plan
                    </p>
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
                      <p className="px-2 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                        บัญชีเทรดของ {activeCustomer.fullName}
                      </p>
                      <div className="space-y-1">
                        {accounts.map((acc) => {
                          const selected = acc.id === activeAccount.id;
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
                                ${acc.balance.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Only Admin can inspect other customers */}
                      {isAdminAccount && role === 'admin' && (
                        <div className="mt-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                          <p className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                            <Users className="h-3 w-3" />
                            Admin: ดูพอร์ตลูกค้า ({customers.length})
                          </p>
                          <div className="max-h-44 space-y-1 overflow-y-auto">
                            {customers.map((cust) => {
                              const selected = cust.id === activeCustomer.id;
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
                                    {cust.allowedPlanIds.length} Plan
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

              {/* VPS Latency Pill (Desktop) */}
              <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 lg:inline-flex dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
                <Wifi className="h-3.5 w-3.5 text-emerald-500" />
                <span>{activeBroker.vpsRegion}</span>
                <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                  {activeBroker.latencyMs}ms
                </span>
              </div>
            </div>

            {/* Right: Auto-Detected Role Badge + Bot Status + Notifications + Theme + Logout */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold ${
                  role === 'admin'
                    ? 'border-indigo-500/35 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                    : 'border-sky-500/35 bg-sky-500/[0.12] text-sky-600 dark:text-sky-300'
                }`}
              >
                {role === 'admin' ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Admin</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>ลูกค้า</span>
                  </>
                )}
              </span>

              <div className="hidden md:block">
                <BotStatusBadge status={botStatus} compact />
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('notifications')}
                aria-label="การแจ้งเตือน"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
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
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-xl md:hidden dark:border-slate-800/90 dark:bg-[#0d1320]/95">
        <div
          className={`mx-auto grid max-w-md px-1 pt-1.5 ${
            role === 'admin' ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isAdminItem = item.id === 'admin' || item.id === 'cockpit';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition ${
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
                  {item.id === 'notifications' && unreadCount > 0 && (
                    <span className="absolute -top-0.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {botStatus === 'running' && (
        <div className="pointer-events-none fixed right-3 bottom-20 z-20 hidden">
          <Activity className="h-4 w-4 text-emerald-400" />
        </div>
      )}
    </div>
  );
};
