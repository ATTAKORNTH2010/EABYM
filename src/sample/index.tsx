/**
 * Everything that still runs on the sample data in src/data/mockData.ts. Only src/main.tsx loads it,
 * and not in Production. A screen that gets real data moves out of here.
 */
import React from 'react';
import { DashboardView } from '../components/dashboard/DashboardView';
import { NotificationsView } from '../components/notifications/NotificationsView';
import { TechnicalView } from '../components/technical/TechnicalView';

export { StartBotModal, StopBotModal } from '../components/common/StopBotModal';
export { SampleProvider } from './SampleContext';
export { EnginePanel, HeaderStatus, UnreadCount, VpsPill } from './ShellParts';

const SCREENS = {
  dashboard: DashboardView,
  technical: TechnicalView,
  notifications: NotificationsView,
};

export const SampleScreen: React.FC<{ tab: keyof typeof SCREENS }> = ({ tab }) => {
  const Screen = SCREENS[tab];
  return (
    <>
      <p className="mb-4 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300">
        <strong>ข้อมูลตัวอย่าง</strong> หน้านี้ยังไม่ต่อกับระบบจริงและซ่อนอยู่ใน Production
        ค่าที่แก้จะหายเมื่อโหลดหน้าใหม่ กรุณาอย่ากรอกรหัสผ่าน MT4/MT5 จริง
      </p>
      <Screen />
    </>
  );
};
