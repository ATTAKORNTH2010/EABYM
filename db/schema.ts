/**
 * The 22 tables behind the app. docs/database.md says which screen uses which table.
 * What a customer may read or change is set in migrations/0002_customer_access.sql and the later
 * files called _access.
 *
 * After a change here: npm run db:generate, then npm run db:test.
 */
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  json,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { IndicatorConfig, PlanCockpitPreset } from '../src/types/trading';

// ---------------------------------------------------------------- Column types

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
const id = () => uuid().primaryKey().default(sql`uuidv7()`);
const moment = () => timestamp({ withTimezone: true });
const createdAt = () => moment().notNull().defaultNow();
const money = () => numeric({ precision: 18, scale: 2, mode: 'number' });
const price = () => numeric({ precision: 18, scale: 6, mode: 'number' });
const lots = () => numeric({ precision: 10, scale: 3, mode: 'number' });
/** Percentages, multiples and other small numbers */
const ratio = () => numeric({ precision: 7, scale: 2, mode: 'number' });

// Plan settings are kept as json, not jsonb: jsonb reorders the keys, and the HASH shown in the
// Cockpit (computePlanConfigHash) depends on their order.
const indicatorList = () => json().$type<IndicatorConfig[]>();

export const userRole = pgEnum('user_role', ['admin', 'customer']);
export const customerStatus = pgEnum('customer_status', ['active', 'suspended']);
export const accountMode = pgEnum('account_mode', ['real', 'demo']);
/** 'API' is Exness's own platform, read through the Exness Trader API: see server/exness.ts */
export const tradingPlatform = pgEnum('trading_platform', ['MT5', 'MT4', 'cTrader', 'API']);
export const brokerAccountType = pgEnum('broker_account_type', [
  'Raw Spread',
  'Standard',
  'Pro',
  'Zero',
]);
export const connectionStatus = pgEnum('connection_status', [
  'connected',
  'reconnecting',
  'disconnected',
]);
export const riskLevel = pgEnum('risk_level', ['low', 'medium', 'high']);
export const lotMode = pgEnum('lot_mode', ['auto_risk', 'fixed']);
export const sessionFilter = pgEnum('session_filter', [
  'all',
  'london_ny',
  'asian_london',
  'asian',
  'london',
  'new_york',
]);
export const flatByRule = pgEnum('flat_by_rule', [
  'none',
  'pre_daily_break',
  'pre_rollover',
  'friday_close',
]);
export const botStatus = pgEnum('bot_status', ['running', 'paused', 'stopped']);
export const eaCommandType = pgEnum('ea_command_type', [
  'start',
  'pause',
  'stop',
  'stop_and_close_all',
  'close_position',
  'sync_config',
  'test_connection',
]);
export const eaCommandStatus = pgEnum('ea_command_status', ['pending', 'done', 'failed']);
export const logLevel = pgEnum('log_level', ['info', 'signal', 'exec', 'warn']);
export const orderSide = pgEnum('order_side', ['BUY', 'SELL']);
export const signalOutcome = pgEnum('signal_outcome', ['ready', 'filtered', 'blocked']);
export const closeReason = pgEnum('close_reason', [
  'TP',
  'SL',
  'Trailing',
  'Manual',
  'Signal',
  'Stop Out',
]);
export const notificationCategory = pgEnum('notification_category', [
  'trade',
  'risk',
  'system',
  'master',
]);
export const notificationSeverity = pgEnum('notification_severity', [
  'info',
  'success',
  'warning',
  'danger',
]);

const riskGuardColumns = () => ({
  lotMode: lotMode().notNull(),
  fixedLot: ratio().notNull(),
  riskPercentPerTrade: ratio().notNull(),
  maxDailyLossPercent: ratio().notNull(),
  maxDrawdownStopPercent: ratio().notNull(),
  maxOpenOrders: smallint().notNull(),
  maxTradesPerDay: smallint().notNull(),
  minRewardRisk: ratio().notNull(),
  maxSpreadX: ratio().notNull(),
  sessionFilter: sessionFilter().notNull(),
  newsFilterMinutes: smallint().notNull(),
  flatBy: flatByRule().notNull(),
});

