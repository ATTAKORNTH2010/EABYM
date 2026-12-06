import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Building2,
  CheckCircle2,
  CreditCard,
  Edit3,
  Globe,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  User,
  Wifi,
  X,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import { AccountModeBadge, formatMoney } from '../common/StatusBadge';

type ProfileSection = 'all' | 'user' | 'broker' | 'account' | 'trading';

export const ProfileView: React.FC = () => {
  const {
    user,
    updateUser,
    brokers,
    activeBroker,
    brokerCredentials,
    isBrokerConfigured,
    testingBrokerId,
    testBrokerConnection,
    switchAccountBroker,
    addBrokerConnection,
    setActiveTab,
    accounts,
    activeAccount,
    setActiveAccountId,
    plans,
    activeHistory,
    equity,
    floatingPnl,
    freeMargin,
    marginLevel,
  } = useTrading();

  const [sectionFilter, setSectionFilter] = useState<ProfileSection>('all');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'win' | 'loss'>('all');
  const [historySearch, setHistorySearch] = useState('');

  // Edit Profile Modal state
  const [editUserOpen, setEditUserOpen] = useState(false);
  const [formName, setFormName] = useState(user.fullName);
  const [formEmail, setFormEmail] = useState(user.email);
  const [formPhone, setFormPhone] = useState(user.phone);

  // Add Broker Modal state
  const [addBrokerOpen, setAddBrokerOpen] = useState(false);
  const [newBrokerName, setNewBrokerName] = useState('');
  const [newBrokerPlatform, setNewBrokerPlatform] = useState<'MT5' | 'MT4' | 'cTrader'>('MT5');
  const [newBrokerServer, setNewBrokerServer] = useState('');
  const [newBrokerLeverage, setNewBrokerLeverage] = useState('1:500');

  // Trading Statistics
  const tradeStats = useMemo(() => {
    const total = activeHistory.length;
    const wins = activeHistory.filter((t) => t.profit > 0);
    const losses = activeHistory.filter((t) => t.profit <= 0);
    const grossWin = wins.reduce((s, t) => s + t.profit, 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + t.profit, 0));
    const netProfit = activeHistory.reduce((s, t) => s + t.profit, 0);
    const winRate = total > 0 ? (wins.length / total) * 100 : 0;
    const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 3.5 : 0;
    return { total, wins: wins.length, losses: losses.length, netProfit, winRate, profitFactor };
  }, [activeHistory]);

  const filteredHistory = useMemo(() => {
    return activeHistory.filter((item) => {
      if (historyFilter === 'win' && item.profit <= 0) return false;
      if (historyFilter === 'loss' && item.profit > 0) return false;
      if (historySearch.trim()) {
        const q = historySearch.toLowerCase();
        return (
          item.symbol.toLowerCase().includes(q) ||
          item.planName.toLowerCase().includes(q) ||
          item.ticket.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeHistory, historyFilter, historySearch]);

  const showSection = (sec: Exclude<ProfileSection, 'all'>) =>
    sectionFilter === 'all' || sectionFilter === sec;

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    updateUser({
      fullName: formName.trim() || user.fullName,
      email: formEmail.trim() || user.email,
      phone: formPhone.trim() || user.phone,
    });
    setEditUserOpen(false);
  };

  const handleAddBroker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBrokerName.trim() || !newBrokerServer.trim()) return;
    addBrokerConnection({
      name: newBrokerName.trim(),
      shortCode: newBrokerName.trim().slice(0, 2).toUpperCase(),
      platform: newBrokerPlatform,
      server: newBrokerServer.trim(),
      accountType: 'Raw Spread',
      leverage: newBrokerLeverage,
      vpsRegion: 'Singapore (SG-1)',
      commissionPerLot: 3.5,
      avgSpreadPips: 0.4,
    });
    setNewBrokerName('');
    setNewBrokerServer('');
    setAddBrokerOpen(false);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header + Section Filter Pills */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
            โปรไฟล์ บัญชี และข้อมูลการเทรด
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            จัดการข้อมูลผู้ใช้ โบรกเกอร์ บัญชีเทรด และตรวจสอบสถิติผลการเทรดย้อนหลัง
          </p>
        </div>

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {[
            { id: 'all' as const, label: 'ทั้งหมด' },
            { id: 'user' as const, label: 'ข้อมูลผู้ใช้' },
            { id: 'broker' as const, label: 'โบรกเกอร์' },
            { id: 'account' as const, label: 'ข้อมูลบัญชี' },
            { id: 'trading' as const, label: 'การเทรด' },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setSectionFilter(pill.id)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                sectionFilter === pill.id
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top Grid: User Info + Broker Info */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        {/* 1. ข้อมูลผู้ใช้ (User Profile) */}
        {showSection('user') && (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 lg:col-span-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-sky-500" />
                <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                  ข้อมูลผู้ใช้ (User Profile)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormName(user.fullName);
                  setFormEmail(user.email);
                  setFormPhone(user.phone);
                  setEditUserOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Edit3 className="h-3 w-3" />
                แก้ไข
              </button>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-lg font-bold text-white shadow-md">
                {user.displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                    {user.fullName}
                  </h3>
                  {user.kycVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/[0.12] px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                      <BadgeCheck className="h-3 w-3" />
                      KYC Verified
                    </span>
                  )}
                </div>
                <p className="font-mono-num mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  ID: {user.id} • แพ็กเกจ{' '}
                  <span className="font-semibold text-sky-600 dark:text-sky-400">{user.tier}</span>
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/50">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <Mail className="h-3.5 w-3.5" />
                  อีเมล
                </span>
                <span className="font-medium text-slate-800 dark:text-slate-200">{user.email}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <Phone className="h-3.5 w-3.5" />
                  เบอร์โทรศัพท์
                </span>
                <span className="font-mono-num font-medium text-slate-800 dark:text-slate-200">
                  {user.phone}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <Globe className="h-3.5 w-3.5" />
                  โซนเวลา
                </span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {user.timezone}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  อายุสมาชิก
                </span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  หมดอายุ {user.subscriptionExpiry}
                </span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                LINE: {user.lineHandle}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/25 bg-sky-500/10 px-2.5 py-1 font-medium text-sky-700 dark:text-sky-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Telegram: {user.telegramHandle}
              </span>
            </div>

            <div className="mt-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                สิทธิ์ Master Plan จาก Admin ({plans.length} แผน)
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {plans.length > 0 ? (
                  plans.map((p) => (
                    <span
                      key={p.id}
                      className="rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300"
                    >
                      {p.name}
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-amber-500">
                    ยังไม่มีสิทธิ์ Plan — กรุณาติดต่อ Admin
                  </span>
                )}
              </div>
            </div>
          </section>
        )}

        {/* 2. ข้อมูลโบรกเกอร์ที่ใช้ (Broker Connection) */}
        {showSection('broker') && (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-sky-500" />
                <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                  ข้อมูลโบรกเกอร์ที่ใช้ (Broker & VPS)
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => testBrokerConnection(activeBroker.id)}
                  disabled={testingBrokerId === activeBroker.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-sky-500 ${
                      testingBrokerId === activeBroker.id ? 'animate-spin' : ''
                    }`}
                  />
                  ทดสอบ Ping
                </button>
                <button
                  type="button"
                  onClick={() => setAddBrokerOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  เพิ่มโบรกเกอร์
                </button>
              </div>
            </div>

            {/* Active Broker Spotlight */}
            <div
              className={`rounded-xl border p-3.5 ${
                isBrokerConfigured
                  ? 'border-emerald-500/25 bg-emerald-500/[0.05] dark:bg-emerald-500/[0.06]'
                  : 'border-amber-500/35 bg-amber-500/[0.06]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-white dark:bg-white dark:text-slate-900">
                    {isBrokerConfigured ? activeBroker.shortCode : '--'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {isBrokerConfigured ? brokerCredentials.brokerName : 'ยังไม่ระบุโบรกเกอร์'}
                      </span>
                      {isBrokerConfigured && (
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-600 dark:text-sky-300">
                          {activeBroker.platform}
                        </span>
                      )}
                    </div>
                    <p className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                      Server: {isBrokerConfigured ? brokerCredentials.server : 'ยังไม่ได้กรอก'}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  {isBrokerConfigured ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <Wifi className="h-3.5 w-3.5" />
                      Connected ({activeBroker.latencyMs} ms)
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveTab('dashboard')}
                      className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-600 hover:bg-amber-500/25 dark:text-amber-300"
                    >
                      กรอก Server/Password →
                    </button>
                  )}
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {isBrokerConfigured
                      ? `Server: ${brokerCredentials.server} • VPS: ${activeBroker.vpsRegion}`
                      : 'ลูกค้าต้องกรอก โบรกเกอร์/Server/Password ก่อน Start EA'}
                  </p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-emerald-500/15 pt-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">ประเภทบัญชี</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    {activeBroker.accountType}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Leverage</span>
                  <p className="font-mono-num font-semibold text-slate-800 dark:text-slate-100">
                    {activeBroker.leverage}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Avg. Spread</span>
                  <p className="font-mono-num font-semibold text-slate-800 dark:text-slate-100">
                    {activeBroker.avgSpreadPips} pips
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Commission</span>
                  <p className="font-mono-num font-semibold text-slate-800 dark:text-slate-100">
                    ${activeBroker.commissionPerLot}/Lot
                  </p>
                </div>
              </div>
            </div>

            {/* Available Brokers Quick Switch List */}
            <div className="mt-3">
              <p className="mb-2 text-[11px] font-semibold text-slate-500 uppercase dark:text-slate-400">
                โบรกเกอร์ที่รองรับ / สลับการเชื่อมต่อ
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {brokers.map((b) => {
                  const isActive = b.id === activeBroker.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => !isActive && switchAccountBroker(b.id)}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                        isActive
                          ? 'border-sky-500/40 bg-sky-500/10'
                          : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Server className="h-3.5 w-3.5 text-slate-400" />
                          <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {b.name}
                          </span>
                          <span className="text-[10px] text-slate-400">{b.platform}</span>
                        </div>
                        <p className="font-mono-num truncate text-[10px] text-slate-500 dark:text-slate-400">
                          {b.server}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isActive
                            ? 'bg-sky-500 text-white'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {isActive ? 'ใช้งานอยู่' : 'เลือกใช้'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* 3. ข้อมูลบัญชี (Trading Accounts & Margin Details) */}
      {showSection('account') && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-sky-500" />
              <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                ข้อมูลบัญชีเทรด (Trading Accounts)
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              อัปเดตล่าสุด: {activeAccount.lastSynced}
            </span>
          </div>

          {/* Account Selector Cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {accounts.map((acc) => {
              const selected = acc.id === activeAccount.id;
              const accBroker = brokers.find((b) => b.id === acc.brokerId);
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setActiveAccountId(acc.id)}
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                    selected
                      ? 'border-sky-500 bg-sky-500/[0.06] ring-1 ring-sky-500/35'
                      : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <AccountModeBadge mode={acc.mode} />
                      <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                        #{acc.accountNumber}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                      {acc.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {accBroker?.name} ({accBroker?.platform}) • {acc.currency}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-400">Balance</p>
                    <p className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                      {formatMoney(acc.balance)}
                    </p>
                    {selected && (
                      <span className="mt-1 inline-block text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                        กำลังเชื่อมต่อ EA
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detailed Financial Breakdown */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Balance', value: formatMoney(activeAccount.balance) },
              { label: 'Equity', value: formatMoney(equity) },
              {
                label: 'Floating P/L',
                value: formatMoney(floatingPnl, true),
                color:
                  floatingPnl >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400',
              },
              { label: 'Margin Used', value: formatMoney(activeAccount.marginUsed) },
              { label: 'Free Margin', value: formatMoney(freeMargin) },
              {
                label: 'Margin Level',
                value: marginLevel > 0 ? `${Math.round(marginLevel).toLocaleString()}%` : '∞',
                color: 'text-sky-600 dark:text-sky-400',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50"
              >
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.label}</p>
                <p
                  className={`font-mono-num mt-1 text-sm font-bold sm:text-base ${
                    item.color ?? 'text-slate-900 dark:text-white'
                  }`}
                >
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. ข้อมูลการเทรด (Trading Performance & Trade History) */}
      {showSection('trading') && (
        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-sky-500" />
              <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                ข้อมูลการเทรด & ประวัติออเดอร์ (Trading Analytics)
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              บัญชี #{activeAccount.accountNumber}
            </span>
          </div>

          {/* Trading Stats Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">กำไรสุทธิ (Closed P/L)</p>
              <p
                className={`font-mono-num mt-1 text-lg font-bold ${
                  tradeStats.netProfit >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-500'
                }`}
              >
                {formatMoney(tradeStats.netProfit, true)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Win Rate</p>
              <p className="font-mono-num mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {tradeStats.winRate.toFixed(1)}%
              </p>
              <p className="text-[10px] text-slate-400">
                ชนะ {tradeStats.wins} / แพ้ {tradeStats.losses} ไม้
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Profit Factor</p>
              <p className="font-mono-num mt-1 text-lg font-bold text-sky-600 dark:text-sky-400">
                {tradeStats.profitFactor.toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">ออเดอร์ทั้งหมด</p>
              <p className="font-mono-num mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {tradeStats.total} ไม้
              </p>
              <p className="text-[10px] text-slate-400">คู่เด่น: XAUUSD</p>
            </div>
          </div>

          {/* Trade History Controls */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="ค้นหาคู่เงิน, แผน หรือ Ticket..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-900">
              {[
                { id: 'all' as const, label: 'ทั้งหมด' },
                { id: 'win' as const, label: 'กำไร' },
                { id: 'loss' as const, label: 'ขาดทุน' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    historyFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-sky-500/20 dark:text-sky-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Responsive Trade History: Card List on Mobile, Clean Table on Tablet/Desktop */}
          <div className="space-y-2 md:hidden">
            {filteredHistory.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {item.symbol}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        item.side === 'BUY'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                      }`}
                    >
                      {item.side} {item.lot}
                    </span>
                  </div>
                  <span
                    className={`font-mono-num text-sm font-bold ${
                      item.profit >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-500'
                    }`}
                  >
                    {formatMoney(item.profit, true)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{item.planName}</span>
                  <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    ปิดด้วย {item.closeReason}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                  <span>{item.closeTime}</span>
                  <span>{item.duration}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-2.5 font-semibold">Symbol / Ticket</th>
                  <th className="pb-2.5 font-semibold">Side / Lot</th>
                  <th className="pb-2.5 font-semibold">Plan</th>
                  <th className="pb-2.5 font-semibold">ปิดด้วย</th>
                  <th className="pb-2.5 font-semibold">เวลาปิด / ระยะเวลา</th>
                  <th className="pb-2.5 text-right font-semibold">กำไร/ขาดทุน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
                {filteredHistory.map((item) => (
                  <tr
                    key={item.id}
                    className="transition hover:bg-slate-50 dark:hover:bg-slate-900/60"
                  >
                    <td className="py-2.5">
                      <p className="font-bold text-slate-900 dark:text-white">{item.symbol}</p>
                      <p className="font-mono-num text-[10px] text-slate-400">{item.ticket}</p>
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          item.side === 'BUY'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        }`}
                      >
                        {item.side}
                      </span>
                      <span className="font-mono-num ml-1.5 text-slate-600 dark:text-slate-300">
                        {item.lot.toFixed(2)}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-700 dark:text-slate-300">{item.planName}</td>
                    <td className="py-2.5">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {item.closeReason}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-500 dark:text-slate-400">
                      {item.closeTime} <span className="text-slate-400">({item.duration})</span>
                    </td>
                    <td
                      className={`font-mono-num py-2.5 text-right font-bold ${
                        item.profit >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-500'
                      }`}
                    >
                      {formatMoney(item.profit, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Edit Profile Modal */}
      {editUserOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-sm sm:items-center sm:p-4">
          <form
            onSubmit={handleSaveUser}
            className="w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                แก้ไขข้อมูลผู้ใช้
              </h3>
              <button
                type="button"
                onClick={() => setEditUserOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  ชื่อ-นามสกุล
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  อีเมล
                </label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  เบอร์โทรศัพท์
                </label>
                <input
                  type="tel"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setEditUserOpen(false)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white hover:bg-sky-400"
              >
                บันทึกข้อมูล
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Broker Modal */}
      {addBrokerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-sm sm:items-center sm:p-4">
          <form
            onSubmit={handleAddBroker}
            className="w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                เชื่อมต่อโบรกเกอร์ใหม่
              </h3>
              <button
                type="button"
                onClick={() => setAddBrokerOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  ชื่อโบรกเกอร์
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น Vantage, HFM, Eightcap"
                  value={newBrokerName}
                  onChange={(e) => setNewBrokerName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    แพลตฟอร์ม
                  </label>
                  <select
                    value={newBrokerPlatform}
                    onChange={(e) =>
                      setNewBrokerPlatform(e.target.value as 'MT5' | 'MT4' | 'cTrader')
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="MT5">MetaTrader 5</option>
                    <option value="MT4">MetaTrader 4</option>
                    <option value="cTrader">cTrader</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Leverage
                  </label>
                  <select
                    value={newBrokerLeverage}
                    onChange={(e) => setNewBrokerLeverage(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="1:200">1:200</option>
                    <option value="1:500">1:500</option>
                    <option value="1:1000">1:1000</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Trade Server
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น VantageInternational-Live 3"
                  value={newBrokerServer}
                  onChange={(e) => setNewBrokerServer(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setAddBrokerOpen(false)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white hover:bg-sky-400"
              >
                เชื่อมต่อทันที
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
