import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ADMIN_ACCOUNT,
  INITIAL_ACCOUNTS,
  INITIAL_BROKERS,
  INITIAL_CUSTOMERS,
  INITIAL_ENGINE_LOGS,
  INITIAL_NOTIFICATION_SETTINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_POSITIONS,
  INITIAL_RISK_GUARD,
  INITIAL_TRADE_HISTORY,
  MASTER_PLANS,
} from '../data/mockData';
import type {
  AuthSession,
  BotStatus,
  BrokerConnection,
  BrokerCredentials,
  CustomerRecord,
  EngineLogEntry,
  IndicatorConfig,
  MasterPlan,
  NavTab,
  NotificationItem,
  NotificationSettings,
  OpenPosition,
  RegisterCustomerInput,
  RiskGuardConfig,
  SupportedBrokerName,
  ToastMessage,
  TradeRecord,
  TradingAccount,
  UserProfile,
  UserRole,
} from '../types/trading';

interface LoginResult {
  ok: boolean;
  error?: string;
  role?: UserRole;
}

interface TradingContextValue {
  // Authentication & Auto-Role
  authSession: AuthSession | null;
  isAuthenticated: boolean;
  isAdminAccount: boolean;
  isAdminPreviewingCustomer: boolean;
  login: (identifier: string, password: string) => LoginResult;
  logout: () => void;
  exitCustomerPreview: () => void;

  // Navigation, Role & Theme
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  role: UserRole;
  theme: 'dark' | 'light';
  toggleTheme: () => void;

  // Customers & Admin Management
  customers: CustomerRecord[];
  activeCustomer: CustomerRecord;
  setActiveCustomerId: (customerId: string) => void;
  registerCustomer: (input: RegisterCustomerInput) => CustomerRecord;
  toggleCustomerPlanAccess: (customerId: string, planId: string) => void;
  toggleCustomerStatus: (customerId: string) => void;
  previewAsCustomer: (customerId: string) => void;

  // Profile, Brokers & Accounts (scoped to active customer)
  user: CustomerRecord;
  updateUser: (patch: Partial<UserProfile>) => void;
  brokers: BrokerConnection[];
  activeBroker: BrokerConnection;
  brokerCredentials: BrokerCredentials;
  isBrokerConfigured: boolean;
  saveBrokerCredentials: (
    brokerName: SupportedBrokerName,
    server: string,
    password: string
  ) => boolean;
  clearBrokerCredentials: () => void;
  testingBrokerId: string | null;
  testBrokerConnection: (brokerId: string) => void;
  switchAccountBroker: (brokerId: string) => void;
  addBrokerConnection: (broker: Omit<BrokerConnection, 'id' | 'status' | 'latencyMs' | 'lastHeartbeat'>) => void;

  allAccounts: TradingAccount[];
  accounts: TradingAccount[];
  activeAccount: TradingAccount;
  setActiveAccountId: (accountId: string) => void;

  // Live Account Metrics
  activePositions: OpenPosition[];
  activeHistory: TradeRecord[];
  floatingPnl: number;
  equity: number;
  freeMargin: number;
  marginLevel: number;
  dailyPnl: number;
  dailyPnlPercent: number;

  // Bot Engine
  botStatus: BotStatus;
  uptimeSeconds: number;
  startBot: () => void;
  pauseBot: () => void;
  stopBot: (closeAllPositions: boolean) => void;
  closePosition: (positionId: string) => void;
  engineLogs: EngineLogEntry[];

  // Technical: Entitled Plans, All Plans (Admin), Indicators & Risk Guard
  allMasterPlans: MasterPlan[];
  plans: MasterPlan[];
  selectedPlan: MasterPlan | null;
  selectPlan: (planId: string) => void;
  activeIndicators: IndicatorConfig[];
  toggleIndicator: (indicatorId: string) => void;
  updateIndicatorParam: (indicatorId: string, paramKey: string, value: number) => void;
  resetPlanIndicators: () => void;
  isPlanCustomized: boolean;
  hasUnsavedTechnicalChanges: boolean;
  applyTechnicalConfig: () => void;
  riskGuard: RiskGuardConfig;
  updateRiskGuard: (patch: Partial<RiskGuardConfig>) => void;

  // Notifications
  notifications: NotificationItem[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  sendTestNotification: () => void;
  notificationSettings: NotificationSettings;
  updateNotificationSettings: (updater: (prev: NotificationSettings) => NotificationSettings) => void;

  // Modals & Toasts
  stopModalOpen: boolean;
  setStopModalOpen: (open: boolean) => void;
  startModalOpen: boolean;
  setStartModalOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
}

const TradingContext = createContext<TradingContextValue | null>(null);

function clonePlanIndicators(): Record<string, IndicatorConfig[]> {
  const map: Record<string, IndicatorConfig[]> = {};
  for (const plan of MASTER_PLANS) {
    map[plan.id] = plan.indicators.map((ind) => ({
      ...ind,
      params: ind.params.map((p) => ({ ...p })),
    }));
  }
  return map;
}

function formatNowTime(): string {
  const now = new Date();
  return now.toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function formatShortTime(): string {
  const now = new Date();
  return (
    now.toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }) + ' น.'
  );
}

