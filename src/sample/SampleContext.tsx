/**
 * The state behind the screens that still run on sample data: everything lives in this browser tab
 * and is gone after a reload. Production does not contain it, see src/main.tsx.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useTrading } from '../context/TradingContext';
import {
  INITIAL_ACCOUNTS,
  INITIAL_BROKERS,
  INITIAL_CUSTOMERS,
  INITIAL_NOTIFICATION_SETTINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_POSITIONS,
  MASTER_PLANS,
} from '../data/mockData';
import { DEFAULT_RISK_GUARD, riskGuardOfPlan } from '../data/riskGuard';
import type {
  BotStatus,
  BrokerConnection,
  BrokerCredentials,
  CustomerRecord,
  IndicatorConfig,
  MasterPlan,
  NavTab,
  NotificationItem,
  NotificationSettings,
  OpenPosition,
  PersonalPlanConfig,
  RiskGuardConfig,
  SupportedBrokerName,
  ToastMessage,
  TradingAccount,
  UserRole,
} from '../types/trading';

interface SampleContextValue {
  // From the real state
  role: UserRole;
  setActiveTab: (tab: NavTab) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;

  // The sample customer and account that stand for the ones on screen
  activeCustomer: CustomerRecord;
  activeAccount: TradingAccount;
  activeBroker: BrokerConnection;
  brokerCredentials: BrokerCredentials;
  isBrokerConfigured: boolean;
  saveBrokerCredentials: (
    brokerName: SupportedBrokerName,
    server: string,
    password: string
  ) => boolean;
  clearBrokerCredentials: () => void;

  // Live Account Metrics
  activePositions: OpenPosition[];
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
  stopModalOpen: boolean;
  setStopModalOpen: (open: boolean) => void;
  startModalOpen: boolean;
  setStartModalOpen: (open: boolean) => void;

  // Technical: Entitled Plans, Personal Plans, Indicators & Risk Guard
  allMasterPlans: MasterPlan[];
  plans: MasterPlan[];
  selectedPlan: MasterPlan | null;
  selectPlan: (planId: string) => void;
  personalPlans: PersonalPlanConfig[];
  activePersonalPlanId: string | null;
  activePersonalPlan: PersonalPlanConfig | null;
  savePersonalPlan: (name: string, note?: string, overwriteId?: string) => PersonalPlanConfig | null;
  loadPersonalPlan: (personalPlanId: string) => void;
  deletePersonalPlan: (personalPlanId: string) => void;
  resetToMasterPlan: () => void;
  activeIndicators: IndicatorConfig[];
  toggleIndicator: (indicatorId: string) => void;
  updateIndicatorParam: (indicatorId: string, paramKey: string, value: number) => void;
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
}

const SampleContext = createContext<SampleContextValue | null>(null);

/** What is on screen for a plan: its own values, or a customer's changes to them */
interface PlanValues {
  indicators: IndicatorConfig[];
  riskGuard: RiskGuardConfig;
  /** Changed since the last sync or save */
  unsaved: boolean;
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

export const SampleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { customer, activeAccount: realAccount, role, setActiveTab, pushToast } = useTrading();

  const [brokers, setBrokers] = useState<BrokerConnection[]>(INITIAL_BROKERS);
  const [credentialsByAccount, setCredentialsByAccount] = useState<
    Record<string, BrokerCredentials>
  >({});
  const [allAccounts, setAllAccounts] = useState<TradingAccount[]>(INITIAL_ACCOUNTS);
  const [positions, setPositions] = useState<OpenPosition[]>(INITIAL_POSITIONS);

  const [botStatus, setBotStatus] = useState<BotStatus>('stopped');
  const [uptimeSeconds, setUptimeSeconds] = useState<number>(0);