/** Same limits as the Risk Guard controls on screen, so no bug can store or send a riskier value */
const riskGuardLimits = (
  table: string,
  t: Record<keyof ReturnType<typeof riskGuardColumns>, AnyPgColumn>
) => [
  check(`${table}_fixed_lot_limit`, sql`${t.fixedLot} between 0.01 and 1`),
  check(`${table}_risk_percent_limit`, sql`${t.riskPercentPerTrade} between 0.5 and 5`),
  check(`${table}_daily_loss_limit`, sql`${t.maxDailyLossPercent} between 1 and 12`),
  check(`${table}_drawdown_stop_limit`, sql`${t.maxDrawdownStopPercent} between 1 and 100`),
  check(`${table}_open_orders_limit`, sql`${t.maxOpenOrders} between 1 and 10`),
  check(`${table}_trades_per_day_limit`, sql`${t.maxTradesPerDay} between 1 and 20`),
  check(`${table}_reward_risk_limit`, sql`${t.minRewardRisk} between 1 and 5`),
  check(`${table}_spread_limit`, sql`${t.maxSpreadX} between 1.5 and 4`),
  check(`${table}_news_filter_choice`, sql`${t.newsFilterMinutes} in (0, 15, 30, 60)`),
];

// ---------------------------------------------------------------- People and sign-in

