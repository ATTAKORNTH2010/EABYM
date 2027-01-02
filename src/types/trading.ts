export type NavTab =
  | 'dashboard'
  | 'technical'
  | 'notifications'
  | 'trade'
  | 'profile'
  | 'admin'
  | 'cockpit';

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
  /** 'API' is Exness's own platform, which the server reads directly */
  platform: 'MT5' | 'MT4' | 'cTrader' | 'API';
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
  /** 'USD', 'USC' for cents, or another code of three letters */
  currency: string;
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
  closeReason: 'TP' | 'SL' | 'Trailing' | 'Manual' | 'Signal' | 'Stop Out';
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

export type MtfProfile = 'standard' | 'scalping' | 'swing';

export type SlRule = 'invalidation_atr' | 'swing_hl' | 'opposite_range' | 'atr_multiple';

export type FlatByRule = 'none' | 'pre_daily_break' | 'pre_rollover' | 'friday_close';

/** The codes of the indicators that can open an order */
export type TriggerCode =
  | 'CANDLE'
  | 'PA_MTF'
  | 'SR_ZONE'
  | 'ORB'
  | 'EMA'
  | 'MACD'
  | 'RSI'
  | 'STOCH'
  | 'BB';

export interface CandlestickRuleConfig {
  patterns: string[];
  confirmBars: number;
  minRangeAtr: number;
  shadowBodyMult: number;
  shadowRangePct: number;
  penetrationPct: number;
  gapTolAtr: number;
  volMult: number;
  trendEmaPeriod: number;
  trendMinAtr: number;
  slBufferAtr: number;
  minConfidenceScore: number;
}

export interface PriceActionRuleConfig {
  mtfProfile: MtfProfile;
  mtfBuyMin: number;
  mtfSellMax: number;
  swingStrength: number;
  swingMinAtr: number;
  structureEqualAtr: number;
  bosBufferAtr: number;
  triggerWindowBars: number;
  srLookback: number;
  zoneWidthAtr: number;
  minTouches: number;
  nearZoneAtr: number;
  pinBarEnabled: boolean;
  pinNoseBars: number;
  engulfingAtZoneEnabled: boolean;
  insideBarEnabled: boolean;
  insideBarStrict: boolean;
  rangeMode: boolean;
}

export interface DayTraderGateConfig {
  /** The take profit is this many times as far away as the stop loss */
  minRewardRisk: number;
  slRule: SlRule;
  trailingOnlyReduceRisk: boolean;
  rejectMinLotOversize: boolean;
  maxSpreadX: number;
  minStopSpreadX: number;
  maxTradesPerDay: number;
  oncePerSession: boolean;
  closedBarOnly: boolean;
  flatBy: FlatByRule;
}

export interface PlanCockpitPreset {
  candlestick: CandlestickRuleConfig;
  priceAction: PriceActionRuleConfig;
  dayTraderGate: DayTraderGateConfig;
  /** The indicator that opens orders. Older plans have none, and cannot trade until an Admin picks one. */
  trigger?: TriggerCode;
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
  /** Track record. Empty until there are real results to show. */
  winRate: number | null;
  maxDrawdown: number | null;
  profitFactor: number | null;
  minCapitalUsd: number;
  activeSubscribers: number;
  /** What it is: when it opens an order, and where the stop loss and the take profit go */
  description: string;
  /** The market it is for, and when to leave it alone. Empty until an Admin writes it. */
  situation: string | null;
  defaultLot: number;
  defaultRiskPercent: number;
  defaultMaxOrders: number;
  indicators: IndicatorConfig[];
  cockpit?: PlanCockpitPreset;
}

export interface PersonalPlanConfig {
  id: string;
  customerId: string;
  basePlanId: string;
  basePlanName: string;
  basePlanVersion: string;
  name: string;
  note?: string;
  savedAt: string;
  indicators: IndicatorConfig[];
  riskGuard: RiskGuardConfig;
}

/** The markets that a plan runs with: it starts while they are open, and stops when they close */
export type SessionFilter =
  | 'all'
  | 'asian'
  | 'london'
  | 'new_york'
  | 'asian_london'
  | 'london_ny';

export interface RiskGuardConfig {
  lotMode: 'auto_risk' | 'fixed';
  fixedLot: number;
  riskPercentPerTrade: number;
  maxDailyLossPercent: number;
  maxDrawdownStopPercent: number;
  maxOpenOrders: number;
  maxTradesPerDay: number;
  minRewardRisk: number;
  maxSpreadX: number;
  sessionFilter: SessionFilter;
  newsFilterMinutes: number;
  flatBy: FlatByRule;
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