  const [selectedPlanId, setSelectedPlanId] = useState<string>(MASTER_PLANS[0].id);
  const [allPersonalPlans, setAllPersonalPlans] = useState<PersonalPlanConfig[]>([]);
  // Both are kept per customer, so customers who share this tab never see each other's changes
  const [personalPlanInUse, setPersonalPlanInUse] = useState<Record<string, string | null>>({});
  // By plan in use (personal or master), then by customer. No entry means the plan's own values.
  const [changedValues, setChangedValues] = useState<
    Record<string, Record<string, PlanValues | undefined>>
  >({});

  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [notificationSettings, setNotificationSettings] =
    useState<NotificationSettings>(INITIAL_NOTIFICATION_SETTINGS);

  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [startModalOpen, setStartModalOpen] = useState(false);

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

  const activeCustomer =
    INITIAL_CUSTOMERS.find((c) => c.id === customer?.profile.memberCode) ?? INITIAL_CUSTOMERS[0];
  const accounts = allAccounts.filter((a) => a.customerId === activeCustomer.id);
  const activeAccount =
    accounts.find((a) => a.accountNumber === realAccount?.accountNumber) ?? accounts[0];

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

  // Plans strictly filtered by Admin permissions granted to the active customer
  const plans = useMemo(
    () => MASTER_PLANS.filter((p) => activeCustomer.allowedPlanIds.includes(p.id)),
    [activeCustomer.allowedPlanIds]
  );

  const personalPlans = useMemo(
    () =>
      allPersonalPlans.filter(
        (pp) =>
          pp.customerId === activeCustomer.id &&
          activeCustomer.allowedPlanIds.includes(pp.basePlanId) &&
          MASTER_PLANS.some((mp) => mp.id === pp.basePlanId)
      ),
    [allPersonalPlans, activeCustomer.id, activeCustomer.allowedPlanIds]
  );

  const activePersonalPlanId = personalPlanInUse[activeCustomer.id] ?? null;
  const setActivePersonalPlanId = useCallback(
    (personalPlanId: string | null) =>
      setPersonalPlanInUse((prev) => ({ ...prev, [activeCustomer.id]: personalPlanId })),
    [activeCustomer.id]
  );

  const activePersonalPlan = useMemo(
    () => personalPlans.find((pp) => pp.id === activePersonalPlanId) ?? null,
    [personalPlans, activePersonalPlanId]
  );

  // A personal plan always runs on the master plan it was saved from
  const selectedPlan = useMemo(() => {
    if (plans.length === 0) return null;
    const planId = activePersonalPlan?.basePlanId ?? selectedPlanId;
    return plans.find((p) => p.id === planId) ?? plans[0];
  }, [plans, selectedPlanId, activePersonalPlan]);

  // Keep selectedPlanId synchronized when switching customer
  useEffect(() => {
    if (plans.length === 0) {
      setBotStatus('stopped');
      return;
    }
    if (selectedPlan && selectedPlan.id !== selectedPlanId) {
      setSelectedPlanId(selectedPlan.id);
    }
  }, [plans, selectedPlan, selectedPlanId]);

  const planInUseId = activePersonalPlan?.id ?? selectedPlan?.id ?? '';

  const planOwnValues = useMemo<PlanValues>(
    () => ({
      indicators: (activePersonalPlan ?? selectedPlan)?.indicators ?? [],
      riskGuard:
        activePersonalPlan?.riskGuard ??
        (selectedPlan ? riskGuardOfPlan(selectedPlan) : DEFAULT_RISK_GUARD),
      unsaved: false,
    }),
    [activePersonalPlan, selectedPlan]
  );

  const valuesOnScreen = changedValues[planInUseId]?.[activeCustomer.id] ?? planOwnValues;
  const {
    indicators: activeIndicators,
    riskGuard,
    unsaved: hasUnsavedTechnicalChanges,
  } = valuesOnScreen;

  // Stores this customer's values for a plan; undefined brings back the plan's own values
  const storeValues = useCallback(
    (planId: string, values: PlanValues | undefined) =>
      setChangedValues((prev) => ({
        ...prev,
        [planId]: { ...prev[planId], [activeCustomer.id]: values },
      })),
    [activeCustomer.id]
  );

