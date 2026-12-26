import React, { Suspense, lazy } from 'react';
import { NewPasswordView } from './components/auth/ChangePassword';
import { LoginView } from './components/auth/LoginView';
import { ToastContainer } from './components/common/ToastContainer';
import { AppShell } from './components/layout/AppShell';
import { ProfileView } from './components/profile/ProfileView';
import { TradeView } from './components/trade/TradeView';
import { TradingProvider, useTrading } from './context/TradingContext';
import type * as Sample from './sample';

const AdminRegisterView = lazy(() =>
  import('./components/admin/AdminRegisterView').then((m) => ({ default: m.AdminRegisterView }))
);
const AdminPlanCockpitView = lazy(() =>
  import('./components/admin/AdminPlanCockpitView').then((m) => ({
    default: m.AdminPlanCockpitView,
  }))
);

interface Props {
  /** The screens that still run on sample data. Nothing in Production. */
  sample: typeof Sample | null;
}

const Notice: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="py-12 text-center text-xs text-slate-400">{children}</div>
);

const ActiveView: React.FC<Props> = ({ sample }) => {
  const { session, activeTab, customer, activeAccount } = useTrading();
  const admin = session?.admin;

  switch (activeTab) {
    case 'admin':
      return admin && <AdminRegisterView admin={admin} />;
    case 'cockpit':
      return admin && <AdminPlanCockpitView admin={admin} />;
    case 'trade':
    case 'profile':
      if (customer) {
        return activeTab === 'trade' ? (
          <TradeView customer={customer} account={activeAccount} />
        ) : (
          <ProfileView customer={customer} activeAccount={activeAccount} />
        );
      }
      return (
        <Notice>
          {admin?.customers.length === 0
            ? 'ยังไม่มีลูกค้า ลงทะเบียนคนแรกได้ที่หน้า Admin Register'
            : 'กำลังโหลดข้อมูลลูกค้า...'}
        </Notice>
      );
    default:
      return sample && <sample.SampleScreen tab={activeTab} />;
  }
};

const RootGate: React.FC<Props> = ({ sample }) => {
  const { session, loadError } = useTrading();

  if (!session) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
        {loadError ?? 'กำลังโหลด...'}
        {loadError && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400"
          >
            ลองอีกครั้ง
          </button>
        )}
      </div>
    );
  }
  if (!session.user) return <LoginView />;
  if (session.user.mustChangePassword) return <NewPasswordView user={session.user} />;

  const shell = (
    <AppShell user={session.user} sample={sample}>
      <Suspense fallback={<Notice>กำลังโหลดหน้า...</Notice>}>
        <ActiveView sample={sample} />
      </Suspense>
    </AppShell>
  );
  if (!sample) return shell;
  return (
    <sample.SampleProvider>
      {shell}
      <sample.StopBotModal />
      <sample.StartBotModal />
    </sample.SampleProvider>
  );
};

export function App({ sample }: Props) {
  return (
    <TradingProvider hasSampleScreens={sample !== null}>
      <RootGate sample={sample} />
      <ToastContainer />
    </TradingProvider>
  );
}

export default App;
