/** Who is signed in, what they may see, and every change they make. All of it goes through the API. */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, callApi } from '../api';
import type {
  Account,
  AdminData,
  Approval,
  Broker,
  CustomerData,
  CustomerPlan,
  CustomerSummary,
  NewApiKey,
  NewBroker,
  NewCustomer,
  NewPassword,
  NewSignUp,
  PlanChoice,
  PlanInput,
  ProfileChange,
  SavedPlan,
  Session,
  SignUp,
  SignUpChoices,
} from '../types/api';
import type {
  MasterPlan,
  NavTab,
  SessionFilter,
  ToastMessage,
  UserRole,
} from '../types/trading';

interface TradingContextValue {
  // Sign-in
  /** Empty until the server has answered */
  session: Session | null;
  loadError: string | null;
  /** Says why it was refused, or nothing if it worked */
  login: (account: string, password: string) => Promise<string | null>;
  logout: () => void;
  /** What the sign-up form needs before it opens */
  loadSignUpChoices: () => Promise<SignUpChoices | null>;
  /** Says why it was refused, or nothing if it worked */
  signUp: (input: NewSignUp) => Promise<string | null>;
  changePassword: (newPassword: string, currentPassword?: string) => Promise<string | null>;

  // Navigation, role & theme
  /** How the screens look: an Admin who previews a customer sees them as a customer */
  role: UserRole;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;

  // The customer on screen: the one who signed in, or the one the Admin picked
  customer: CustomerData | null;
  activeAccount: Account | undefined;
  setActiveAccountId: (accountId: string) => void;
  updateUser: (change: ProfileChange) => Promise<boolean>;
  switchAccountBroker: (broker: Broker) => Promise<boolean>;
  addBrokerConnection: (broker: NewBroker) => Promise<boolean>;
  /** Says why it was refused, or nothing if it worked */
  connectExness: (key: NewApiKey) => Promise<string | null>;
  /** Also happens by itself, every minute that the account is on screen */
  refreshAccount: (account: Account) => void;
  disconnectExness: (account: Account) => Promise<boolean>;
  startPlan: (account: Account, plan: CustomerPlan, session: SessionFilter) => void;
  stopPlan: (account: Account) => void;

  // Admin
  isAdminPreviewingCustomer: boolean;
  setActiveCustomerId: (customerId: string) => void;
  previewAsCustomer: (customer: CustomerSummary) => void;
  exitCustomerPreview: () => void;
  approveSignUp: (signUp: SignUp, approval: Approval) => void;
  turnDownSignUp: (signUp: SignUp) => void;
  registerCustomer: (input: NewCustomer) => Promise<NewPassword | null>;
  resetCustomerPassword: (customer: CustomerSummary) => Promise<NewPassword | null>;
  toggleCustomerStatus: (customer: CustomerSummary) => void;
  toggleCustomerPlanAccess: (customer: CustomerSummary, plan: MasterPlan) => void;
  /** Adds a plan if there is no id yet */
  saveMasterPlan: (planId: string | null, input: PlanInput) => Promise<SavedPlan | null>;
  deleteMasterPlan: (plan: MasterPlan) => Promise<AdminData | null>;

  // Feedback
  /** A change is on its way to the server */
  isBusy: boolean;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const TradingContext = createContext<TradingContextValue | null>(null);

export const TradingProvider: React.FC<{
  /** Whether the screens that still run on sample data can be opened */
  hasSampleScreens: boolean;
  children: React.ReactNode;
}> = ({ hasSampleScreens, children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [changesRunning, setChangesRunning] = useState(0);

  const [chosenTab, setActiveTab] = useState<NavTab | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [chosenCustomerId, setActiveCustomerId] = useState<string | null>(null);
  const [pickedCustomer, setPickedCustomer] = useState<CustomerData | null>(null);
  const [activeAccountId, setActiveAccountId] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Sync HTML dark class & theme-color meta
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#090D16' : '#F4F6FA');
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      // What went wrong takes longer to read
      window.setTimeout(() => dismissToast(id), toast.type === 'danger' ? 8000 : 3600);
    },
    [dismissToast]
  );

  // ---------------------------------------------------------------- Talking to the server

  /** Why a request did not go through. Signs out if the server no longer knows who this is. */
  const reasonOf = useCallback((error: unknown): string => {
    if (!(error instanceof ApiError)) throw error; // A fault in this code
    if (error.status === 401) setSession({ user: null });
    return error.message;
  }, []);

