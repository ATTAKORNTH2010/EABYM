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
  SessionFilter,
  TradeRecord,
  TradingAccount,
  TriggerCode,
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

// ---------------------------------------------------------------- Asking for an account

/** What someone without an account fills in. The Admin adds the rest: see Approval. */
export interface NewSignUp
  extends Pick<
    NewCustomer,
    'fullName' | 'email' | 'phone' | 'tierCode' | 'lineHandle' | 'telegramHandle'
  > {
  /** The one they sign in with once an Admin approves */
  password: string;
}

export interface SignUpChoices {
  tiers: Pick<PackageTier, 'code' | 'name'>[];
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

/** The empty fields are not known yet: nobody typed them */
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
  /** The broker's own words, e.g. Standard. Empty if it does not report them. */
  accountType: string | null;
  leverage: string | null;
  balance: number;
  credit: number;
  equity: number;
  marginUsed: number;
  /** What closing every open order now would add to the balance */
  floatingProfit: number;
  /** When the broker last reported; empty if it never did */
  syncedAt: string | null;
  /** reconnecting: the last attempt failed, but the next one may work */
  connection: BrokerConnection['status'];
  /** Why the last attempt failed, in Thai */
  problem: string | null;
  latencyMs: number | null;
  vpsRegion: string | null;
  /** The one it runs on, or ran on last. Empty while its owner has no plan. */
  planId: string | null;
  /** The markets of the last start. Empty before the first. */
  session: SessionFilter | null;
  /** Empty after a stop by hand. A plan that has stopped by itself is still here. */
  run: PlanRun | null;
}

/** A plan that was started on an account */
export interface PlanRun {
  startedAt: string;
  /** When its market closes. It stops by itself then. */
  endsAt: string;
  /** As it was at the start */
  plan: Pick<MasterPlan, 'name' | 'version' | 'symbols' | 'timeframe'>;
  /** The plan was changed since. The next start takes over the new values. */
  hasNewerValues: boolean;
  /** When a bar was last checked, since the start */
  checkedAt: string | null;
  /** What the check came up against, in Thai */
  checkNote: string | null;
}

/** What a running plan found on a bar when it had just closed */
export interface PlanSignal {
  id: string;
  accountId: string;
  planName: string;
  symbol: string;
  timeframe: string;
  barClosedAt: string;
  checkedAt: string;
  side: TradeRecord['side'];
  /** ready: it could be an order. filtered: a filter disagrees. blocked: anything else is wrong. */
  outcome: 'ready' | 'filtered' | 'blocked';
  /** Why it is not an order, in Thai */
  reason: string | null;
  /** What the trigger saw, then every filter */
  readings: { code: string; passed: boolean; note: string }[];
  /** The order it could be. Empty unless it is ready. */
  lot: number | null;
  entryPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  /** At the stop loss and at the take profit, in the currency of the account */
  loss: number | null;
  gain: number | null;
}

export interface OpenOrder {
  id: string;
  accountId: string;
  ticket: string;
  symbol: string;
  side: TradeRecord['side'];
  lot: number;
  openPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  /** What closing it now would add to the balance. Empty if there is no price to work it out with. */
  profit: number | null;
  openedAt: string;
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
  /** Empty if it was opened before the history the broker keeps */
  openedAt: string | null;
  closedAt: string;
  /** Empty for an order opened by hand at the broker */
  planName: string | null;
  closeReason: TradeRecord['closeReason'];
}

/** What a customer reads about a plan. The rest of its settings stays with the Admin. */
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
  | 'situation'
  | 'defaultRiskPercent'
  | 'defaultMaxOrders'
> & {
  /** Only those that are switched on */
  indicators: Pick<IndicatorConfig, 'id' | 'code' | 'name'>[];
  /** The one of them that opens orders. The others only have to agree. */
  trigger: TriggerCode | null;
  minRewardRisk: number;
  /** Why it cannot be started, in Thai */
  cannotRun: string | null;
};

export interface CustomerData {
  profile: CustomerProfile;
  /** The plans an Admin granted, as they are now */
  plans: CustomerPlan[];
  /** The shared brokers and the customer's own */
  brokers: Broker[];
  accounts: Account[];
  openOrders: OpenOrder[];
  trades: ClosedTrade[];
  /** The latest ones */
  signals: PlanSignal[];
}

export interface ProfileChange {
  fullName: string;
  phone: string | null;
  email: string;
  /** Needed for a new email, because it is what they sign in with */
  currentPassword?: string;
}

/** For an account on Exness's own platform. A key that was entered before is replaced. */
export interface NewApiKey {
  accountNumber: string;
  /** The half that names the key, e.g. exnsk-... */
  apiKeyId: string;
  /** The half that signs. The server keeps it encrypted and never sends it back. */
  privateKey: string;
}

/** For the Start button */
export interface PlanChoice {
  planId: string;
  /** It starts while these are open, and stops when they close */
  session: SessionFilter;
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
  accounts: (Pick<Account, 'id' | 'accountNumber' | 'label' | 'mode' | 'currency' | 'balance'> & {
    brokerName: string;
  })[];
}

export interface PackageTier {
  code: string;
  name: string;
  /** Plans ticked by default for a new customer on this package */
  planIds: string[];
}

/** Someone who asked for an account and waits for the Admin's answer */
export interface SignUp extends Omit<NewSignUp, 'password'> {
  id: string;
  sentAt: string;
}

/** What the Admin decides. The package can be another than the one asked for. */
export type Approval = Pick<
  NewCustomer,
  'tierCode' | 'subscriptionExpiresOn' | 'planIds' | 'notes'
>;

export interface AdminData {
  /** Who waits longest comes first */
  signUps: SignUp[];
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
