/**
 * What the screens and the server in /server send each other, as JSON.
 * Days are '2026-12-20' and moments are ISO strings: src/format.ts turns them into Thai dates.
 */
import type {
  AccountMode,
  BrokerConnection,
  IndicatorConfig,
  MasterPlan,
  PlanCockpitPreset,
  TradeRecord,
  TradingAccount,
  UserRole,
} from './trading';

export interface SessionUser {
  id: string;
  memberCode: string;
  role: UserRole;
  email: string;
  fullName: string;
  displayName: string;
  /** Signed in with a temporary password. Nothing else is open until they choose their own. */
  mustChangePassword: boolean;
}

export interface Session {
  user: SessionUser | null;
  /** For an Admin */
  admin?: AdminData;
  /** For a customer */
  customer?: CustomerData;
}

// ---------------------------------------------------------------- One customer's own screens

export interface CustomerProfile {
  id: string;
  memberCode: string;
  fullName: string;
  displayName: string;
  email: string;
  phone: string | null;
  /** The package's name */
  tier: string;
  joinedOn: string;
  subscriptionExpiresOn: string;
  timezone: string;
  lineHandle: string | null;
  telegramHandle: string | null;
}

/** The empty fields are not known yet: nobody typed them, and MT4/MT5 is not connected */
export interface Broker {
  id: string;
  name: string;
  shortCode: string;
  platform: BrokerConnection['platform'];
  server: string | null;
  accountType: BrokerConnection['accountType'] | null;
  /** 500 means 1:500 */
  leverage: number | null;
  commissionPerLot: number | null;
  avgSpreadPips: number | null;
}

export interface Account {
  id: string;
  brokerId: string;
  server: string | null;
  accountNumber: string;
  label: string;
  mode: AccountMode;
  currency: TradingAccount['currency'];
  balance: number;
  credit: number;
  marginUsed: number;
  /** Of the open orders, with swap and commission */
  floatingProfit: number;
  /** When MT4/MT5 last reported; empty if it never did */
  syncedAt: string | null;
  connection: BrokerConnection['status'];
  latencyMs: number | null;
  vpsRegion: string | null;
}

export interface ClosedTrade {
  id: string;
  accountId: string;
  ticket: string;
  symbol: string;
  side: TradeRecord['side'];
  lot: number;
  /** With swap and commission */
  profit: number;
  openedAt: string;
  closedAt: string;
  /** Empty for an order opened by hand in MT4/MT5 */
  planName: string | null;
  closeReason: TradeRecord['closeReason'];
}

/** What a customer reads about a plan. Its settings stay with the Admin. */
export type CustomerPlan = Pick<
  MasterPlan,
  | 'id'
  | 'name'
  | 'subtitle'
  | 'masterName'
  | 'version'
  | 'riskLevel'
  | 'symbols'
  | 'timeframe'
  | 'style'
  | 'monthlyReturnRange'
  | 'minCapitalUsd'
  | 'description'
  | 'defaultRiskPercent'
  | 'defaultMaxOrders'
> & {
  /** Only those that are switched on */
  indicators: Pick<IndicatorConfig, 'id' | 'name'>[];
};

export interface CustomerData {
  profile: CustomerProfile;
  /** The plans an Admin granted, as they are now */
  plans: CustomerPlan[];
  /** The shared brokers and the customer's own */
  brokers: Broker[];
  accounts: Account[];
  trades: ClosedTrade[];
}

export interface ProfileChange {
  fullName: string;
  phone: string | null;
  email: string;
  /** Needed for a new email, because it is what they sign in with */
  currentPassword?: string;
}

export interface NewBroker {
  /** The trading account that moves to this broker */
  accountId: string;
  name: string;
  platform: Broker['platform'];
  server: string;
  leverage: number;
}

// ---------------------------------------------------------------- The Admin's screens

export interface CustomerSummary extends CustomerProfile {
  status: 'active' | 'suspended';
  notes: string | null;
  planIds: string[];
  accounts: (Pick<Account, 'id' | 'accountNumber' | 'label' | 'mode' | 'balance'> & {
    brokerName: string;
  })[];
}

export interface PackageTier {
  code: string;
  name: string;
  /** Plans ticked by default for a new customer on this package */
  planIds: string[];
}

export interface AdminData {
  customers: CustomerSummary[];
  plans: MasterPlan[];
  tiers: PackageTier[];
}

export interface NewCustomer {
  fullName: string;
  email: string;
  phone: string | null;
  tierCode: string;
  subscriptionExpiresOn: string;
  lineHandle: string | null;
  telegramHandle: string | null;
  planIds: string[];
  notes: string | null;
}

/** The password is in this answer only: the database keeps no copy that can be read */
export interface NewPassword {
  admin: AdminData;
  customerId: string;
  temporaryPassword: string;
}

/** Without the track record: it has to come from real results, so nobody types it */
export type PlanInput = Omit<
  MasterPlan,
  'id' | 'updatedAt' | 'activeSubscribers' | 'winRate' | 'maxDrawdown' | 'profitFactor' | 'cockpit'
> & { cockpit: PlanCockpitPreset };

export interface SavedPlan {
  admin: AdminData;
  planId: string;
}