export const users = pgTable(
  'users',
  {
    id: id(),
    /** Shown on screen and accepted at sign-in, e.g. EABYM-88421 */
    memberCode: text().notNull().unique('users_member_code_unique'),
    role: userRole().notNull(),
    email: text().notNull(),
    fullName: text().notNull(),
    displayName: text().notNull(),
    /** From hashPassword() in password.ts */
    passwordHash: text().notNull(),
    mustChangePassword: boolean().notNull().default(true),
    failedLoginCount: smallint().notNull().default(0),
    lockedUntil: moment(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('users_email_unique').on(sql`lower(${t.email})`),
    check('users_member_code_upper', sql`${t.memberCode} = upper(${t.memberCode})`),
    check('users_password_is_hashed', sql`${t.passwordHash} like '$scrypt$%'`),
  ]
);

export const sessions = pgTable(
  'sessions',
  {
    /** SHA-256 of the token in the browser's cookie, so a copy of this table signs nobody in */
    tokenHash: bytea().primaryKey(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    expiresAt: moment().notNull(),
  },
  (t) => [
    index('sessions_user_idx').on(t.userId),
    check('sessions_token_is_hashed', sql`octet_length(${t.tokenHash}) = 32`),
  ]
);

export const packageTiers = pgTable('package_tiers', {
  code: text().primaryKey(),
  name: text().notNull().unique(),
  sortOrder: smallint().notNull(),
});

export const customers = pgTable(
  'customers',
  {
    userId: uuid()
      .primaryKey()
      .references(() => users.id),
    packageTierCode: text()
      .notNull()
      .references(() => packageTiers.code),
    status: customerStatus().notNull().default('active'),
    subscriptionExpiresOn: date().notNull(),
    joinedOn: date()
      .notNull()
      .default(sql`(now() at time zone 'Asia/Bangkok')::date`),
    phone: text(),
    timezone: text().notNull().default('Asia/Bangkok'),
    lineHandle: text(),
    telegramHandle: text(),
    registeredBy: uuid().references(() => users.id),
    /** Written by the Admin, hidden from the customer */
    notes: text(),
  },
  (t) => [index('customers_package_tier_idx').on(t.packageTierCode)]
);

/**
 * People who asked for an account themselves. Until an Admin approves they are not in users, so
 * they cannot sign in and no rule about customers has to look out for them. Either answer removes
 * the row.
 */
export const signUps = pgTable(
  'sign_ups',
  {
    id: id(),
    fullName: text().notNull(),
    email: text().notNull(),
    phone: text(),
    lineHandle: text(),
    telegramHandle: text(),
    /** The package they asked for. The Admin decides. */
    packageTierCode: text()
      .notNull()
      .references(() => packageTiers.code),
    /** Of the password they chose, which becomes that of their account */
    passwordHash: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('sign_ups_email_unique').on(sql`lower(${t.email})`),
    check('sign_ups_password_is_hashed', sql`${t.passwordHash} like '$scrypt$%'`),
  ]
);

// ---------------------------------------------------------------- Plans

/** Deleting a plan sets archivedAt: trades and synced configs still point at its versions */
export const masterPlans = pgTable('master_plans', {
  id: id(),
  createdAt: createdAt(),
  archivedAt: moment(),
});

/** One row per save in the Cockpit. The highest revision is the live one; rows never change. */
export const masterPlanVersions = pgTable(
  'master_plan_versions',
  {
    id: id(),
    masterPlanId: uuid()
      .notNull()
      .references(() => masterPlans.id),
    revision: integer().notNull(),
    name: text().notNull(),
    /** Typed by the Admin, e.g. v3.4 */
    versionLabel: text().notNull(),
    subtitle: text().notNull(),
    description: text().notNull(),
    /** The market it is for. Plans from before there was a place for it have none. */
    situation: text(),
    masterName: text().notNull(),
    masterBadge: text().notNull(),
    style: text().notNull(),
    symbols: text().array().notNull(),
    timeframe: text().notNull(),
    riskLevel: riskLevel().notNull(),
    minCapitalUsd: money().notNull(),
    monthlyReturnRange: text().notNull(),
    /** Track record. Empty until there are real results to show */
    winRate: ratio(),
    maxDrawdown: ratio(),
    profitFactor: ratio(),
    defaultLot: ratio().notNull(),
    defaultRiskPercent: ratio().notNull(),
    defaultMaxOrders: smallint().notNull(),
    indicators: indicatorList().notNull(),
    cockpit: json().$type<PlanCockpitPreset>().notNull(),
    /** computePlanConfigHash() of this row */
    configHash: text().notNull(),
    createdBy: uuid().references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    unique('master_plan_versions_revision_unique').on(t.masterPlanId, t.revision),
    check('master_plan_versions_has_symbol', sql`cardinality(${t.symbols}) > 0`),
    check('master_plan_versions_has_indicator', sql`json_array_length(${t.indicators}) > 0`),
    check('master_plan_versions_min_capital', sql`${t.minCapitalUsd} >= 0`),
    check('master_plan_versions_lot_limit', sql`${t.defaultLot} between 0.01 and 1`),
    check('master_plan_versions_risk_limit', sql`${t.defaultRiskPercent} between 0.5 and 5`),
    check('master_plan_versions_orders_limit', sql`${t.defaultMaxOrders} between 1 and 10`),
  ]
);

/** Plans ticked by default when a customer is registered on a package */
export const packageTierPlans = pgTable(
  'package_tier_plans',
  {
    packageTierCode: text()
      .notNull()
      .references(() => packageTiers.code),
    masterPlanId: uuid()
      .notNull()
      .references(() => masterPlans.id),
  },
  (t) => [primaryKey({ columns: [t.packageTierCode, t.masterPlanId] })]
);

export const customerPlanGrants = pgTable(
  'customer_plan_grants',
  {
    customerId: uuid()
      .notNull()
      .references(() => customers.userId),
    masterPlanId: uuid()
      .notNull()
      .references(() => masterPlans.id),
    grantedBy: uuid().references(() => users.id),
    grantedAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.customerId, t.masterPlanId] }),
    index('customer_plan_grants_plan_idx').on(t.masterPlanId),
  ]
);

export const personalPlans = pgTable(
  'personal_plans',
  {
    id: id(),
    customerId: uuid()
      .notNull()
      .references(() => customers.userId),
    /** The exact version of the master plan it was saved from */
    baseVersionId: uuid()
      .notNull()
      .references(() => masterPlanVersions.id),
    name: text().notNull(),
    note: text(),
    indicators: indicatorList().notNull(),
    ...riskGuardColumns(),
    savedAt: createdAt(),
  },
  (t) => [
    index('personal_plans_customer_idx').on(t.customerId),
    ...riskGuardLimits('personal_plans', t),
  ]
);

// ---------------------------------------------------------------- Brokers and trading accounts

