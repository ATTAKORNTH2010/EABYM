export type NavTab = 'dashboard' | 'technical' | 'notifications' | 'profile' | 'admin';

export type UserRole = 'admin' | 'customer';

export type BotStatus = 'running' | 'paused' | 'stopped';

export type RiskLevel = 'low' | 'medium' | 'high';

export type AccountMode = 'real' | 'demo';

export interface UserProfile {
  id: string;
  fullName: string;
  displayName: string;
  email: string;
  phone: string;
  tier: 'Starter' | 'Pro Trader' | 'VIP Institutional';
  kycVerified: boolean;
  joinedDate: string;
  subscriptionExpiry: string;
  lineConnected: boolean;
  lineHandle: string;
  telegramConnected: boolean;
  telegramHandle: string;
  timezone: string;
}

export interface CustomerRecord extends UserProfile {
  password: string;
  status: 'active' | 'suspended';
  allowedPlanIds: string[];
  registeredBy: string;
  notes?: string;
}

export interface AuthSession {
  role: UserRole;
  email: string;
  displayName: string;
  customerId?: string;
  loginAt: string;
}

export interface RegisterCustomerInput {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  tier: UserProfile['tier'];
  subscriptionExpiry: string;
  lineHandle?: string;
  telegramHandle?: string;
  brokerId: string;
  accountNumber: string;
  accountLabel: string;
  accountMode: AccountMode;
  initialBalance: number;
  allowedPlanIds: string[];
  notes?: string;
}

export type SupportedBrokerName = 'Exness' | 'XM' | 'Murrand';

export interface BrokerCredentials {
  brokerName: SupportedBrokerName | '';
  server: string;
  password: string;
  configured: boolean;
  updatedAt?: string;
}

export interface BrokerConnection {
  id: string;
  name: SupportedBrokerName | string;
  shortCode: string;
  platform: 'MT5' | 'MT4' | 'cTrader';
  server: string;
  accountType: 'Raw Spread' | 'Standard' | 'Pro' | 'Zero';
  leverage: string;
  status: 'connected' | 'reconnecting' | 'disconnected';
  latencyMs: number;
  vpsRegion: string;
  lastHeartbeat: string;
  commissionPerLot: number;
  avgSpreadPips: number;
}

export interface TradingAccount {
  id: string;
  customerId: string;
  accountNumber: string;
  label: string;
  mode: AccountMode;
  currency: 'USD' | 'USC';
  brokerId: string;
  balance: number;
  credit: number;
  marginUsed: number;
  dailyStartEquity: number;
  totalDeposits: number;
  totalWithdrawals: number;
  lastSynced: string;
}

export interface OpenPosition {
  id: string;
  accountId: string;
  ticket: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  lot: number;
  swap: number;
  commission: number;
  profit: number;
  openTime: string;
  planName: string;
}

export interface TradeRecord {
  id: string;
  accountId: string;
  ticket: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  lot: number;
  profit: number;
  openTime: string;
  closeTime: string;
  duration: string;
  planName: string;
  closeReason: 'TP' | 'SL' | 'Trailing' | 'Manual' | 'Signal';
}

export interface IndicatorParam {
  key: string;
  label: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  recommendedRange?: [number, number];
}

export interface IndicatorConfig {
  id: string;
  code: string;
  name: string;
  description: string;
  category: 'core' | 'addon';
  enabled: boolean;
  defaultEnabled: boolean;
  params: IndicatorParam[];
}

export interface MasterPlan {
  id: string;
  name: string;
  subtitle: string;
  masterName: string;
  masterBadge: string;
  version: string;
  updatedAt: string;
  riskLevel: RiskLevel;
  symbols: string[];
  timeframe: string;
  style: string;
  monthlyReturnRange: string;
  winRate: number;
  maxDrawdown: number;
  profitFactor: number;
  minCapitalUsd: number;
  activeSubscribers: number;
  description: string;
  defaultLot: number;
  defaultRiskPercent: number;
  defaultMaxOrders: number;
  indicators: IndicatorConfig[];
}

export interface RiskGuardConfig {
  lotMode: 'auto_risk' | 'fixed';
  fixedLot: number;
  riskPercentPerTrade: number;
  maxDailyLossPercent: number;
  maxDrawdownStopPercent: number;
  maxOpenOrders: number;
  sessionFilter: 'all' | 'london_ny' | 'asian_london';
  newsFilterMinutes: number;
}

export type NotificationCategory = 'trade' | 'risk' | 'system' | 'master';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  severity: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  symbol?: string;
  amount?: number;
}

export interface NotificationSettings {
  channels: {
    webPush: boolean;
    lineNotify: boolean;
    telegram: boolean;
    email: boolean;
  };
  events: {
    orderOpened: boolean;
    orderClosed: boolean;
    drawdownWarning: boolean;
    marginLowAlert: boolean;
    connectionLost: boolean;
    masterPlanUpdate: boolean;
    dailySummary: boolean;
  };
  thresholds: {
    drawdownPercent: number;
    marginLevelPercent: number;
    dailySummaryTime: string;
  };
  quietHours: {
    enabled: boolean;
    start: string;
    end: string;
    allowCritical: boolean;
  };
}

export interface EngineLogEntry {
  id: string;
  time: string;
  level: 'info' | 'signal' | 'exec' | 'warn';
  message: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'danger';
  title: string;
  description?: string;
}