  const changeValues = useCallback(
    (change: (now: PlanValues) => Partial<PlanValues>) =>
      setChangedValues((prev) => {
        const now = prev[planInUseId]?.[activeCustomer.id] ?? planOwnValues;
        return {
          ...prev,
          [planInUseId]: {
            ...prev[planInUseId],
            [activeCustomer.id]: { ...now, unsaved: true, ...change(now) },
          },
        };
      }),
    [activeCustomer.id, planInUseId, planOwnValues]
  );

  // Customized: the indicators or the Risk Guard on screen differ from the master plan
  const isPlanCustomized = useMemo(() => {
    if (!selectedPlan) return false;
    const masterRiskGuard = Object.entries(riskGuardOfPlan(selectedPlan));
    if (masterRiskGuard.some(([key, value]) => riskGuard[key as keyof RiskGuardConfig] !== value)) {
      return true;
    }
    return activeIndicators.some((ind) => {
      if (ind.enabled !== ind.defaultEnabled) return true;
      return ind.params.some((p) => p.value !== p.defaultValue);
    });
  }, [activeIndicators, riskGuard, selectedPlan]);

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
    [activeAccount.id, activeAccount.accountNumber, appendNotification, pushToast]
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
    appendNotification,
    pushToast,
  ]);

  const pauseBot = useCallback(() => {
    setBotStatus('paused');
    setStopModalOpen(false);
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
  }, [appendNotification, pushToast]);

  const stopBot = useCallback(
    (closeAllPositions: boolean) => {
      setBotStatus('stopped');
      setUptimeSeconds(0);
      setStopModalOpen(false);

      if (closeAllPositions && activePositions.length > 0) {
        const closed = activePositions.length;
        const realized = Number(floatingPnl.toFixed(2));
        setPositions((prev) => prev.filter((p) => p.accountId !== activeAccount.id));
        setAllAccounts((prev) =>
          prev.map((a) =>
            a.id === activeAccount.id
              ? { ...a, balance: Number((a.balance + realized).toFixed(2)), marginUsed: 0 }
              : a
          )
        );

        appendNotification({
          category: 'risk',
          severity: 'danger',
          title: `หยุดบอทและปิด ${closed} ออเดอร์ทั้งหมด`,
          message: `ปิดทุกสถานะในบัญชี #${activeAccount.accountNumber} เรียบร้อย ผลรวมสุทธิ ${realized >= 0 ? '+' : ''}$${realized.toFixed(2)}`,
          amount: realized,
        });
        pushToast({
          type: 'danger',
          title: 'หยุดบอทและปิดทุกออเดอร์แล้ว',
          description: `ปิด ${closed} ออเดอร์ • ผลลัพธ์ ${realized >= 0 ? '+' : ''}$${realized.toFixed(2)}`,
        });
      } else {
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
    [
      activeAccount.id,
      activeAccount.accountNumber,
      activePositions.length,
      floatingPnl,
      appendNotification,
      pushToast,
    ]
  );

  const closePosition = useCallback(
    (positionId: string) => {
      const target = positions.find((p) => p.id === positionId);
      if (!target) return;
      const netProfit = Number((target.profit + target.swap + target.commission).toFixed(2));
      setPositions((prev) => prev.filter((p) => p.id !== positionId));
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
    [positions, appendNotification, pushToast]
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
      // Tapping the card already in use must not throw away the customer's changes
      if (planId === selectedPlan?.id && !activePersonalPlan) return;
      setSelectedPlanId(planId);
      setActivePersonalPlanId(null);
      storeValues(planId, undefined);
      pushToast({
        type: 'info',
        title: `เลือกแผน "${nextPlan.name}"`,
        description: `โหลดชุด Indicator มาตรฐานจาก ${nextPlan.masterName} แล้ว`,
      });
    },
    [
      activeCustomer.allowedPlanIds,
      selectedPlan,
      activePersonalPlan,
      setActivePersonalPlanId,
      storeValues,
      pushToast,
    ]
  );

  // User: Save / Load / Delete Personal Plan & Reset back to Master Plan
  const savePersonalPlan = useCallback(
    (name: string, note?: string, overwriteId?: string): PersonalPlanConfig | null => {
      if (!selectedPlan) return null;
      const cleanName = name.trim() || `${selectedPlan.name} (ส่วนตัว)`;
      const clonedIndicators = activeIndicators.map((ind) => ({
        ...ind,
        params: ind.params.map((p) => ({ ...p })),
      }));
      const clonedRisk = { ...riskGuard };

      if (overwriteId) {
        let updatedRecord: PersonalPlanConfig | null = null;
        setAllPersonalPlans((prev) =>
          prev.map((pp) => {
            if (pp.id !== overwriteId) return pp;
            updatedRecord = {
              ...pp,
              name: cleanName,
              note: note?.trim() || undefined,
              savedAt: formatShortTime(),
              indicators: clonedIndicators,
              riskGuard: clonedRisk,
            };
            return updatedRecord;
          })
        );
        setActivePersonalPlanId(overwriteId);
        storeValues(overwriteId, undefined);
        pushToast({
          type: 'success',
          title: `อัปเดต Plan ส่วนตัว "${cleanName}" แล้ว`,
          description: `บันทึกค่า Indicator และ Risk Guard ส่วนตัวเรียบร้อย`,
        });
        return updatedRecord;
      }

      const created: PersonalPlanConfig = {
        id: `pp-${Date.now().toString(36)}`,
        customerId: activeCustomer.id,
        basePlanId: selectedPlan.id,
        basePlanName: selectedPlan.name,
        basePlanVersion: selectedPlan.version,
        name: cleanName,
        note: note?.trim() || undefined,
        savedAt: formatShortTime(),
        indicators: clonedIndicators,
        riskGuard: clonedRisk,
      };

      setAllPersonalPlans((prev) => [created, ...prev]);
      setActivePersonalPlanId(created.id);
      // The changes now live in the new personal plan, not in the plan they were made on
      storeValues(planInUseId, undefined);
      appendNotification({
        category: 'system',
        severity: 'success',
        title: `บันทึก Plan ส่วนตัว: ${created.name}`,
        message: `อ้างอิงจาก ${selectedPlan.name} (${selectedPlan.version}) — สามารถสลับใช้งานหรือ Reset กลับค่า Master ได้ตลอดเวลา`,
      });
      pushToast({
        type: 'success',
        title: `บันทึกเป็น Plan ส่วนตัวแล้ว`,
        description: `"${created.name}" พร้อมใช้งานและสลับกลับค่า Master ได้ตลอดเวลา`,
      });
      return created;
    },
    [
      selectedPlan,
      planInUseId,
      activeIndicators,
      riskGuard,
      activeCustomer.id,
      setActivePersonalPlanId,
      storeValues,
      appendNotification,
      pushToast,
    ]
  );

  const loadPersonalPlan = useCallback(
    (personalPlanId: string) => {
      const target = allPersonalPlans.find((pp) => pp.id === personalPlanId);
      if (!target) return;
      if (!activeCustomer.allowedPlanIds.includes(target.basePlanId)) {
        pushToast({
          type: 'danger',
          title: 'ไม่มีสิทธิ์ใช้งาน Plan ต้นฉบับแล้ว',
          description: 'Admin ได้ยกเลิกสิทธิ์ของ Master Plan ต้นทาง',
        });
        return;
      }
      setSelectedPlanId(target.basePlanId);
      setActivePersonalPlanId(target.id);
      storeValues(target.id, undefined);
      pushToast({
        type: 'info',
        title: `โหลด Plan ส่วนตัว "${target.name}"`,
        description: `อ้างอิงจาก ${target.basePlanName}`,
      });
    },
    [
      allPersonalPlans,
      activeCustomer.allowedPlanIds,
      setActivePersonalPlanId,
      storeValues,
      pushToast,
    ]
  );

  const deletePersonalPlan = useCallback(
    (personalPlanId: string) => {
      const target = allPersonalPlans.find((pp) => pp.id === personalPlanId);
      if (!target) return;
      setAllPersonalPlans((prev) => prev.filter((pp) => pp.id !== personalPlanId));
      if (activePersonalPlanId === personalPlanId) {
        // Its values stay on screen, now as changes on top of the master plan
        storeValues(target.basePlanId, valuesOnScreen);
        setActivePersonalPlanId(null);
      }
      pushToast({
        type: 'warning',
        title: `ลบ Plan ส่วนตัว "${target.name}" แล้ว`,
      });
    },
    [
      allPersonalPlans,
      activePersonalPlanId,
      valuesOnScreen,
      setActivePersonalPlanId,
      storeValues,
      pushToast,
    ]
  );

  const resetToMasterPlan = useCallback(() => {
    if (!selectedPlan) return;
    storeValues(selectedPlan.id, undefined);
    setActivePersonalPlanId(null);
    pushToast({
      type: 'info',
      title: 'Reset กลับเป็นค่า Master Plan แล้ว',
      description: `คืนค่า Indicator และ Risk Guard เริ่มต้นของ ${selectedPlan.name} (${selectedPlan.version})`,
    });
  }, [selectedPlan, setActivePersonalPlanId, storeValues, pushToast]);

  const toggleIndicator = useCallback(
    (indicatorId: string) => {
      if (!selectedPlan) return;
      changeValues((now) => ({
        indicators: now.indicators.map((ind) =>
          ind.id === indicatorId ? { ...ind, enabled: !ind.enabled } : ind
        ),
      }));
    },
    [selectedPlan, changeValues]
  );

  const updateIndicatorParam = useCallback(
    (indicatorId: string, paramKey: string, value: number) => {
      if (!selectedPlan) return;
      changeValues((now) => ({
        indicators: now.indicators.map((ind) =>
          ind.id === indicatorId
            ? {
                ...ind,
                params: ind.params.map((p) => (p.key === paramKey ? { ...p, value } : p)),
              }
            : ind
        ),
      }));
    },
    [selectedPlan, changeValues]
  );

  const updateRiskGuard = useCallback(
    (patch: Partial<RiskGuardConfig>) =>
      changeValues((now) => ({ riskGuard: { ...now.riskGuard, ...patch } })),
    [changeValues]
  );

  const applyTechnicalConfig = useCallback(() => {
    if (!selectedPlan) return;
    changeValues(() => ({ unsaved: false }));
    const activeCodes = activeIndicators
      .filter((i) => i.enabled)
      .map((i) => i.code)
      .join(', ');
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
  }, [activeIndicators, selectedPlan, changeValues, appendNotification, pushToast]);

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

  const value: SampleContextValue = {
    role,
    setActiveTab,
    pushToast,
    activeCustomer,
    activeAccount,
    activeBroker,
    brokerCredentials,
    isBrokerConfigured,
    saveBrokerCredentials,
    clearBrokerCredentials,
    activePositions,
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
    stopModalOpen,
    setStopModalOpen,
    startModalOpen,
    setStartModalOpen,
    allMasterPlans: MASTER_PLANS,
    plans,
    selectedPlan,
    selectPlan,
    personalPlans,
    activePersonalPlanId,
    activePersonalPlan,
    savePersonalPlan,
    loadPersonalPlan,
    deletePersonalPlan,
    resetToMasterPlan,
    activeIndicators,
    toggleIndicator,
    updateIndicatorParam,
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
  };

  return <SampleContext.Provider value={value}>{children}</SampleContext.Provider>;
};

export function useSample(): SampleContextValue {
  const ctx = useContext(SampleContext);
  if (!ctx) throw new Error('useSample must be used inside SampleProvider');
  return ctx;
}