export const brokers = pgTable(
  'brokers',
  {
    id: id(),
    /** Empty for the brokers offered to everyone; set when a customer adds their own */
    ownerCustomerId: uuid().references(() => customers.userId),
    name: text().notNull(),
    shortCode: text().notNull(),
    platform: tradingPlatform().notNull(),
    server: text(),
    accountType: brokerAccountType(),
    /** 500 means 1:500 */
    leverage: integer(),
    commissionPerLot: money(),
    avgSpreadPips: ratio(),
    createdAt: createdAt(),
  },
  (t) => [
    index('brokers_owner_idx').on(t.ownerCustomerId),
    uniqueIndex('brokers_shared_unique')
      .on(t.name, t.platform)
      .where(sql`${t.ownerCustomerId} is null`),
    check('brokers_leverage_positive', sql`${t.leverage} > 0`),
  ]
);

/** Balances are as last reported by the broker. Free margin and margin level are calculated. */
export const tradingAccounts = pgTable(
  'trading_accounts',
  {
    id: id(),
    customerId: uuid()
      .notNull()
      .references(() => customers.userId),
    brokerId: uuid()
      .notNull()
      .references(() => brokers.id),
    /** Empty until the broker connection is filled in */
    server: text(),
    accountNumber: text().notNull(),
    label: text().notNull(),
    mode: accountMode().notNull(),
    currency: text().notNull().default('USD'),
    /** The broker's own words, e.g. Standard. Empty if it does not report them. */
    accountType: text(),
    leverage: text(),
    balance: money().notNull().default(0),
    /** Empty if the broker does not report it: then it is calculated from the open orders */
    equity: money(),
    credit: money().notNull().default(0),
    marginUsed: money().notNull().default(0),
    dailyStartEquity: money().notNull().default(0),
    totalDeposits: money().notNull().default(0),
    totalWithdrawals: money().notNull().default(0),
    syncedAt: moment(),
    createdAt: createdAt(),
  },
  (t) => [
    index('trading_accounts_customer_idx').on(t.customerId),
    // One account at a broker belongs to one customer
    unique('trading_accounts_number_unique').on(t.brokerId, t.accountNumber, t.mode),
    check('trading_accounts_currency_code', sql`${t.currency} ~ '^[A-Z]{3}$'`),
  ]
);

export const brokerConnections = pgTable(
  'broker_connections',
  {
    tradingAccountId: uuid()
      .primaryKey()
      .references(() => tradingAccounts.id),
    /** The public half of an API key, which names it. Empty for MT4/MT5. */
    apiKeyId: text(),
    // The private half of the API key, or the MT4/MT5 password, encrypted by server/secrets.ts
    passwordCiphertext: bytea(),
    passwordIv: bytea(),
    passwordTag: bytea(),
    passwordKeyVersion: smallint(),
    passwordSavedAt: moment(),
    /** The host at Exness that serves this account. Looked up again when it is empty. */
    accessPoint: text(),
    status: connectionStatus().notNull().default('disconnected'),
    /** Why the last attempt to read the account failed, as shown on screen */
    problem: text(),
    latencyMs: integer(),
    vpsRegion: text(),
    lastHeartbeatAt: moment(),
  },
  (t) => [
    check(
      'broker_connections_password_is_encrypted',
      sql`num_nulls(${t.passwordCiphertext}, ${t.passwordIv}, ${t.passwordTag}, ${t.passwordKeyVersion}, ${t.passwordSavedAt}) in (0, 5) and coalesce(octet_length(${t.passwordIv}) = 12 and octet_length(${t.passwordTag}) = 16, true)`
    ),
    check(
      'broker_connections_api_key_is_whole',
      sql`${t.apiKeyId} is null or ${t.passwordCiphertext} is not null`
    ),
  ]
);

// ---------------------------------------------------------------- EA

/** What a plan runs on, copied at each start. Rows never change. */
export const eaConfigSnapshots = pgTable(
  'ea_config_snapshots',
  {
    id: id(),
    tradingAccountId: uuid()
      .notNull()
      .references(() => tradingAccounts.id),
    planVersionId: uuid()
      .notNull()
      .references(() => masterPlanVersions.id),
    /** A copy of the name: the personal plan itself can be renamed or deleted */
    personalPlanName: text(),
    indicators: indicatorList().notNull(),
    ...riskGuardColumns(),
    configHash: text().notNull(),
    createdBy: uuid()
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    index('ea_config_snapshots_account_idx').on(t.tradingAccountId, t.createdAt),
    ...riskGuardLimits('ea_config_snapshots', t),
  ]
);