function formatThaiDate(date = new Date()): string {
  const months = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  return `${String(date.getDate()).padStart(2, '0')} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

export const TradingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [isAdminPreviewingCustomer, setIsAdminPreviewingCustomer] = useState<boolean>(false);
  const [activeTab, setActiveTabState] = useState<NavTab>('dashboard');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  const isAuthenticated = authSession !== null;
  const isAdminAccount = authSession?.role === 'admin';
  const role: UserRole =
    authSession?.role === 'admin' && !isAdminPreviewingCustomer ? 'admin' : 'customer';

  const [customers, setCustomers] = useState<CustomerRecord[]>(INITIAL_CUSTOMERS);
  const [activeCustomerId, setActiveCustomerIdState] = useState<string>(INITIAL_CUSTOMERS[0].id);

  const [brokers, setBrokers] = useState<BrokerConnection[]>(INITIAL_BROKERS);
  const [testingBrokerId, setTestingBrokerId] = useState<string | null>(null);
  const [credentialsByAccount, setCredentialsByAccount] = useState<
    Record<string, BrokerCredentials>
  >({});

  const [allAccounts, setAllAccounts] = useState<TradingAccount[]>(INITIAL_ACCOUNTS);
  const [activeAccountId, setActiveAccountId] = useState<string>(INITIAL_ACCOUNTS[0].id);

  const [positions, setPositions] = useState<OpenPosition[]>(INITIAL_POSITIONS);
  const [history, setHistory] = useState<TradeRecord[]>(INITIAL_TRADE_HISTORY);

  const [botStatus, setBotStatus] = useState<BotStatus>('stopped');
  const [uptimeSeconds, setUptimeSeconds] = useState<number>(0);
  const [engineLogs, setEngineLogs] = useState<EngineLogEntry[]>(INITIAL_ENGINE_LOGS);

  const [selectedPlanId, setSelectedPlanId] = useState<string>(MASTER_PLANS[0].id);
  const [indicatorsByPlan, setIndicatorsByPlan] = useState<Record<string, IndicatorConfig[]>>(clonePlanIndicators);
  const [hasUnsavedTechnicalChanges, setHasUnsavedTechnicalChanges] = useState<boolean>(false);
  const [riskGuard, setRiskGuard] = useState<RiskGuardConfig>(INITIAL_RISK_GUARD);

  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [notificationSettings, setNotificationSettings] =
    useState<NotificationSettings>(INITIAL_NOTIFICATION_SETTINGS);

  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [startModalOpen, setStartModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Sync HTML dark class & theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#090D16' : '#F4F6FA');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const appendNotification = useCallback(
    (item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => {
      const next: NotificationItem = {
        ...item,
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: formatShortTime(),
        read: false,
      };
      setNotifications((prev) => [next, ...prev]);
    },
    []
  );

  const appendLog = useCallback((level: EngineLogEntry['level'], message: string) => {
    setEngineLogs((prev) => [
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        time: formatNowTime(),
        level,
        message,
      },
      ...prev.slice(0, 19),
    ]);
  }, []);

  // Guarded navigation: Customers cannot navigate into Admin tab
  const setActiveTab = useCallback(
    (tab: NavTab) => {
      if (tab === 'admin' && role !== 'admin') {
        pushToast({
          type: 'warning',
          title: 'เฉพาะผู้ดูแลระบบ (Admin Only)',
          description: 'หน้าลงทะเบียนลูกค้าเปิดให้ใช้งานเฉพาะสิทธิ์ Admin เท่านั้น',
        });
        return;
      }
      setActiveTabState(tab);
    },
    [role, pushToast]
  );

  // Login with automatic role detection (Admin vs Registered Customer)
  const login = useCallback(
    (identifier: string, password: string): LoginResult => {
      const normalizedId = identifier.trim().toLowerCase();
      const rawPassword = password.trim();

      if (!normalizedId || !rawPassword) {
        return { ok: false, error: 'กรุณากรอกอีเมล/รหัสสมาชิก และรหัสผ่านให้ครบถ้วน' };
      }

      // 1. Check Admin account
      if (
        (normalizedId === ADMIN_ACCOUNT.email.toLowerCase() ||
          normalizedId === ADMIN_ACCOUNT.id.toLowerCase()) &&
        rawPassword === ADMIN_ACCOUNT.password
      ) {
        setAuthSession({
          role: 'admin',
          email: ADMIN_ACCOUNT.email,
          displayName: ADMIN_ACCOUNT.displayName,
          loginAt: formatShortTime(),
        });
        setIsAdminPreviewingCustomer(false);
        setActiveTabState('admin');
        pushToast({
          type: 'success',
          title: 'เข้าสู่ระบบสำเร็จ (Role: Admin)',
          description: 'เปิดหน้า Admin Register และจัดการสิทธิ์ Plan ของลูกค้า',
        });
        return { ok: true, role: 'admin' };
      }

      // 2. Check Registered Customers
      const matchedCustomer = customers.find(
        (c) =>
          c.email.toLowerCase() === normalizedId || c.id.toLowerCase() === normalizedId
      );

      if (matchedCustomer && matchedCustomer.password === rawPassword) {
        if (matchedCustomer.status === 'suspended') {
          return {
            ok: false,
            error: 'บัญชีของคุณถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ (Admin)',
          };
        }

        setAuthSession({
          role: 'customer',
          email: matchedCustomer.email,
          displayName: matchedCustomer.fullName,
          customerId: matchedCustomer.id,
          loginAt: formatShortTime(),
        });
        setIsAdminPreviewingCustomer(false);
        setActiveCustomerIdState(matchedCustomer.id);

        const ownedAcc = allAccounts.find((a) => a.customerId === matchedCustomer.id);
        if (ownedAcc) setActiveAccountId(ownedAcc.id);
        if (matchedCustomer.allowedPlanIds.length > 0) {
          setSelectedPlanId(matchedCustomer.allowedPlanIds[0]);
        }

        setActiveTabState('dashboard');
        pushToast({
          type: 'success',
          title: `ยินดีต้อนรับ คุณ${matchedCustomer.fullName}`,
          description: `Role: ลูกค้า (${matchedCustomer.tier}) • สิทธิ์ ${matchedCustomer.allowedPlanIds.length} Plan`,
        });
        return { ok: true, role: 'customer' };
      }

      return { ok: false, error: 'อีเมล/รหัสสมาชิก หรือรหัสผ่านไม่ถูกต้อง' };
    },
    [customers, allAccounts, pushToast]
  );

  const logout = useCallback(() => {
    setAuthSession(null);
    setIsAdminPreviewingCustomer(false);
    setStopModalOpen(false);
    setStartModalOpen(false);
    setActiveTabState('dashboard');
    pushToast({
      type: 'info',
      title: 'ออกจากระบบแล้ว',
      description: 'กรุณาเข้าสู่ระบบใหม่เพื่อใช้งาน',
    });
  }, [pushToast]);

  const exitCustomerPreview = useCallback(() => {
    if (!isAdminAccount) return;
    setIsAdminPreviewingCustomer(false);
    setActiveTabState('admin');
    pushToast({
      type: 'info',
      title: 'กลับสู่โหมดผู้ดูแลระบบ (Admin)',
    });
  }, [isAdminAccount, pushToast]);

  // Active customer & scoped accounts
  const activeCustomer = useMemo(
    () => customers.find((c) => c.id === activeCustomerId) ?? customers[0],
    [customers, activeCustomerId]
  );

  const accounts = useMemo(() => {
    const owned = allAccounts.filter((a) => a.customerId === activeCustomer.id);
    return owned.length > 0 ? owned : [allAccounts[0]];
  }, [allAccounts, activeCustomer.id]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) ?? accounts[0],
    [accounts, activeAccountId]
  );

  const activeBroker = useMemo(
    () => brokers.find((b) => b.id === activeAccount.brokerId) ?? brokers[0],
    [brokers, activeAccount.brokerId]
  );

  const brokerCredentials: BrokerCredentials = useMemo(
    () =>
      credentialsByAccount[activeAccount.id] ?? {
        brokerName: '',
        server: '',
        password: '',
        configured: false,
      },
    [credentialsByAccount, activeAccount.id]
  );

  const isBrokerConfigured = useMemo(
    () =>
      Boolean(
        brokerCredentials.configured &&
          brokerCredentials.brokerName &&
          brokerCredentials.server.trim() &&
          brokerCredentials.password.trim()
      ),
    [brokerCredentials]
  );

  const activePositions = useMemo(
    () => positions.filter((p) => p.accountId === activeAccount.id),
    [positions, activeAccount.id]
  );

  const activeHistory = useMemo(
    () => history.filter((h) => h.accountId === activeAccount.id),
    [history, activeAccount.id]
  );

  // Plans strictly filtered by Admin permissions granted to the active customer
  const plans = useMemo(
    () => MASTER_PLANS.filter((p) => activeCustomer.allowedPlanIds.includes(p.id)),
    [activeCustomer.allowedPlanIds]
  );

  const selectedPlan = useMemo(() => {
    if (plans.length === 0) return null;
    return plans.find((p) => p.id === selectedPlanId) ?? plans[0];
  }, [plans, selectedPlanId]);

  // Keep selectedPlanId & activeAccountId synchronized when switching customer or revoking plans
  useEffect(() => {
    if (!accounts.some((a) => a.id === activeAccountId)) {
      setActiveAccountId(accounts[0].id);
    }
  }, [accounts, activeAccountId]);

  useEffect(() => {
    if (plans.length === 0) {
      setBotStatus('stopped');
      return;
    }
    if (!plans.some((p) => p.id === selectedPlanId)) {
      setSelectedPlanId(plans[0].id);
    }
  }, [plans, selectedPlanId]);

  const setActiveCustomerId = useCallback(
    (customerId: string) => {
      setActiveCustomerIdState(customerId);
      const nextCust = customers.find((c) => c.id === customerId);
      if (nextCust) {
        const ownedAcc = allAccounts.find((a) => a.customerId === customerId);
        if (ownedAcc) setActiveAccountId(ownedAcc.id);
        if (nextCust.allowedPlanIds.length > 0) {
          setSelectedPlanId(nextCust.allowedPlanIds[0]);
        }
      }
    },
    [customers, allAccounts]
  );

  const activeIndicators = useMemo(() => {
    if (!selectedPlan) return [];
    return indicatorsByPlan[selectedPlan.id] ?? selectedPlan.indicators;
  }, [indicatorsByPlan, selectedPlan]);

  const isPlanCustomized = useMemo(() => {
    if (!selectedPlan) return false;
    return activeIndicators.some((ind) => {
      if (ind.enabled !== ind.defaultEnabled) return true;
      return ind.params.some((p) => p.value !== p.defaultValue);
    });
  }, [activeIndicators, selectedPlan]);

  const floatingPnl = useMemo(
    () => activePositions.reduce((sum, p) => sum + p.profit + p.swap + p.commission, 0),
    [activePositions]
  );

  const equity = useMemo(
    () => activeAccount.balance + activeAccount.credit + floatingPnl,
    [activeAccount.balance, activeAccount.credit, floatingPnl]
  );

  const freeMargin = useMemo(
    () => Math.max(0, equity - activeAccount.marginUsed),
    [equity, activeAccount.marginUsed]
  );

  const marginLevel = useMemo(
    () => (activeAccount.marginUsed > 0 ? (equity / activeAccount.marginUsed) * 100 : 0),
    [equity, activeAccount.marginUsed]
  );

  const dailyPnl = useMemo(
    () => equity - activeAccount.dailyStartEquity,
    [equity, activeAccount.dailyStartEquity]
  );

  const dailyPnlPercent = useMemo(
    () => (activeAccount.dailyStartEquity > 0 ? (dailyPnl / activeAccount.dailyStartEquity) * 100 : 0),
    [dailyPnl, activeAccount.dailyStartEquity]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Uptime timer when bot is running or paused
  useEffect(() => {
    if (botStatus === 'stopped') return;
    const timer = window.setInterval(() => {
      setUptimeSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [botStatus]);

  // Periodic engine heartbeat log when running (config & status only — no price feed)
  useEffect(() => {
    if (botStatus !== 'running' || !selectedPlan) return;
    const logTimer = window.setInterval(() => {
      const enabledCount = activeIndicators.filter((i) => i.enabled).length;
      appendLog(
        'info',
        `Heartbeat OK | Plan: ${selectedPlan.name} (${selectedPlan.timeframe}) • Indicators ${enabledCount} ตัว • เชื่อมต่อ ${activeBroker.name} ปกติ`
      );
    }, 20000);
    return () => window.clearInterval(logTimer);
  }, [botStatus, selectedPlan, activeIndicators, activeBroker.name, appendLog]);

  // Admin: Register New Customer + Initial Account + Plan Permissions
  const registerCustomer = useCallback(
    (input: RegisterCustomerInput): CustomerRecord => {
      const randomNum = Math.floor(88500 + Math.random() * 9400);
      const customerId = `EABYM-${randomNum}`;
      const nameParts = input.fullName.trim().split(/\s+/);
      const displayName =
        nameParts.length >= 2
          ? `${nameParts[0]} ${nameParts[1].slice(0, 1)}.`
          : input.fullName.trim();

      const newCustomer: CustomerRecord = {
        id: customerId,
        fullName: input.fullName.trim(),
        displayName,
        email: input.email.trim(),
        password: input.password.trim() || '123456',
        phone: input.phone.trim(),
        tier: input.tier,
        kycVerified: true,
        joinedDate: formatThaiDate(),
        subscriptionExpiry: input.subscriptionExpiry,
        lineConnected: Boolean(input.lineHandle?.trim()),
        lineHandle: input.lineHandle?.trim() || '-',
        telegramConnected: Boolean(input.telegramHandle?.trim()),
        telegramHandle: input.telegramHandle?.trim() || '-',
        timezone: 'Asia/Bangkok (GMT+7)',
        status: 'active',
        allowedPlanIds: input.allowedPlanIds,
        registeredBy: 'Admin Chief',
        notes: input.notes?.trim() || undefined,
      };

      const newAccount: TradingAccount = {
        id: `acc-${Date.now()}`,
        customerId,
        accountNumber: input.accountNumber.trim(),
        label: input.accountLabel.trim() || `พอร์ตหลัก ${input.tier}`,
        mode: input.accountMode,
        currency: 'USD',
        brokerId: input.brokerId,
        balance: input.initialBalance,
        credit: 0,
        marginUsed: 0,
        dailyStartEquity: input.initialBalance,
        totalDeposits: input.initialBalance,
        totalWithdrawals: 0,
        lastSynced: 'เพิ่งลงทะเบียนโดย Admin',
      };

      setCustomers((prev) => [newCustomer, ...prev]);
      setAllAccounts((prev) => [newAccount, ...prev]);

      const grantedNames = MASTER_PLANS.filter((p) => input.allowedPlanIds.includes(p.id))
        .map((p) => p.name)
        .join(', ');

      appendNotification({
        category: 'system',
        severity: 'success',
        title: `Admin ลงทะเบียนลูกค้าใหม่: ${newCustomer.fullName}`,
        message: `รหัส ${newCustomer.id} • บัญชี #${newAccount.accountNumber} • สิทธิ์ Plan (${input.allowedPlanIds.length}): ${grantedNames || 'ยังไม่กำหนด'}`,
      });
      pushToast({
        type: 'success',
        title: `ลงทะเบียน ${newCustomer.fullName} สำเร็จ`,
        description: `เปิดสิทธิ์ ${input.allowedPlanIds.length} แผน • บัญชี #${newAccount.accountNumber}`,
      });

      return newCustomer;
    },
    [appendNotification, pushToast]
  );

  const toggleCustomerPlanAccess = useCallback(
    (customerId: string, planId: string) => {
      const targetCustomer = customers.find((c) => c.id === customerId);
      const targetPlan = MASTER_PLANS.find((p) => p.id === planId);
      if (!targetCustomer || !targetPlan) return;

      const hasPlan = targetCustomer.allowedPlanIds.includes(planId);
      const nextPlanIds = hasPlan
        ? targetCustomer.allowedPlanIds.filter((id) => id !== planId)
        : [...targetCustomer.allowedPlanIds, planId];

      setCustomers((prev) =>
        prev.map((c) => (c.id === customerId ? { ...c, allowedPlanIds: nextPlanIds } : c))
      );

      pushToast({
        type: hasPlan ? 'warning' : 'success',
        title: hasPlan
          ? `เพิกถอนสิทธิ์ "${targetPlan.name}"`
          : `เปิดสิทธิ์ "${targetPlan.name}" แล้ว`,
        description: `ลูกค้า: ${targetCustomer.fullName} (รวม ${nextPlanIds.length} แผน)`,
      });
      appendNotification({
        category: 'master',
        severity: hasPlan ? 'warning' : 'info',
        title: hasPlan
          ? `Admin ปิดสิทธิ์แผน ${targetPlan.name}`
          : `Admin เปิดสิทธิ์แผน ${targetPlan.name}`,
        message: `อัปเดตสิทธิ์การเข้าถึง Plan สำหรับ ${targetCustomer.fullName} (${targetCustomer.id}) เรียบร้อยแล้ว`,
      });
    },
    [customers, pushToast, appendNotification]
  );

  const toggleCustomerStatus = useCallback(
    (customerId: string) => {
      const target = customers.find((c) => c.id === customerId);
      if (!target) return;
      const nextStatus = target.status === 'active' ? 'suspended' : 'active';
      setCustomers((prev) =>
        prev.map((c) => (c.id === customerId ? { ...c, status: nextStatus } : c))
      );
      pushToast({
        type: nextStatus === 'active' ? 'success' : 'warning',
        title:
          nextStatus === 'active'
            ? `เปิดใช้งานบัญชี ${target.fullName} แล้ว`
            : `ระงับการใช้งานชั่วคราว: ${target.fullName}`,
      });
    },
    [customers, pushToast]
  );

  const previewAsCustomer = useCallback(
    (customerId: string) => {
      if (!isAdminAccount) return;
      const target = customers.find((c) => c.id === customerId);
      if (!target) return;
      setActiveCustomerIdState(customerId);
      const ownedAcc = allAccounts.find((a) => a.customerId === customerId);
      if (ownedAcc) setActiveAccountId(ownedAcc.id);
      if (target.allowedPlanIds.length > 0) {
        setSelectedPlanId(target.allowedPlanIds[0]);
      }
      setIsAdminPreviewingCustomer(true);
      setActiveTabState('technical');
      pushToast({
        type: 'info',
        title: `กำลังดูในมุมมองลูกค้า: ${target.fullName}`,
        description: `แสดงเฉพาะ ${target.allowedPlanIds.length} Plan ที่ลูกค้าได้รับสิทธิ์`,
      });
    },
    [isAdminAccount, customers, allAccounts, pushToast]
  );

  // User Profile update
  const updateUser = useCallback(
    (patch: Partial<UserProfile>) => {
      setCustomers((prev) =>
        prev.map((c) => (c.id === activeCustomer.id ? { ...c, ...patch } : c))
      );
      pushToast({
        type: 'success',
        title: 'อัปเดตข้อมูลผู้ใช้แล้ว',
        description: 'บันทึกข้อมูลโปรไฟล์เรียบร้อย',
      });
    },
    [activeCustomer.id, pushToast]
  );

  const testBrokerConnection = useCallback(
    (brokerId: string) => {
      setTestingBrokerId(brokerId);
      window.setTimeout(() => {
        const nextLatency = Math.floor(8 + Math.random() * 14);
        setBrokers((prev) =>
          prev.map((b) =>
            b.id === brokerId
              ? { ...b, status: 'connected', latencyMs: nextLatency, lastHeartbeat: 'เมื่อสักครู่' }
              : b
          )
        );
        setTestingBrokerId(null);
        const target = brokers.find((b) => b.id === brokerId);
        pushToast({
          type: 'success',
          title: `เชื่อมต่อ ${target?.name ?? 'Broker'} สำเร็จ`,
          description: `Ping Latency ${nextLatency} ms • สถานะปกติ`,
        });
        appendLog('info', `Ping ${target?.server ?? 'Broker Server'} สำเร็จ (${nextLatency} ms)`);
      }, 850);
    },
    [brokers, pushToast, appendLog]
  );

  const switchAccountBroker = useCallback(
    (brokerId: string) => {
      const broker = brokers.find((b) => b.id === brokerId);
      if (!broker) return;
      setAllAccounts((prev) =>
        prev.map((a) => (a.id === activeAccount.id ? { ...a, brokerId } : a))
      );
      setBrokers((prev) =>
        prev.map((b) =>
          b.id === brokerId && b.status === 'disconnected'
            ? { ...b, status: 'connected', latencyMs: 14, lastHeartbeat: 'เมื่อสักครู่' }
            : b
        )
      );
      pushToast({
        type: 'info',
        title: `สลับโบรกเกอร์เป็น ${broker.name}`,
        description: `${broker.platform} • ${broker.server}`,
      });
      appendNotification({
        category: 'system',
        severity: 'info',
        title: `เปลี่ยนการเชื่อมต่อโบรกเกอร์เป็น ${broker.name}`,
        message: `บัญชี #${activeAccount.accountNumber} เชื่อมต่อเซิร์ฟเวอร์ ${broker.server} (${broker.platform}) เรียบร้อยแล้ว`,
      });
    },
    [activeAccount.id, activeAccount.accountNumber, brokers, pushToast, appendNotification]
  );

  const addBrokerConnection = useCallback(
    (newBroker: Omit<BrokerConnection, 'id' | 'status' | 'latencyMs' | 'lastHeartbeat'>) => {
      const id = `brk-${Date.now()}`;
      const created: BrokerConnection = {
        ...newBroker,
        id,
        status: 'connected',
        latencyMs: Math.floor(10 + Math.random() * 12),
        lastHeartbeat: 'เมื่อสักครู่',
      };
      setBrokers((prev) => [created, ...prev]);
      setAllAccounts((prev) =>
        prev.map((a) => (a.id === activeAccount.id ? { ...a, brokerId: id } : a))
      );
      pushToast({
        type: 'success',
        title: `เพิ่มการเชื่อมต่อ ${created.name} สำเร็จ`,
        description: `ผูกกับบัญชี #${activeAccount.accountNumber} แล้ว`,
      });
    },
    [activeAccount.id, activeAccount.accountNumber, pushToast]
  );

  // Keep bot stopped if switching to an account whose broker credentials are not yet entered
  useEffect(() => {
    if (!isBrokerConfigured && botStatus === 'running') {
      setBotStatus('stopped');
      setUptimeSeconds(0);
    }
  }, [isBrokerConfigured, botStatus]);

  const saveBrokerCredentials = useCallback(
    (brokerName: SupportedBrokerName, server: string, password: string): boolean => {
      const trimmedServer = server.trim();
      const trimmedPassword = password.trim();
      if (!brokerName || !trimmedServer || !trimmedPassword) {
        pushToast({
          type: 'warning',
          title: 'กรุณากรอกข้อมูลให้ครบถ้วน',
          description: 'ต้องระบุ โบรกเกอร์, Server และ Password ให้ครบก่อนเชื่อมต่อ',
        });
        return false;
      }

      const brokerIdMap: Record<SupportedBrokerName, string> = {
        Exness: 'brk-exness',
        XM: 'brk-xm',
        Murrand: 'brk-murrand',
      };
      const matchedBrokerId = brokerIdMap[brokerName];

      setCredentialsByAccount((prev) => ({
        ...prev,
        [activeAccount.id]: {
          brokerName,
          server: trimmedServer,
          password: trimmedPassword,
          configured: true,
          updatedAt: formatShortTime(),
        },
      }));

      setAllAccounts((prev) =>
        prev.map((a) =>
          a.id === activeAccount.id
            ? { ...a, brokerId: matchedBrokerId, lastSynced: 'เชื่อมต่อแล้ว (เมื่อสักครู่)' }
            : a
        )
      );

      setBrokers((prev) =>
        prev.map((b) =>
          b.id === matchedBrokerId
            ? {
                ...b,
                server: trimmedServer,
                status: 'connected',
                latencyMs: Math.floor(9 + Math.random() * 10),
                lastHeartbeat: 'เมื่อสักครู่',
              }
            : b
        )
      );

      appendLog('info', `ยืนยันการเชื่อมต่อโบรกเกอร์ ${brokerName} (Server: ${trimmedServer})`);
      appendNotification({
        category: 'system',
        severity: 'success',
        title: `บันทึกการเชื่อมต่อโบรกเกอร์ ${brokerName} แล้ว`,
        message: `บัญชี #${activeAccount.accountNumber} เชื่อมต่อ Server "${trimmedServer}" เรียบร้อย พร้อมสั่ง Start EA`,
      });
      pushToast({
        type: 'success',
        title: `เชื่อมต่อ ${brokerName} สำเร็จ`,
        description: `Server: ${trimmedServer} • พร้อมเริ่มทำงาน EA แล้ว`,
      });
      return true;
    },
    [activeAccount.id, activeAccount.accountNumber, appendLog, appendNotification, pushToast]
  );

  const clearBrokerCredentials = useCallback(() => {
    setCredentialsByAccount((prev) => {
      const next = { ...prev };
      delete next[activeAccount.id];
      return next;
    });
    setBotStatus('stopped');
    setUptimeSeconds(0);
    pushToast({
      type: 'info',
      title: 'ล้างข้อมูลการเชื่อมต่อโบรกเกอร์แล้ว',
      description: 'กรุณากรอก โบรกเกอร์, Server และ Password ใหม่ก่อนสั่ง Start EA',
    });
  }, [activeAccount.id, pushToast]);

  const startBot = useCallback(() => {
    if (!selectedPlan) {
      pushToast({
        type: 'danger',
        title: 'ไม่สามารถเริ่มบอทได้',
        description: 'บัญชีนี้ยังไม่ได้รับสิทธิ์ Plan จาก Admin',
      });
      return;
    }
    if (!isBrokerConfigured) {
      pushToast({
        type: 'warning',
        title: 'ยังไม่ได้ตั้งค่าโบรกเกอร์',
        description: 'กรุณาเลือกโบรกเกอร์ และกรอก Server + Password ก่อนเริ่ม EA',
      });
      return;
    }
    setBotStatus('running');
    setStartModalOpen(false);
    appendLog(
      'exec',
      `เริ่มทำงานบอท EA — แผน ${selectedPlan.name} (${brokerCredentials.brokerName} • ${brokerCredentials.server})`
    );
    appendNotification({
      category: 'system',
      severity: 'success',
      title: 'เริ่มการทำงานบอท EA แล้ว',
      message: `ระบบกำลังรันแผน "${selectedPlan.name}" บนบัญชี #${activeAccount.accountNumber} (${brokerCredentials.brokerName} • ${brokerCredentials.server})`,
    });
    pushToast({
      type: 'success',
      title: 'EA กำลังทำงาน (Running)',
      description: `รันแผน ${selectedPlan.name} บน ${brokerCredentials.brokerName}`,
    });
  }, [
    selectedPlan,
    isBrokerConfigured,
    brokerCredentials.brokerName,
    brokerCredentials.server,
    activeAccount.accountNumber,
    appendLog,
    appendNotification,
    pushToast,
  ]);

  const pauseBot = useCallback(() => {
    setBotStatus('paused');
    setStopModalOpen(false);
    appendLog('warn', 'หยุดเปิดออเดอร์ใหม่ชั่วคราว (Soft Stop) — ยังคงดูแล SL/TP ออเดอร์เดิม');
    appendNotification({
      category: 'system',
      severity: 'warning',
      title: 'หยุดเปิดออเดอร์ใหม่ชั่วคราว (Soft Stop)',
      message: 'บอทจะไม่เปิดออเดอร์เพิ่ม แต่ยังดูแล Trailing Stop และ SL/TP ให้กับออเดอร์ที่ค้างอยู่',
    });
    pushToast({
      type: 'warning',
      title: 'หยุดเปิดออเดอร์ใหม่ (Paused)',
      description: 'ออเดอร์ที่เปิดอยู่ยังถูกดูแลตาม SL/TP',
    });
  }, [appendLog, appendNotification, pushToast]);

  const stopBot = useCallback(
    (closeAllPositions: boolean) => {
      setBotStatus('stopped');
      setUptimeSeconds(0);
      setStopModalOpen(false);

      if (closeAllPositions && activePositions.length > 0) {
        const closedRecords: TradeRecord[] = activePositions.map((pos) => ({
          id: `tr-close-${pos.id}-${Date.now()}`,
          accountId: pos.accountId,
          ticket: pos.ticket,
          symbol: pos.symbol,
          side: pos.side,
          lot: pos.lot,
          profit: Number((pos.profit + pos.swap + pos.commission).toFixed(2)),
          openTime: `วันนี้ ${pos.openTime}`,
          closeTime: `วันนี้ ${formatNowTime().slice(0, 5)}`,
          duration: 'ปิดฉุกเฉิน',
          planName: pos.planName,
          closeReason: 'Manual',
        }));

        const realized = closedRecords.reduce((sum, r) => sum + r.profit, 0);

        setHistory((prev) => [...closedRecords, ...prev]);
        setPositions((prev) => prev.filter((p) => p.accountId !== activeAccount.id));
        setAllAccounts((prev) =>
          prev.map((a) =>
            a.id === activeAccount.id
              ? { ...a, balance: Number((a.balance + realized).toFixed(2)), marginUsed: 0 }
              : a
          )
        );

        appendLog(
          'warn',
          `Emergency Stop: ปิด ${closedRecords.length} ออเดอร์ทันที (P/L ${realized >= 0 ? '+' : ''}$${realized.toFixed(2)})`
        );
        appendNotification({
          category: 'risk',
          severity: 'danger',
          title: `หยุดบอทและปิด ${closedRecords.length} ออเดอร์ทั้งหมด`,
          message: `ปิดทุกสถานะในบัญชี #${activeAccount.accountNumber} เรียบร้อย ผลรวมสุทธิ ${realized >= 0 ? '+' : ''}$${realized.toFixed(2)}`,
          amount: realized,
        });
        pushToast({
          type: 'danger',
          title: 'หยุดบอทและปิดทุกออเดอร์แล้ว',
          description: `ปิด ${closedRecords.length} ออเดอร์ • ผลลัพธ์ ${realized >= 0 ? '+' : ''}$${realized.toFixed(2)}`,
        });
      } else {
        appendLog('warn', 'หยุดการทำงานบอท EA (Stopped)');
        appendNotification({
          category: 'system',
          severity: 'warning',
          title: 'หยุดการทำงานบอท EA แล้ว',
          message: `หยุดการส่งคำสั่งอัตโนมัติสำหรับบัญชี #${activeAccount.accountNumber}`,
        });
        pushToast({
          type: 'warning',
          title: 'หยุดบอท EA แล้ว (Stopped)',
          description: 'สามารถกด Start เพื่อเริ่มทำงานใหม่ได้ตลอดเวลา',
        });
      }
    },
    [activeAccount.id, activeAccount.accountNumber, activePositions, appendLog, appendNotification, pushToast]
  );

  const closePosition = useCallback(
    (positionId: string) => {
      const target = positions.find((p) => p.id === positionId);
      if (!target) return;
      const netProfit = Number((target.profit + target.swap + target.commission).toFixed(2));
      const newRecord: TradeRecord = {
        id: `tr-man-${Date.now()}`,
        accountId: target.accountId,
        ticket: target.ticket,
        symbol: target.symbol,
        side: target.side,
        lot: target.lot,
        profit: netProfit,
        openTime: `วันนี้ ${target.openTime}`,
        closeTime: `วันนี้ ${formatNowTime().slice(0, 5)}`,
        duration: 'ปิดด้วยตนเอง',
        planName: target.planName,
        closeReason: 'Manual',
      };
      setPositions((prev) => prev.filter((p) => p.id !== positionId));
      setHistory((prev) => [newRecord, ...prev]);
      setAllAccounts((prev) =>
        prev.map((a) =>
          a.id === target.accountId
            ? {
                ...a,
                balance: Number((a.balance + netProfit).toFixed(2)),
                marginUsed: Math.max(0, Number((a.marginUsed - target.lot * 620).toFixed(2))),
              }
            : a
        )
      );
      appendLog(
        'exec',
        `ปิดออเดอร์ ${target.symbol} ${target.side} ${target.lot} Lot ด้วยตนเอง (${netProfit >= 0 ? '+' : ''}$${netProfit.toFixed(2)})`
      );
      appendNotification({
        category: 'trade',
        severity: netProfit >= 0 ? 'success' : 'danger',
        title: `ปิดออเดอร์ ${target.symbol} ด้วยตนเอง`,
        message: `${target.side} ${target.lot} Lot (${target.ticket}) ปิดสถานะเรียบร้อย สุทธิ ${netProfit >= 0 ? '+' : ''}$${netProfit.toFixed(2)}`,
        symbol: target.symbol,
        amount: netProfit,
      });
      pushToast({
        type: netProfit >= 0 ? 'success' : 'warning',
        title: `ปิดออเดอร์ ${target.symbol} สำเร็จ`,
        description: `P/L สุทธิ ${netProfit >= 0 ? '+' : ''}$${netProfit.toFixed(2)}`,
      });
    },
    [positions, appendLog, appendNotification, pushToast]
  );

  const selectPlan = useCallback(
    (planId: string) => {
      if (!activeCustomer.allowedPlanIds.includes(planId)) {
        pushToast({
          type: 'danger',
          title: 'ไม่มีสิทธิ์เข้าถึง Plan นี้',
          description: 'กรุณาติดต่อ Admin เพื่อขอเปิดสิทธิ์การใช้งาน Plan',
        });
        return;
      }
      const nextPlan = MASTER_PLANS.find((p) => p.id === planId);
      if (!nextPlan) return;
      setSelectedPlanId(planId);
      setRiskGuard((prev) => ({
        ...prev,
        fixedLot: nextPlan.defaultLot,
        riskPercentPerTrade: nextPlan.defaultRiskPercent,
        maxOpenOrders: nextPlan.defaultMaxOrders,
      }));
      setHasUnsavedTechnicalChanges(true);
      pushToast({
        type: 'info',
        title: `เลือกแผน "${nextPlan.name}"`,
        description: `โหลดชุด Indicator มาตรฐานจาก ${nextPlan.masterName} แล้ว`,
      });
    },
    [activeCustomer.allowedPlanIds, pushToast]
  );

  const toggleIndicator = useCallback(
    (indicatorId: string) => {
      if (!selectedPlan) return;
      setIndicatorsByPlan((prev) => ({
        ...prev,
        [selectedPlan.id]: (prev[selectedPlan.id] ?? []).map((ind) =>
          ind.id === indicatorId ? { ...ind, enabled: !ind.enabled } : ind
        ),
      }));
      setHasUnsavedTechnicalChanges(true);
    },
    [selectedPlan]
  );

  const updateIndicatorParam = useCallback(
    (indicatorId: string, paramKey: string, value: number) => {
      if (!selectedPlan) return;
      setIndicatorsByPlan((prev) => ({
        ...prev,
        [selectedPlan.id]: (prev[selectedPlan.id] ?? []).map((ind) =>
          ind.id === indicatorId
            ? {
                ...ind,
                params: ind.params.map((p) => (p.key === paramKey ? { ...p, value } : p)),
              }
            : ind
        ),
      }));
      setHasUnsavedTechnicalChanges(true);
    },
    [selectedPlan]
  );

  const resetPlanIndicators = useCallback(() => {
    if (!selectedPlan) return;
    setIndicatorsByPlan((prev) => ({
      ...prev,
      [selectedPlan.id]: selectedPlan.indicators.map((ind) => ({
        ...ind,
        enabled: ind.defaultEnabled,
        params: ind.params.map((p) => ({ ...p, value: p.defaultValue })),
      })),
    }));
    setHasUnsavedTechnicalChanges(true);
    pushToast({
      type: 'info',
      title: 'รีเซ็ตค่า Indicator เป็นค่ามาตรฐาน Master',
      description: `คืนค่าเริ่มต้นของ ${selectedPlan.name} (${selectedPlan.version})`,
    });
  }, [selectedPlan, pushToast]);

  const updateRiskGuard = useCallback((patch: Partial<RiskGuardConfig>) => {
    setRiskGuard((prev) => ({ ...prev, ...patch }));
    setHasUnsavedTechnicalChanges(true);
  }, []);

  const applyTechnicalConfig = useCallback(() => {
    if (!selectedPlan) return;
    setHasUnsavedTechnicalChanges(false);
    const activeCodes = activeIndicators
      .filter((i) => i.enabled)
      .map((i) => i.code)
      .join(', ');
    appendLog('exec', `อัปเดตกลยุทธ์: ${selectedPlan.name} | Active Indicators: ${activeCodes}`);
    appendNotification({
      category: 'system',
      severity: 'info',
      title: `บันทึกกลยุทธ์ "${selectedPlan.name}" แล้ว`,
      message: `ซิงค์ค่า Indicator (${activeCodes}) และกรอบความเสี่ยงไปยัง EA VPS เรียบร้อย`,
    });
    pushToast({
      type: 'success',
      title: 'ซิงค์การตั้งค่ากลยุทธ์ไปยัง EA แล้ว',
      description: `${selectedPlan.name} • Active: ${activeCodes}`,
    });
  }, [activeIndicators, selectedPlan, appendLog, appendNotification, pushToast]);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    pushToast({ type: 'info', title: 'อ่านการแจ้งเตือนทั้งหมดแล้ว' });
  }, [pushToast]);

  const sendTestNotification = useCallback(() => {
    const enabledChannels: string[] = [];
    if (notificationSettings.channels.webPush) enabledChannels.push('Web Push');
    if (notificationSettings.channels.lineNotify) enabledChannels.push('LINE');
    if (notificationSettings.channels.telegram) enabledChannels.push('Telegram');
    if (notificationSettings.channels.email) enabledChannels.push('Email');

    appendNotification({
      category: 'system',
      severity: 'success',
      title: 'ทดสอบระบบแจ้งเตือนสำเร็จ (Test Alert)',
      message:
        enabledChannels.length > 0
          ? `ส่งสัญญาณทดสอบผ่านช่องทาง: ${enabledChannels.join(', ')} เรียบร้อยแล้ว`
          : 'ยังไม่ได้เปิดช่องทางแจ้งเตือนใด ๆ กรุณาเปิดอย่างน้อย 1 ช่องทาง',
    });
    pushToast({
      type: 'success',
      title: 'ส่งการแจ้งเตือนทดสอบแล้ว',
      description: enabledChannels.length > 0 ? enabledChannels.join(' • ') : 'ไม่มีช่องทางที่เปิดไว้',
    });
  }, [notificationSettings.channels, appendNotification, pushToast]);

  const updateNotificationSettings = useCallback(
    (updater: (prev: NotificationSettings) => NotificationSettings) => {
      setNotificationSettings(updater);
    },
    []
  );

  const value: TradingContextValue = {
    authSession,
    isAuthenticated,
    isAdminAccount,
    isAdminPreviewingCustomer,
    login,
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
    registerCustomer,
    toggleCustomerPlanAccess,
    toggleCustomerStatus,
    previewAsCustomer,
    user: activeCustomer,
    updateUser,
    brokers,
    activeBroker,
    brokerCredentials,
    isBrokerConfigured,
    saveBrokerCredentials,
    clearBrokerCredentials,
    testingBrokerId,
    testBrokerConnection,
    switchAccountBroker,
    addBrokerConnection,
    allAccounts,
    accounts,
    activeAccount,
    setActiveAccountId,
    activePositions,
    activeHistory,
    floatingPnl,
    equity,
    freeMargin,
    marginLevel,
    dailyPnl,
    dailyPnlPercent,
    botStatus,
    uptimeSeconds,
    startBot,
    pauseBot,
    stopBot,
    closePosition,
    engineLogs,
    allMasterPlans: MASTER_PLANS,
    plans,
    selectedPlan,
    selectPlan,
    activeIndicators,
    toggleIndicator,
    updateIndicatorParam,
    resetPlanIndicators,
    isPlanCustomized,
    hasUnsavedTechnicalChanges,
    applyTechnicalConfig,
    riskGuard,
    updateRiskGuard,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    sendTestNotification,
    notificationSettings,
    updateNotificationSettings,
    stopModalOpen,
    setStopModalOpen,
    startModalOpen,
    setStartModalOpen,
    toasts,
    dismissToast,
    pushToast,
  };

  return <TradingContext.Provider value={value}>{children}</TradingContext.Provider>;
};

export function useTrading(): TradingContextValue {
  const ctx = useContext(TradingContext);
  if (!ctx) throw new Error('useTrading must be used inside TradingProvider');
  return ctx;
}
