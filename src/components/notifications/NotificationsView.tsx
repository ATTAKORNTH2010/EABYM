import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCheck,
  Info,
  Mail,
  MessageCircle,
  Moon,
  Send,
  ShieldAlert,
  Smartphone,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useTrading } from '../../context/TradingContext';
import type { NotificationCategory } from '../../types/trading';
import { formatMoney } from '../common/StatusBadge';

export const NotificationsView: React.FC = () => {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    sendTestNotification,
    notificationSettings,
    updateNotificationSettings,
  } = useTrading();

  const [categoryFilter, setCategoryFilter] = useState<'all' | NotificationCategory>('all');
  const [mobilePanel, setMobilePanel] = useState<'feed' | 'settings'>('feed');

  const filteredNotifications = useMemo(() => {
    if (categoryFilter === 'all') return notifications;
    return notifications.filter((n) => n.category === categoryFilter);
  }, [notifications, categoryFilter]);

  const toggleChannel = (key: keyof typeof notificationSettings.channels) => {
    updateNotificationSettings((prev) => ({
      ...prev,
      channels: { ...prev.channels, [key]: !prev.channels[key] },
    }));
  };

  const toggleEvent = (key: keyof typeof notificationSettings.events) => {
    updateNotificationSettings((prev) => ({
      ...prev,
      events: { ...prev.events, [key]: !prev.events[key] },
    }));
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              ศูนย์แจ้งเตือน & ตั้งค่า (Notification)
            </h1>
            {unreadCount > 0 && (
              <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs font-bold text-white">
                {unreadCount} ใหม่
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            ติดตามสถานะออเดอร์ ความเสี่ยงพอร์ต และการอัปเดตจาก Master Trade แบบเรียลไทม์
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={sendTestNotification}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-600 transition hover:bg-sky-500/20 dark:text-sky-300"
          >
            <BellRing className="h-3.5 w-3.5" />
            ส่งแจ้งเตือนทดสอบ
          </button>
          <button
            type="button"
            onClick={markAllNotificationsRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            อ่านทั้งหมด
          </button>
        </div>
      </div>

      {/* Mobile Feed/Settings Toggle */}
      <div className="flex gap-1.5 rounded-xl border border-slate-200/80 bg-white p-1 lg:hidden dark:border-slate-800 dark:bg-[#111827]">
        <button
          type="button"
          onClick={() => setMobilePanel('feed')}
          className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
            mobilePanel === 'feed'
              ? 'bg-sky-500 text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          รายการแจ้งเตือน ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setMobilePanel('settings')}
          className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
            mobilePanel === 'settings'
              ? 'bg-sky-500 text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          ตั้งค่าช่องทาง & เงื่อนไข
        </button>
      </div>

      {/* Main Split: Feed (7 cols) + Settings (5 cols) on Tablet/Desktop */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT: Notification Feed */}
        <section
          className={`space-y-3 lg:col-span-7 ${
            mobilePanel === 'settings' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Category Filter Chips */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {[
              { id: 'all' as const, label: 'ทั้งหมด' },
              { id: 'trade' as const, label: 'ออเดอร์ (Trade)' },
              { id: 'risk' as const, label: 'ความเสี่ยง (Risk)' },
              { id: 'master' as const, label: 'Master Plan' },
              { id: 'system' as const, label: 'ระบบ / EA' },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setCategoryFilter(chip.id)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  categoryFilter === chip.id
                    ? 'bg-slate-900 text-white dark:bg-sky-500'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredNotifications.map((item) => {
              const iconMap = {
                trade: TrendingUp,
                risk: ShieldAlert,
                master: Sparkles,
                system: Info,
              };
              const Icon = iconMap[item.category];
              const severityStyles = {
                success: 'bg-emerald-500/[0.12] text-emerald-500',
                warning: 'bg-amber-500/[0.12] text-amber-500',
                danger: 'bg-rose-500/[0.12] text-rose-500',
                info: 'bg-sky-500/[0.12] text-sky-500',
              }[item.severity];

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => markNotificationRead(item.id)}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition sm:p-4 ${
                    !item.read
                      ? 'border-sky-500/35 bg-white shadow-sm dark:bg-[#131d31]'
                      : 'border-slate-200/80 bg-white/70 opacity-85 hover:opacity-100 dark:border-slate-800/80 dark:bg-[#111827]/70'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${severityStyles}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {!item.read && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-sky-500" />
                        )}
                        <h3 className="text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                          {item.title}
                        </h3>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">{item.timestamp}</span>
                    </div>

                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.message}
                    </p>

                    {(item.symbol || typeof item.amount === 'number') && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {item.symbol && (
                          <span className="font-mono-num rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {item.symbol}
                          </span>
                        )}
                        {typeof item.amount === 'number' && (
                          <span
                            className={`font-mono-num rounded px-2 py-0.5 text-[10px] font-bold ${
                              item.amount >= 0
                                ? 'bg-emerald-500/[0.12] text-emerald-600 dark:text-emerald-300'
                                : 'bg-rose-500/[0.12] text-rose-600 dark:text-rose-300'
                            }`}
                          >
                            {formatMoney(item.amount, true)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* RIGHT: Channels, Alert Triggers & Quiet Hours */}
        <section
          className={`space-y-4 lg:col-span-5 ${
            mobilePanel === 'feed' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Channels */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Bell className="h-4 w-4 text-sky-500" />
              ช่องทางรับการแจ้งเตือน
            </h2>

            <div className="space-y-2.5">
              {[
                {
                  key: 'webPush' as const,
                  icon: Smartphone,
                  title: 'Web / Mobile Push',
                  desc: 'เด้งแจ้งเตือนบนมือถือและ Tablet ทันที',
                },
                {
                  key: 'lineNotify' as const,
                  icon: MessageCircle,
                  title: 'LINE Official / Notify',
                  desc: 'ส่งเข้าแชท LINE @attakorn_fx',
                },
                {
                  key: 'telegram' as const,
                  icon: Send,
                  title: 'Telegram Bot',
                  desc: 'ส่งคำสั่งและแจ้งเตือนผ่าน @attakorn_eabym',
                },
                {
                  key: 'email' as const,
                  icon: Mail,
                  title: 'อีเมลสรุปรายวัน',
                  desc: 'ส่งรายงานสรุปผลเทรดเข้าอีเมล',
                },
              ].map((ch) => {
                const Icon = ch.icon;
                const enabled = notificationSettings.channels[ch.key];
                return (
                  <div
                    key={ch.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50"
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0 text-sky-500" />
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {ch.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{ch.desc}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => toggleChannel(ch.key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                        enabled ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                          enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Event Rules & Thresholds */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              เงื่อนไขการแจ้งเตือน (Triggers)
            </h2>

            <div className="space-y-2.5">
              {[
                { key: 'orderOpened' as const, label: 'เมื่อบอทเปิดออเดอร์ใหม่' },
                { key: 'orderClosed' as const, label: 'เมื่อปิดออเดอร์ (TP / SL / Trailing)' },
                { key: 'drawdownWarning' as const, label: 'เตือนเมื่อ Drawdown เกินกำหนด' },
                { key: 'marginLowAlert' as const, label: 'เตือนเมื่อ Margin Level ต่ำกว่าเกณฑ์' },
                { key: 'connectionLost' as const, label: 'เตือนเมื่อ VPS / โบรกเกอร์หลุดการเชื่อมต่อ' },
                { key: 'masterPlanUpdate' as const, label: 'เมื่อ Master Trade อัปเดต Plan เวอร์ชันใหม่' },
                { key: 'dailySummary' as const, label: 'สรุปกำไร/ขาดทุนประจำวัน' },
              ].map((ev) => {
                const checked = notificationSettings.events[ev.key];
                return (
                  <label
                    key={ev.key}
                    className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300"
                  >
                    <span>{ev.label}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleEvent(ev.key)}
                      className="h-4 w-4 rounded accent-sky-500"
                    />
                  </label>
                );
              })}
            </div>

            {/* Sliders for Critical Thresholds */}
            <div className="mt-4 space-y-3 border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">เกณฑ์เตือน Drawdown</span>
                  <span className="font-mono-num font-bold text-amber-500">
                    &gt; {notificationSettings.thresholds.drawdownPercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={15}
                  step={1}
                  value={notificationSettings.thresholds.drawdownPercent}
                  onChange={(e) =>
                    updateNotificationSettings((prev) => ({
                      ...prev,
                      thresholds: { ...prev.thresholds, drawdownPercent: Number(e.target.value) },
                    }))
                  }
                  className="eabym-slider mt-1.5 w-full bg-slate-200 dark:bg-slate-800"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">เกณฑ์เตือน Margin Level ต่ำ</span>
                  <span className="font-mono-num font-bold text-rose-500">
                    &lt; {notificationSettings.thresholds.marginLevelPercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={800}
                  step={50}
                  value={notificationSettings.thresholds.marginLevelPercent}
                  onChange={(e) =>
                    updateNotificationSettings((prev) => ({
                      ...prev,
                      thresholds: {
                        ...prev.thresholds,
                        marginLevelPercent: Number(e.target.value),
                      },
                    }))
                  }
                  className="eabym-slider mt-1.5 w-full bg-slate-200 dark:bg-slate-800"
                />
              </div>
            </div>

            {/* Quiet Hours */}
            <div className="mt-4 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Moon className="h-4 w-4 text-indigo-400" />
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      โหมดห้ามรบกวน (Quiet Hours)
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {notificationSettings.quietHours.start} – {notificationSettings.quietHours.end}{' '}
                      (ยกเว้นแจ้งเตือนฉุกเฉิน)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notificationSettings.quietHours.enabled}
                  onClick={() =>
                    updateNotificationSettings((prev) => ({
                      ...prev,
                      quietHours: { ...prev.quietHours, enabled: !prev.quietHours.enabled },
                    }))
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    notificationSettings.quietHours.enabled
                      ? 'bg-sky-500'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                      notificationSettings.quietHours.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