/** One row per trading account: the plan in use, its values and whether it is running */
export const eaSettings = pgTable(
  'ea_settings',
  {
    tradingAccountId: uuid()
      .primaryKey()
      .references(() => tradingAccounts.id),
    masterPlanId: uuid()
      .notNull()
      .references(() => masterPlans.id),
    /** Deleting the personal plan keeps its values here, as the screen does */
    personalPlanId: uuid().references(() => personalPlans.id, { onDelete: 'set null' }),
    indicators: indicatorList().notNull(),
    ...riskGuardColumns(),
    /** The values above are newer than the ones it runs on */
    hasUnsyncedChanges: boolean().notNull().default(false),
    /** What it runs on now, or ran on last */
    syncedConfigId: uuid().references(() => eaConfigSnapshots.id),
    /** A plan also stops when its market closes, which nobody writes here: hoursOf() knows when */
    status: botStatus().notNull().default('stopped'),
    /** Uptime counts from here, also while paused */
    startedAt: moment(),
    /** When server/plan-runner.ts last checked a bar, since the start */
    checkedAt: moment(),
    /** What the last check, or the attempt after it, came up against, as shown on screen */
    checkNote: text(),
  },
  (t) => [
    index('ea_settings_plan_idx').on(t.masterPlanId),
    check('ea_settings_uptime', sql`(${t.status} = 'stopped') = (${t.startedAt} is null)`),
    ...riskGuardLimits('ea_settings', t),
  ]
);

/** What a running plan found on a bar that had just closed. A bar without a signal leaves no row. */
export const planSignals = pgTable(
  'plan_signals',
  {
    id: id(),
    tradingAccountId: uuid()
      .notNull()
      .references(() => tradingAccounts.id),
    /** The plan and the values that it ran on */
    configSnapshotId: uuid()
      .notNull()
      .references(() => eaConfigSnapshots.id),
    /** A copy of the name: the customer can lose the plan */
    planName: text().notNull(),
    /** As the broker spells it */
    symbol: text().notNull(),
    timeframe: text().notNull(),
    barClosedAt: moment().notNull(),
    side: orderSide().notNull(),
    outcome: signalOutcome().notNull(),
    /** Why it is not an order. Empty if it could be one. */
    reason: text(),
    /** What the trigger saw comes first, then every filter */
    readings: json().$type<{ code: string; passed: boolean; note: string }[]>().notNull(),
    lot: lots(),
    entryPrice: price(),
    stopLoss: price(),
    takeProfit: price(),
    /** What the stop loss costs and the take profit brings, in the currency of the account */
    loss: money(),
    gain: money(),
    checkedAt: createdAt(),
  },
  (t) => [
    // However often a bar is checked, it gives one signal at most
    unique('plan_signals_bar_unique').on(t.tradingAccountId, t.barClosedAt, t.symbol, t.timeframe),
    check('plan_signals_reason', sql`(${t.outcome} = 'ready') = (${t.reason} is null)`),
    check(
      'plan_signals_order_is_whole',
      sql`num_nulls(${t.lot}, ${t.entryPrice}, ${t.stopLoss}, ${t.takeProfit}, ${t.loss}, ${t.gain}) = case when ${t.outcome} = 'ready' then 0 else 6 end`
    ),
  ]
);

/** The Start, Pause, Stop, Close and Sync buttons queue here; the EA picks them up in order */
export const eaCommands = pgTable(
  'ea_commands',
  {
    id: id(),
    tradingAccountId: uuid()
      .notNull()
      .references(() => tradingAccounts.id),
    type: eaCommandType().notNull(),
    positionTicket: text(),
    configSnapshotId: uuid().references(() => eaConfigSnapshots.id),
    status: eaCommandStatus().notNull().default('pending'),
    error: text(),
    requestedBy: uuid()
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    finishedAt: moment(),
  },
  (t) => [
    index('ea_commands_pending_idx')
      .on(t.tradingAccountId, t.createdAt)
      .where(sql`${t.status} = 'pending'`),
    check(
      'ea_commands_close_has_ticket',
      sql`(${t.type} = 'close_position') = (${t.positionTicket} is not null)`
    ),
    check(
      'ea_commands_sync_has_config',
      sql`(${t.type} = 'sync_config') = (${t.configSnapshotId} is not null)`
    ),
    check('ea_commands_finished', sql`(${t.status} = 'pending') = (${t.finishedAt} is null)`),
  ]
);

