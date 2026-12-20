import React, { Suspense, lazy } from 'react';
import { LoginView } from './components/auth/LoginView';
import { StartBotModal, StopBotModal } from './components/common/StopBotModal';
import { ToastContainer } from './components/common/ToastContainer';
import { DashboardView } from './components/dashboard/DashboardView';
import { AppShell } from './components/layout/AppShell';
import { NotificationsView } from './components/notifications/NotificationsView';
import { ProfileView } from './components/profile/ProfileView';
import { TechnicalView } from './components/technical/TechnicalView';
import { TradingProvider, useTrading } from './context/TradingContext';

const AdminRegisterView = lazy(() =>
  import('./components/admin/AdminRegisterView').then((m) => ({ default: m.AdminRegisterView }))
);
const AdminPlanCockpitView = lazy(() =>
  import('./components/admin/AdminPlanCockpitView').then((m) => ({
    default: m.AdminPlanCockpitView,
  }))
);

const ActiveView: React.FC = () => {
  const { activeTab } = useTrading();

  switch (activeTab) {
    case 'dashboard':
      return <DashboardView />;
    case 'technical':
      return <TechnicalView />;
    case 'notifications':
      return <NotificationsView />;
    case 'profile':
      return <ProfileView />;
    case 'admin':
      return (
        <Suspense
          fallback={
            <div className="py-12 text-center text-xs text-slate-400">
              กำลังโหลดหน้า Admin Register...
            </div>
          }
        >
          <AdminRegisterView />
        </Suspense>
      );
    case 'cockpit':
      return (
        <Suspense
          fallback={
            <div className="py-12 text-center text-xs text-slate-400">
              กำลังโหลดแผงควบคุม Plan Cockpit...
            </div>
          }
        >
          <AdminPlanCockpitView />
        </Suspense>
      );
    default:
      return <DashboardView />;
  }
};

const RootGate: React.FC = () => {
  const { isAuthenticated } = useTrading();

  if (!isAuthenticated) {
    return (
      <>
        <LoginView />
        <ToastContainer />
      </>
    );
  }

  return (
    <>
      <AppShell>
        <ActiveView />
      </AppShell>
      <StopBotModal />
      <StartBotModal />
      <ToastContainer />
    </>
  );
};

export function App() {
  return (
    <TradingProvider>
      <RootGate />
    </TradingProvider>
  );
}

export default App;