  useEffect(() => {
    callApi<Session>('GET', 'session').then(setSession, (error) => setLoadError(reasonOf(error)));
  }, [reasonOf]);

  // Coming back to this page shows what changed in the meantime, also that the session has ended
  const isSignedIn = Boolean(session?.user);
  useEffect(() => {
    const refresh = async () => {
      if (document.visibilityState !== 'visible') return;
      const now = await callApi<Session>('GET', 'session').catch(() => null);
      if (!now) return;
      if (isSignedIn && !now.user) {
        pushToast({ type: 'warning', title: 'หมดเวลาการเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่' });
      }
      setSession(now);
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [isSignedIn, pushToast]);

  /** Sends a change. The screens stay busy until it is answered. */
  async function send<Answer>(method: string, address: string, body?: unknown): Promise<Answer> {
    setChangesRunning((count) => count + 1);
    try {
      return await callApi<Answer>(method, address, body);
    } finally {
      setChangesRunning((count) => count - 1);
    }
  }

  /** Runs a change whose refusal is shown as a toast. Its answer, or nothing if it was refused. */
  async function attempt<Answer>(change: () => Promise<Answer>): Promise<Answer | null> {
    try {
      return await change();
    } catch (error) {
      pushToast({ type: 'danger', title: reasonOf(error) });
      return null;
    }
  }

  const showAdmin = (admin: AdminData) => setSession((now) => now && { ...now, admin });
  /** Customers can change their own name and email, so this is also who is signed in */
  const showCustomer = useCallback((customer: CustomerData) => {
    const { fullName, displayName, email } = customer.profile;
    setSession(
      (now) => now && { user: now.user && { ...now.user, fullName, displayName, email }, customer }
    );
  }, []);

  // ---------------------------------------------------------------- Sign-in

  const login = async (account: string, password: string): Promise<string | null> => {
    try {
      const entered = await send<Session>('POST', 'sign-in', { account, password });
      setSession(entered);
      setActiveTab(null);
      setIsPreviewing(false);
      pushToast({ type: 'success', title: `ยินดีต้อนรับ ${entered.user?.fullName}` });
      return null;
    } catch (error) {
      return reasonOf(error);
    }
  };

  const logout = () =>
    void attempt(async () => {
      setSession(await send<Session>('POST', 'sign-out'));
      pushToast({ type: 'info', title: 'ออกจากระบบแล้ว' });
    });

  const loadSignUpChoices = () => attempt(() => callApi<SignUpChoices>('GET', 'sign-up'));

  const signUp = async (input: NewSignUp): Promise<string | null> => {
    try {
      await send('POST', 'sign-up', input);
      return null;
    } catch (error) {
      return reasonOf(error);
    }
  };

  const changePassword = async (
    newPassword: string,
    currentPassword?: string
  ): Promise<string | null> => {
    try {
      setSession(await send<Session>('POST', 'password', { newPassword, currentPassword }));
      pushToast({
        type: 'success',
        title: 'ตั้งรหัสผ่านใหม่แล้ว',
        description: 'อุปกรณ์อื่นที่เคยเข้าไว้ถูกออกจากระบบทั้งหมด',
      });
      return null;
    } catch (error) {
      return reasonOf(error);
    }
  };

  // ---------------------------------------------------------------- Role & navigation

  const admin = session?.admin;
  const isAdminPreviewingCustomer = Boolean(admin) && isPreviewing;
  const role: UserRole = admin && !isPreviewing ? 'admin' : 'customer';

  // A customer starts on the page with their plans
  const home = role === 'admin' ? 'admin' : 'profile';
  const isOpen = {
    dashboard: hasSampleScreens,
    technical: hasSampleScreens,
    notifications: hasSampleScreens,
    trade: role === 'customer',
    profile: true,
    admin: role === 'admin',
    cockpit: role === 'admin',
  };
  const activeTab = chosenTab && isOpen[chosenTab] ? chosenTab : home;

  // ---------------------------------------------------------------- The customer on screen

  const pickedId = (
    admin?.customers.find(({ id }) => id === chosenCustomerId) ?? admin?.customers[0]
  )?.id;

  // Loaded again after every change by the Admin, which may be about this customer
  useEffect(() => {
    if (!admin || !pickedId) return;
    let isWanted = true;
    callApi<CustomerData>('GET', `admin/customers/${pickedId}/profile`).then(
      (data) => isWanted && setPickedCustomer(data),
      (error) => isWanted && pushToast({ type: 'danger', title: reasonOf(error) })
    );
    return () => {
      isWanted = false;
    };
  }, [admin, pickedId, pushToast, reasonOf]);

  const customer = admin
    ? pickedCustomer?.profile.id === pickedId
      ? pickedCustomer
      : null
    : (session?.customer ?? null);
  const activeAccount =
    customer?.accounts.find(({ id }) => id === activeAccountId) ?? customer?.accounts[0];

  /** A change that customers make themselves: true once it is saved */
  const changeMine = async (
    method: string,
    address: string,
    body: unknown,
    title: string
  ): Promise<boolean> => {
    const saved = await attempt(() => send<CustomerData>(method, address, body));
    if (!saved) return false;
    showCustomer(saved);
    pushToast({ type: 'success', title });
    return true;
  };

  const updateUser = (change: ProfileChange) =>
    changeMine('PATCH', 'me', change, 'บันทึกข้อมูลโปรไฟล์แล้ว');

  const switchAccountBroker = (broker: Broker) =>
    changeMine(
      'PUT',
      `me/accounts/${activeAccount?.id}/broker`,
      { brokerId: broker.id },
      `เปลี่ยนโบรกเกอร์ของบัญชี #${activeAccount?.accountNumber} เป็น ${broker.name} แล้ว`
    );

  const addBrokerConnection = (broker: NewBroker) =>
    changeMine('POST', 'me/brokers', broker, `เพิ่มโบรกเกอร์ ${broker.name} แล้ว`);

  // ---------------------------------------------------------------- Accounts at Exness

  const connectExness = async (key: NewApiKey): Promise<string | null> => {
    try {
      const saved = await send<CustomerData>('POST', 'me/exness-accounts', key);
      const accountNumber = key.accountNumber.trim();
      showCustomer(saved);
      setActiveAccountId(
        saved.accounts.find((account) => account.accountNumber === accountNumber)?.id ?? null
      );
      pushToast({ type: 'success', title: `เชื่อมบัญชี #${accountNumber} แล้ว` });
      return null;
    } catch (error) {
      return reasonOf(error);
    }
  };

  const refreshAccount = ({ id }: Account) =>
    void attempt(async () =>
      showCustomer(await send<CustomerData>('POST', `me/accounts/${id}/refresh`))
    );

  const disconnectExness = ({ id, accountNumber }: Account) =>
    changeMine(
      'DELETE',
      `me/accounts/${id}/api-key`,
      undefined,
      `เลิกเชื่อมต่อบัญชี #${accountNumber} แล้ว`
    );

  const startPlan = ({ id }: Account, plan: CustomerPlan, session: SessionFilter) => {
    const choice: PlanChoice = { planId: plan.id, session };
    void changeMine('POST', `me/accounts/${id}/start`, choice, `เริ่ม ${plan.name} แล้ว`);
  };

  const stopPlan = ({ id }: Account) =>
    void changeMine('POST', `me/accounts/${id}/stop`, undefined, 'หยุด Plan แล้ว');

  // Not for an Admin, who only looks, nor after the key was refused: asking again changes nothing
  const activeBroker = customer?.brokers.find(({ id }) => id === activeAccount?.brokerId);
  const followedId =
    !admin && activeBroker?.platform === 'API' && activeAccount?.connection !== 'disconnected'
      ? activeAccount?.id
      : undefined;
  useEffect(() => {
    if (!followedId) return;
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      // Without a message if it fails: the page shows from when the data is
      callApi<CustomerData>('POST', `me/accounts/${followedId}/refresh`).then(
        showCustomer,
        reasonOf
      );
    };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [followedId, showCustomer, reasonOf]);

  // ---------------------------------------------------------------- Admin: customers

  const previewAsCustomer = (target: CustomerSummary) => {
    setActiveCustomerId(target.id);
    setIsPreviewing(true);
    setActiveTab(null);
    pushToast({
      type: 'info',
      title: `กำลังดูในมุมมองลูกค้า: ${target.fullName}`,
      description: `ลูกค้าได้รับสิทธิ์ ${target.planIds.length} Plan`,
    });
  };

  const exitCustomerPreview = () => {
    setIsPreviewing(false);
    setActiveTab('admin');
  };

  const approveSignUp = ({ id, fullName }: SignUp, approval: Approval) =>
    void attempt(async () => {
      showAdmin(await send<AdminData>('POST', `admin/sign-ups/${id}/approval`, approval));
      pushToast({
        type: 'success',
        title: `อนุมัติ ${fullName} แล้ว`,
        description: 'แจ้งเจ้าตัวให้เข้าสู่ระบบด้วยรหัสที่ตั้งไว้ได้เลย',
      });
    });

  const turnDownSignUp = ({ id, fullName }: SignUp) =>
    void attempt(async () => {
      showAdmin(await send<AdminData>('DELETE', `admin/sign-ups/${id}`));
      pushToast({ type: 'warning', title: `ปฏิเสธคำขอของ ${fullName} แล้ว` });
    });

  const registerCustomer = (input: NewCustomer) =>
    attempt(async () => {
      const registered = await send<NewPassword>('POST', 'admin/customers', input);
      showAdmin(registered.admin);
      pushToast({
        type: 'success',
        title: `ลงทะเบียน ${input.fullName} สำเร็จ`,
        description: `เปิดสิทธิ์ ${input.planIds.length} แผน`,
      });
      return registered;
    });

  const resetCustomerPassword = (target: CustomerSummary) =>
    attempt(async () => {
      const reset = await send<NewPassword>('POST', `admin/customers/${target.id}/password`);
      showAdmin(reset.admin);
      return reset;
    });

  const toggleCustomerStatus = (target: CustomerSummary) =>
    void attempt(async () => {
      const status = target.status === 'active' ? 'suspended' : 'active';
      showAdmin(await send<AdminData>('PATCH', `admin/customers/${target.id}`, { status }));
      pushToast({
        type: status === 'active' ? 'success' : 'warning',
        title:
          status === 'active'
            ? `เปิดใช้งานบัญชี ${target.fullName} แล้ว`
            : `ระงับการใช้งานชั่วคราว: ${target.fullName}`,
      });
    });

  const toggleCustomerPlanAccess = (target: CustomerSummary, plan: MasterPlan) =>
    void attempt(async () => {
      const hasPlan = target.planIds.includes(plan.id);
      showAdmin(
        await send<AdminData>(
          hasPlan ? 'DELETE' : 'PUT',
          `admin/customers/${target.id}/plans/${plan.id}`
        )
      );
      pushToast({
        type: hasPlan ? 'warning' : 'success',
        title: hasPlan ? `เพิกถอนสิทธิ์ "${plan.name}"` : `เปิดสิทธิ์ "${plan.name}" แล้ว`,
        description: `ลูกค้า: ${target.fullName}`,
      });
    });

  // ---------------------------------------------------------------- Admin: master plans

  const saveMasterPlan = (planId: string | null, input: PlanInput) =>
    attempt(async () => {
      const saved = planId
        ? await send<SavedPlan>('PUT', `admin/plans/${planId}`, input)
        : await send<SavedPlan>('POST', 'admin/plans', input);
      showAdmin(saved.admin);
      pushToast({
        type: 'success',
        title: planId ? `บันทึกการแก้ไข "${input.name}" แล้ว` : `สร้าง Plan "${input.name}" สำเร็จ`,
        description: planId
          ? `เวอร์ชัน ${input.version} • อัปเดตในคลัง Plan เรียบร้อย`
          : 'พร้อมนำไปเปิดสิทธิ์ให้ลูกค้าในหน้า Admin Register แล้ว',
      });
      return saved;
    });

  const deleteMasterPlan = (plan: MasterPlan) =>
    attempt(async () => {
      const left = await send<AdminData>('DELETE', `admin/plans/${plan.id}`);
      showAdmin(left);
      pushToast({ type: 'warning', title: `ลบ Plan "${plan.name}" แล้ว` });
      return left;
    });

  const value: TradingContextValue = {
    session,
    loadError,
    login,
    logout,
    loadSignUpChoices,
    signUp,
    changePassword,
    role,
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    customer,
    activeAccount,
    setActiveAccountId,
    updateUser,
    switchAccountBroker,
    addBrokerConnection,
    connectExness,
    refreshAccount,
    disconnectExness,
    startPlan,
    stopPlan,
    isAdminPreviewingCustomer,
    setActiveCustomerId,
    previewAsCustomer,
    exitCustomerPreview,
    approveSignUp,
    turnDownSignUp,
    registerCustomer,
    resetCustomerPassword,
    toggleCustomerStatus,
    toggleCustomerPlanAccess,
    saveMasterPlan,
    deleteMasterPlan,
    isBusy: changesRunning > 0,
    toasts,
    pushToast,
    dismissToast,
  };

  return <TradingContext.Provider value={value}>{children}</TradingContext.Provider>;
};

export function useTrading(): TradingContextValue {
  const ctx = useContext(TradingContext);
  if (!ctx) {
    throw new Error('useTrading must be used within a TradingProvider');
  }
  return ctx;
}