export const engineLogs = pgTable(
  'engine_logs',
  {
    id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    tradingAccountId: uuid()
      .notNull()
      .references(() => tradingAccounts.id),
    level: logLevel().notNull(),
    message: text().notNull(),
    loggedAt: createdAt(),
  },
  (t) => [index('engine_logs_account_idx').on(t.tradingAccountId, t.loggedAt)]
);

// ---------------------------------------------------------------- Trades, as reported by the broker

const orderColumns = () => ({
  tradingAccountId: uuid()
    .notNull()
    .references(() => tradingAccounts.id),
  /** Without the # shown on screen */
  ticket: text().notNull(),
  symbol: text().notNull(),
  side: orderSide().notNull(),
  lot: lots().notNull(),
  openPrice: price(),
  stopLoss: price(),
  takeProfit: price(),
  swap: money().notNull().default(0),
  commission: money().notNull().default(0),
  /** Before swap and commission */
  profit: money().notNull(),
  openedAt: moment().notNull(),
  /** A copy of the name at the time; empty for orders opened by hand at the broker */
  planName: text(),
  /** The HASH of the config the EA ran when it opened the order */
  configHash: text(),
});

export const openPositions = pgTable(
  'open_positions',
  {
    id: id(),
    ...orderColumns(),
    /** Before swap and commission. Empty if there is no price to work it out with. */
    profit: money(),
    currentPrice: price(),
  },
  (t) => [unique('open_positions_ticket_unique').on(t.tradingAccountId, t.ticket)]
);

export const closedTrades = pgTable(
  'closed_trades',
  {
    id: id(),
    ...orderColumns(),
    /** Exness's number for this closing. Empty in the sample data. */
    dealId: text(),
    /** Empty if the order was opened before the history the broker keeps */
    openedAt: moment(),
    closePrice: price(),
    closedAt: moment().notNull(),
    closeReason: closeReason().notNull(),
    /** The profit shown on screen */
    netProfit: money()
      .notNull()
      .generatedAlwaysAs(sql`profit + swap + commission`),
  },
  (t) => [
    // An order closed in parts has several rows with one ticket
    unique('closed_trades_deal_unique').on(t.tradingAccountId, t.dealId),
    index('closed_trades_closed_idx').on(t.tradingAccountId, t.closedAt),
  ]
);

// ---------------------------------------------------------------- Notifications

export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    recipientId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    category: notificationCategory().notNull(),
    severity: notificationSeverity().notNull(),
    title: text().notNull(),
    message: text().notNull(),
    symbol: text(),
    amount: money(),
    createdAt: createdAt(),
    readAt: moment(),
  },
  (t) => [index('notifications_recipient_idx').on(t.recipientId, t.createdAt)]
);

export const notificationSettings = pgTable(
  'notification_settings',
  {
    userId: uuid()
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    webPush: boolean().notNull().default(true),
    line: boolean().notNull().default(true),
    telegram: boolean().notNull().default(true),
    email: boolean().notNull().default(false),
    orderOpened: boolean().notNull().default(true),
    orderClosed: boolean().notNull().default(true),
    drawdownWarning: boolean().notNull().default(true),
    marginLowAlert: boolean().notNull().default(true),
    connectionLost: boolean().notNull().default(true),
    masterPlanUpdate: boolean().notNull().default(true),
    dailySummary: boolean().notNull().default(true),
    drawdownPercent: smallint().notNull().default(5),
    marginLevelPercent: smallint().notNull().default(300),
    dailySummaryTime: time({ precision: 0 }).notNull().default('22:00'),
    quietHoursEnabled: boolean().notNull().default(true),
    quietHoursStart: time({ precision: 0 }).notNull().default('23:30'),
    quietHoursEnd: time({ precision: 0 }).notNull().default('07:00'),
    quietHoursAllowCritical: boolean().notNull().default(true),
  },
  (t) => [
    check('notification_settings_drawdown_limit', sql`${t.drawdownPercent} between 2 and 15`),
    check('notification_settings_margin_limit', sql`${t.marginLevelPercent} between 100 and 800`),
  ]
);
