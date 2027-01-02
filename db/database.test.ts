/**
 * Creates an empty database next to the Preview one, checks the migrations, the sample data and the
 * access rules on it, then drops it. Needs .env.local: npm run db:test
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';
import { eq, isNull } from 'drizzle-orm';
import type { Client } from 'pg';
import { computePlanConfigHash } from '../src/data/knowledgeLibrary';
import { MARKET_PLANS } from '../src/data/marketPlans';
import {
  INITIAL_ACCOUNTS,
  INITIAL_BROKERS,
  INITIAL_CUSTOMERS,
  INITIAL_ENGINE_LOGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_NOTIFICATION_SETTINGS,
  INITIAL_POSITIONS,
  INITIAL_TRADE_HISTORY,
  MASTER_PLANS,
} from '../src/data/mockData';
import type {
  BrokerConnection,
  CustomerRecord,
  EngineLogEntry,
  MasterPlan,
  NotificationItem,
  NotificationSettings,
  OpenPosition,
  PersonalPlanConfig,
  RiskGuardConfig,
  TradeRecord,
  TradingAccount,
} from '../src/types/trading';
import { asCustomer, type Database, toDatabase, type Transaction } from './connect.js';
import { migrateDatabase } from './migrate.js';
import { hashPassword, verifyPassword } from './password.js';
import * as t from './schema.js';
import { seed } from './seed.js';
import { createTestDatabase, type TestDatabase } from './test-database.js';

let testDatabase: TestDatabase;
let client: Client;
let db: Database;

before(async () => {
  testDatabase = await createTestDatabase();
  client = testDatabase.client;
  db = toDatabase(client);
});

after(() => testDatabase?.drop());

const REFUSED = '42501'; // no permission, or a row level security rule
const BREAKS_A_CHECK = '23514';
const NOT_UNIQUE = '23505';
const RAISED = 'P0001';

async function assertFails(code: string, query: PromiseLike<unknown>, what = ''): Promise<void> {
  const result = await Promise.resolve(query).then(
    () => 'worked',
    (error: Error) => (error.cause as { code?: string } | undefined)?.code ?? error.message
  );
  assert.equal(result, code, what);
}

const userId = async (memberCode: string) =>
  (await db.select().from(t.users).where(eq(t.users.memberCode, memberCode)))[0].id;

// ---------------------------------------------------------------- Migrations

test('running the migrations again changes nothing', async () => {
  const count = async () =>
    (await client.query('select count(*)::int from drizzle.__drizzle_migrations')).rows[0].count;
  const first = await count();
  await migrateDatabase(client, 'preview');
  assert.equal(await count(), first);
});

test('a migration that changed after it ran stops the build', async () => {
  await client.query(`update drizzle.__drizzle_migrations set hash = 'old ' || hash where id = 2`);
  await assert.rejects(migrateDatabase(client, 'preview'), /Skipped 0001_frozen_history\./);
  await client.query(`update drizzle.__drizzle_migrations set hash = substr(hash, 5) where id = 2`);
});

test('real and sample data stay apart', async () => {
  await assert.rejects(migrateDatabase(client, 'production'), /This is the preview database/);
  await client.query(`comment on database ${testDatabase.name} is 'production'`);
  await assert.rejects(seed(client), /Sample data is for the preview database/);
  await client.query(`comment on database ${testDatabase.name} is 'preview'`);
});

// ---------------------------------------------------------------- Every value on screen has a place
// Each object is typed as the app's own type, so a new field there fails the type check here until
// the database has a place for it. Dates are shown as text on screen and are compared separately.

const riskGuard = (
  row: (typeof t.personalPlans | typeof t.eaSettings | typeof t.eaConfigSnapshots)['$inferSelect']
) =>
  ({
    lotMode: row.lotMode,
    fixedLot: row.fixedLot,
    riskPercentPerTrade: row.riskPercentPerTrade,
    maxDailyLossPercent: row.maxDailyLossPercent,
    maxDrawdownStopPercent: row.maxDrawdownStopPercent,
    maxOpenOrders: row.maxOpenOrders,
    maxTradesPerDay: row.maxTradesPerDay,
    minRewardRisk: row.minRewardRisk,
    maxSpreadX: row.maxSpreadX,
    sessionFilter: row.sessionFilter,
    newsFilterMinutes: row.newsFilterMinutes,
    flatBy: row.flatBy,
  }) satisfies RiskGuardConfig;

test('master plans keep every Cockpit value and their HASH', async () => {
  const versions = await db.select().from(t.masterPlanVersions);
  const grants = await db.select().from(t.customerPlanGrants);
  for (const plan of MASTER_PLANS) {
    const row = versions.find((version) => version.name === plan.name)!;
    const stored: MasterPlan = {
      id: plan.id,
      name: row.name,
      subtitle: row.subtitle,
      masterName: row.masterName,
      masterBadge: row.masterBadge,
      version: row.versionLabel,
      updatedAt: plan.updatedAt,
      riskLevel: row.riskLevel,
      symbols: row.symbols,
      timeframe: row.timeframe,
      style: row.style,
      monthlyReturnRange: row.monthlyReturnRange,
      winRate: row.winRate,
      maxDrawdown: row.maxDrawdown,
      profitFactor: row.profitFactor,
      minCapitalUsd: row.minCapitalUsd,
      activeSubscribers: grants.filter((grant) => grant.masterPlanId === row.masterPlanId).length,
      description: row.description,
      situation: row.situation,
      defaultLot: row.defaultLot,
      defaultRiskPercent: row.defaultRiskPercent,
      defaultMaxOrders: row.defaultMaxOrders,
      indicators: row.indicators,
      cockpit: row.cockpit,
    };
    const subscribers = INITIAL_CUSTOMERS.filter((c) => c.allowedPlanIds.includes(plan.id)).length;
    assert.deepEqual(stored, { ...plan, activeSubscribers: subscribers });
    assert.equal(computePlanConfigHash(stored), computePlanConfigHash(plan));
    assert.equal(row.configHash, computePlanConfigHash(plan));
  }
});

test('the ten market plans are in the database as marketPlans.ts has them', async () => {
  const rows = await db
    .select({ version: t.masterPlanVersions })
    .from(t.masterPlans)
    .innerJoin(t.masterPlanVersions, eq(t.masterPlanVersions.masterPlanId, t.masterPlans.id))
    .where(isNull(t.masterPlanVersions.createdBy))
    .orderBy(t.masterPlans.createdAt);
  assert.equal(rows.length, MARKET_PLANS.length);
  for (const [i, plan] of MARKET_PLANS.entries()) {
    const { versionLabel: version, configHash, ...row } = rows[i].version;
    const stored = { ...row, version };
    assert.deepEqual({ ...stored, ...plan }, stored, plan.name);
    assert.equal(configHash, computePlanConfigHash(plan));
    assert.equal(configHash, computePlanConfigHash(stored)); // so its settings are in this order too
  }
  const ids = rows.map(({ version }) => version.masterPlanId);
  const grants = await db.select().from(t.customerPlanGrants);
  const ticked = await db.select().from(t.packageTierPlans);
  assert.ok(![...grants, ...ticked].some(({ masterPlanId }) => ids.includes(masterPlanId)));
});

test('customers, accounts, brokers and orders come back as they were', async () => {
  const people = await db
    .select()
    .from(t.customers)
    .innerJoin(t.users, eq(t.users.id, t.customers.userId))
    .innerJoin(t.packageTiers, eq(t.packageTiers.code, t.customers.packageTierCode));
  const grants = await db
    .select()
    .from(t.customerPlanGrants)
    .innerJoin(
      t.masterPlanVersions,
      eq(t.masterPlanVersions.masterPlanId, t.customerPlanGrants.masterPlanId)
    );
  for (const customer of INITIAL_CUSTOMERS) {
    const row = people.find(({ users }) => users.memberCode === customer.id)!;
    const stored: Omit<CustomerRecord, 'password'> = {
      id: row.users.memberCode,
      fullName: row.users.fullName,
      displayName: row.users.displayName,
      email: row.users.email,
      phone: row.customers.phone!,
      tier: row.package_tiers.name as CustomerRecord['tier'],
      joinedDate: row.customers.joinedOn,
      subscriptionExpiry: row.customers.subscriptionExpiresOn,
      lineConnected: row.customers.lineHandle !== null,
      lineHandle: row.customers.lineHandle!,
      telegramConnected: row.customers.telegramHandle !== null,
      telegramHandle: row.customers.telegramHandle ?? '-',
      timezone: row.customers.timezone,
      status: row.customers.status,
      allowedPlanIds: grants
        .filter(({ customer_plan_grants: grant }) => grant.customerId === row.users.id)
        .map(({ master_plan_versions: v }) => MASTER_PLANS.find((p) => p.name === v.name)!.id),
      registeredBy: row.customers.registeredBy!,
      notes: row.customers.notes!,
    };
    for (const field of [
      'fullName',
      'displayName',
      'tier',
      'telegramConnected',
      'status',
      'notes',
    ] as const) {
      assert.equal(stored[field], customer[field]);
    }
    assert.deepEqual(stored.allowedPlanIds.sort(), [...customer.allowedPlanIds].sort());
  }
  assert.deepEqual(
    people.map(({ customers: c }) => [c.joinedOn, c.subscriptionExpiresOn]).sort(),
    [
      ['2026-01-14', '2027-01-14'],
      ['2026-10-18', '2027-10-18'],
      ['2026-11-02', '2027-05-02'],
    ]
  );

  const accounts = await db
    .select()
    .from(t.tradingAccounts)
    .innerJoin(t.brokers, eq(t.brokers.id, t.tradingAccounts.brokerId))
    .innerJoin(
      t.brokerConnections,
      eq(t.brokerConnections.tradingAccountId, t.tradingAccounts.id)
    );
  for (const account of INITIAL_ACCOUNTS) {
    const row = accounts.find((a) => a.trading_accounts.accountNumber === account.accountNumber)!;
    const stored: TradingAccount = {
      id: account.id,
      customerId: people.find(({ users }) => users.id === row.trading_accounts.customerId)!.users
        .memberCode,
      accountNumber: row.trading_accounts.accountNumber,
      label: row.trading_accounts.label,
      mode: row.trading_accounts.mode,
      currency: row.trading_accounts.currency,
      brokerId: INITIAL_BROKERS.find((broker) => broker.name === row.brokers.name)!.id,
      balance: row.trading_accounts.balance,
      credit: row.trading_accounts.credit,
      marginUsed: row.trading_accounts.marginUsed,
      dailyStartEquity: row.trading_accounts.dailyStartEquity,
      totalDeposits: row.trading_accounts.totalDeposits,
      totalWithdrawals: row.trading_accounts.totalWithdrawals,
      lastSynced: account.lastSynced,
    };
    assert.deepEqual(stored, account);

    const broker = INITIAL_BROKERS.find(({ id }) => id === account.brokerId)!;
    const connection: BrokerConnection = {
      id: broker.id,
      name: row.brokers.name,
      shortCode: row.brokers.shortCode,
      platform: row.brokers.platform,
      server: row.trading_accounts.server!,
      accountType: row.brokers.accountType!,
      leverage: `1:${row.brokers.leverage}`,
      status: row.broker_connections.status,
      latencyMs: row.broker_connections.latencyMs!,
      vpsRegion: row.broker_connections.vpsRegion!,
      lastHeartbeat: broker.lastHeartbeat,
      commissionPerLot: row.brokers.commissionPerLot!,
      avgSpreadPips: row.brokers.avgSpreadPips!,
    };
    assert.deepEqual(connection, broker);

    const inThisAccount = (item: { accountId: string }) => item.accountId === account.id;
    const byTicket = (a: { ticket: string }, b: { ticket: string }) =>
      a.ticket.localeCompare(b.ticket);
    const positions = await db
      .select()
      .from(t.openPositions)
      .where(eq(t.openPositions.tradingAccountId, row.trading_accounts.id));
    assert.deepEqual(
      positions
        .map((p): Omit<OpenPosition, 'id' | 'openTime'> => ({
          accountId: account.id,
          ticket: `#${p.ticket}`,
          symbol: p.symbol,
          side: p.side,
          lot: p.lot,
          swap: p.swap,
          commission: p.commission,
          profit: p.profit!,
          planName: p.planName!,
        }))
        .sort(byTicket),
      INITIAL_POSITIONS.filter(inThisAccount)
        .map(({ id: _id, openTime: _time, ...position }) => position)
        .sort(byTicket)
    );
    const trades = await db
      .select()
      .from(t.closedTrades)
      .where(eq(t.closedTrades.tradingAccountId, row.trading_accounts.id));
    assert.deepEqual(
      trades
        .map((trade): Omit<TradeRecord, 'id' | 'openTime' | 'closeTime' | 'duration'> => ({
          accountId: account.id,
          ticket: `#${trade.ticket}`,
          symbol: trade.symbol,
          side: trade.side,
          lot: trade.lot,
          profit: trade.netProfit,
          planName: trade.planName!,
          closeReason: trade.closeReason,
        }))
        .sort(byTicket),
      INITIAL_TRADE_HISTORY.filter(inThisAccount)
        .map(({ id: _id, openTime: _o, closeTime: _c, duration: _d, ...trade }) => trade)
        .sort(byTicket)
    );
  }
  const [trade] = await db.select().from(t.closedTrades).where(eq(t.closedTrades.ticket, '49199820'));
  assert.equal(trade.openedAt?.toISOString(), '2026-12-05T01:15:00.000Z'); // 08:15 in Bangkok
  assert.equal(trade.closedAt.toISOString(), '2026-12-05T03:02:00.000Z');
});

test('notifications, their settings and the engine log come back as they were', async () => {
  const items = await db.select().from(t.notifications);
  assert.deepEqual(
    items
      .map((item): Omit<NotificationItem, 'id' | 'timestamp'> => ({
        category: item.category,
        severity: item.severity,
        title: item.title,
        message: item.message,
        read: item.readAt !== null,
        ...(item.symbol !== null && { symbol: item.symbol }),
        ...(item.amount !== null && { amount: item.amount }),
      }))
      .sort((a, b) => a.title.localeCompare(b.title)),
    INITIAL_NOTIFICATIONS.map(({ id: _id, timestamp: _text, ...item }) => item).sort((a, b) =>
      a.title.localeCompare(b.title)
    )
  );
  const shortTime = (time: string) => time.slice(0, 5);
  for (const row of await db.select().from(t.notificationSettings)) {
    const stored: NotificationSettings = {
      channels: {
        webPush: row.webPush,
        lineNotify: row.line,
        telegram: row.telegram,
        email: row.email,
      },
      events: {
        orderOpened: row.orderOpened,
        orderClosed: row.orderClosed,
        drawdownWarning: row.drawdownWarning,
        marginLowAlert: row.marginLowAlert,
        connectionLost: row.connectionLost,
        masterPlanUpdate: row.masterPlanUpdate,
        dailySummary: row.dailySummary,
      },
      thresholds: {
        drawdownPercent: row.drawdownPercent,
        marginLevelPercent: row.marginLevelPercent,
        dailySummaryTime: shortTime(row.dailySummaryTime),
      },
      quietHours: {
        enabled: row.quietHoursEnabled,
        start: shortTime(row.quietHoursStart),
        end: shortTime(row.quietHoursEnd),
        allowCritical: row.quietHoursAllowCritical,
      },
    };
    assert.deepEqual(stored, INITIAL_NOTIFICATION_SETTINGS);
  }
  const logs = await db.select().from(t.engineLogs).orderBy(t.engineLogs.id);
  assert.deepEqual(
    logs.map((log): Omit<EngineLogEntry, 'id' | 'time'> => ({
      level: log.level,
      message: log.message,
    })),
    INITIAL_ENGINE_LOGS.map(({ id: _id, time: _time, ...log }) => log)
  );
});

// ---------------------------------------------------------------- What a customer can reach

let added: Promise<void> | undefined;

/** The second sample customer: one account, and only the Steady Trend Rider plan */
async function second() {
  await (added ??= addRows());
  const id = await userId('EABYM-88455');
  const [account] = await db
    .select()
    .from(t.tradingAccounts)
    .where(eq(t.tradingAccounts.customerId, id));
  const asSecond = <T>(run: (tx: Transaction) => Promise<T>) => asCustomer(db, id, run);
  return { id, accountId: account.id, asSecond };
}

const versionOf = async (planName: string) =>
  (await db.select().from(t.masterPlanVersions).where(eq(t.masterPlanVersions.name, planName)))[0];

const signal: Omit<typeof t.planSignals.$inferInsert, 'tradingAccountId' | 'configSnapshotId'> = {
  planName: 'Steady Trend Rider',
  symbol: 'EURUSD',
  timeframe: 'H1',
  barClosedAt: new Date('2026-01-07T10:00:00Z'),
  side: 'BUY',
  readings: [{ code: 'EMA', passed: true, note: 'EMA 9 > EMA 21' }],
  outcome: 'ready',
  lot: 0.02,
  entryPrice: 1.1,
  stopLoss: 1.09,
  takeProfit: 1.115,
  loss: 20,
  gain: 30,
};

/** Gives the first two customers rows in the tables that the sample data leaves empty */
async function addRows() {
  for (const memberCode of ['EABYM-88421', 'EABYM-88455']) {
    const id = await userId(memberCode);
    const [account] = await db
      .select()
      .from(t.tradingAccounts)
      .where(eq(t.tradingAccounts.customerId, id));
    const [values] = await db
      .select()
      .from(t.eaSettings)
      .where(eq(t.eaSettings.tradingAccountId, account.id));
    const version = await versionOf('Steady Trend Rider');
    await db.insert(t.sessions).values({
      tokenHash: createHash('sha256').update(memberCode).digest(),
      userId: id,
      expiresAt: new Date(Date.now() + 60_000),
    });
    await db.insert(t.personalPlans).values({
      ...values,
      customerId: id,
      baseVersionId: version.id,
      name: `Plan of ${memberCode}`,
    });
    await db
      .insert(t.brokers)
      .values({ ownerCustomerId: id, name: 'Own broker', shortCode: 'OB', platform: 'MT5' });
    const [config] = await db
      .insert(t.eaConfigSnapshots)
      .values({
        tradingAccountId: account.id,
        planVersionId: version.id,
        indicators: values.indicators,
        ...riskGuard(values),
        configHash: version.configHash,
        createdBy: id,
      })
      .returning();
    await db.insert(t.eaCommands).values({
      tradingAccountId: account.id,
      type: 'sync_config',
      configSnapshotId: config.id,
      requestedBy: id,
    });
    await db
      .insert(t.planSignals)
      .values({ ...signal, tradingAccountId: account.id, configSnapshotId: config.id });
    await db
      .insert(t.engineLogs)
      .values({ tradingAccountId: account.id, level: 'info', message: memberCode });
    await db.insert(t.notifications).values({
      recipientId: id,
      category: 'system',
      severity: 'info',
      title: memberCode,
      message: '',
    });
  }
}

test('every table has row level security, and only the customer role has rights', async () => {
  const { rows: open } = await client.query(
    `select relname from pg_class
     where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`
  );
  assert.deepEqual(open, []);
  const { rows: roles } = await client.query(
    `select distinct grantee from information_schema.role_table_grants
     where table_schema = 'public' and grantee <> current_user`
  );
  assert.deepEqual(roles, [{ grantee: 'eabym_customer' }]);
});

test('a customer sees only their own rows', async () => {
  const { id, accountId, asSecond } = await second();

  for (const [table, column, own] of [
    [t.users, t.users.id, id],
    [t.customers, t.customers.userId, id],
    [t.customerPlanGrants, t.customerPlanGrants.customerId, id],
    [t.personalPlans, t.personalPlans.customerId, id],
    [t.tradingAccounts, t.tradingAccounts.customerId, id],
    [t.notifications, t.notifications.recipientId, id],
    [t.notificationSettings, t.notificationSettings.userId, id],
    [t.brokerConnections, t.brokerConnections.tradingAccountId, accountId],
    [t.eaSettings, t.eaSettings.tradingAccountId, accountId],
    [t.eaConfigSnapshots, t.eaConfigSnapshots.tradingAccountId, accountId],
    [t.eaCommands, t.eaCommands.tradingAccountId, accountId],
    [t.planSignals, t.planSignals.tradingAccountId, accountId],
    [t.engineLogs, t.engineLogs.tradingAccountId, accountId],
    [t.openPositions, t.openPositions.tradingAccountId, accountId],
    [t.closedTrades, t.closedTrades.tradingAccountId, accountId],
  ] as const) {
    const all = await db.select({ owner: column }).from(table);
    const seen = await asSecond((tx) => tx.select({ owner: column }).from(table));
    assert.ok(seen.length > 0 && seen.length < all.length);
    assert.ok(seen.every((row) => row.owner === own));
  }

  const plans = await asSecond((tx) => tx.select().from(t.masterPlanVersions));
  assert.deepEqual(plans.map((plan) => plan.name), ['Steady Trend Rider']);
  assert.equal((await asSecond((tx) => tx.select().from(t.masterPlans))).length, 1);

  const brokers = await asSecond((tx) => tx.select().from(t.brokers));
  assert.equal(brokers.filter((broker) => broker.ownerCustomerId === null).length, 3);
  assert.equal(brokers.filter((broker) => broker.ownerCustomerId === id).length, 1);
  assert.equal(brokers.length, 4);
});

test('without a signed-in customer nothing is visible', async () => {
  const rows = await asCustomer(db, '', (tx) => tx.select().from(t.tradingAccounts));
  assert.deepEqual(rows, []);
});

test('secrets cannot be read, not even a customer’s own', async () => {
  const { asSecond } = await second();
  await assertFails(REFUSED, asSecond((tx) => tx.select().from(t.sessions)));
  await assertFails(REFUSED, asSecond((tx) => tx.select().from(t.signUps)));
  await assertFails(REFUSED, asSecond((tx) => tx.select({ h: t.users.passwordHash }).from(t.users)));
  await assertFails(REFUSED, asSecond((tx) => tx.select({ n: t.customers.notes }).from(t.customers)));
  const { passwordCiphertext, apiKeyId, accessPoint, problem } = t.brokerConnections;
  for (const secret of [passwordCiphertext, apiKeyId, accessPoint]) {
    await assertFails(REFUSED, asSecond((tx) => tx.select({ secret }).from(t.brokerConnections)));
  }
  await asSecond((tx) => tx.select({ problem }).from(t.brokerConnections));
});

test('a customer can do what the screens offer', async () => {
  const { id, accountId, asSecond } = await second();
  const version = await versionOf('Steady Trend Rider');
  await asSecond(async (tx) => {
    const [profile] = await tx
      .select({ name: t.users.fullName, tier: t.packageTiers.name })
      .from(t.users)
      .innerJoin(t.customers, eq(t.customers.userId, t.users.id))
      .innerJoin(t.packageTiers, eq(t.packageTiers.code, t.customers.packageTierCode));
    const { fullName, tier } = INITIAL_CUSTOMERS.find((c) => c.id === 'EABYM-88455')!;
    assert.deepEqual(profile, { name: fullName, tier });

    const [settings] = await tx.select().from(t.eaSettings);
    const [plan] = await tx
      .insert(t.personalPlans)
      .values({ ...settings, customerId: id, baseVersionId: version.id, name: 'ของฉัน' })
      .returning();
    const stored: PersonalPlanConfig = {
      id: plan.id,
      customerId: 'EABYM-88455',
      basePlanId: version.masterPlanId,
      basePlanName: version.name,
      basePlanVersion: version.versionLabel,
      name: plan.name,
      note: plan.note ?? undefined,
      savedAt: plan.savedAt.toISOString(),
      indicators: plan.indicators,
      riskGuard: riskGuard(plan),
    };
    assert.deepEqual(stored.riskGuard, riskGuard(settings));

    await tx.update(t.eaSettings).set({ personalPlanId: plan.id, riskPercentPerTrade: 2.25 });
    await tx.delete(t.personalPlans).where(eq(t.personalPlans.id, plan.id));
    const [kept] = await tx.select().from(t.eaSettings);
    assert.deepEqual([kept.personalPlanId, kept.riskPercentPerTrade], [null, 2.25]);

    const [config] = await tx
      .insert(t.eaConfigSnapshots)
      .values({
        tradingAccountId: accountId,
        planVersionId: version.id,
        indicators: kept.indicators,
        ...riskGuard(kept),
        configHash: 'x',
        createdBy: id,
      })
      .returning();
    assert.deepEqual(riskGuard(config), riskGuard(kept));
    await tx.insert(t.eaCommands).values([
      { tradingAccountId: accountId, type: 'sync_config', configSnapshotId: config.id, requestedBy: id },
      { tradingAccountId: accountId, type: 'start', requestedBy: id },
    ]);
    await tx.insert(t.notifications).values({
      recipientId: id,
      category: 'system',
      severity: 'success',
      title: 'ทดสอบ',
      message: '',
    });
    await tx.update(t.brokerConnections).set({
      passwordCiphertext: Buffer.alloc(8),
      passwordIv: Buffer.alloc(12),
      passwordTag: Buffer.alloc(16),
      passwordKeyVersion: 1,
      passwordSavedAt: new Date(),
    });
    const [broker] = await tx
      .insert(t.brokers)
      .values({ ownerCustomerId: id, name: 'Vantage', shortCode: 'VA', platform: 'MT5' })
      .returning();
    await tx.update(t.tradingAccounts).set({ brokerId: broker.id, server: 'Vantage-Live 3' });
    await tx.update(t.notifications).set({ readAt: new Date() });
    await tx.update(t.notificationSettings).set({ line: false, drawdownPercent: 6 });
    await tx.update(t.users).set({ fullName: 'ชื่อใหม่', email: 'new@example.com' });
    await tx.update(t.customers).set({ phone: '000-000-0009' });
  });
});

test('a customer cannot reach past their own account', async () => {
  const { id, accountId, asSecond } = await second();
  const otherId = await userId('EABYM-88421');
  const [other] = await db
    .select()
    .from(t.tradingAccounts)
    .innerJoin(t.personalPlans, eq(t.personalPlans.customerId, t.tradingAccounts.customerId))
    .innerJoin(t.brokers, eq(t.brokers.ownerCustomerId, t.tradingAccounts.customerId))
    .innerJoin(t.eaConfigSnapshots, eq(t.eaConfigSnapshots.tradingAccountId, t.tradingAccounts.id))
    .where(eq(t.tradingAccounts.customerId, otherId));

  // Another customer's row is not there to change
  const changed = await asSecond((tx) =>
    tx
      .update(t.tradingAccounts)
      .set({ server: 'x' })
      .where(eq(t.tradingAccounts.id, other.trading_accounts.id))
      .returning({ id: t.tradingAccounts.id })
  );
  assert.deepEqual(changed, []);

  const notGranted = await versionOf('Gold Scalper Pro');
  const plan = { ...other.personal_plans, id: undefined, customerId: id };
  const config = {
    ...other.ea_config_snapshots,
    id: undefined,
    tradingAccountId: accountId,
    createdBy: id,
  };
  const command = { tradingAccountId: accountId, type: 'start', requestedBy: id } as const;
  const note = { category: 'system', severity: 'info', title: 'x', message: '' } as const;

  const attempts: Record<string, (tx: Transaction) => PromiseLike<unknown>> = {
    'own role': (tx) => tx.update(t.users).set({ role: 'admin' }),
    'own balance': (tx) => tx.update(t.tradingAccounts).set({ balance: 1e6 }),
    'own suspension': (tx) => tx.update(t.customers).set({ status: 'active' }),
    'own plan rights': (tx) =>
      tx
        .insert(t.customerPlanGrants)
        .values({ customerId: id, masterPlanId: notGranted.masterPlanId }),
    'state of the EA': (tx) =>
      tx.update(t.eaSettings).set({ status: 'running', startedAt: new Date() }),
    'last check of the plan': (tx) => tx.update(t.eaSettings).set({ checkedAt: new Date() }),
    'own signal': (tx) =>
      tx.insert(t.planSignals).values({
        ...signal,
        symbol: 'GBPUSD',
        tradingAccountId: accountId,
        configSnapshotId: other.ea_config_snapshots.id,
      }),
    'order of a signal': (tx) => tx.update(t.planSignals).set({ lot: 1 }),
    'state of the connection': (tx) => tx.update(t.brokerConnections).set({ status: 'connected' }),
    'own API key': (tx) => tx.update(t.brokerConnections).set({ apiKeyId: 'x' }),
    'own trades': (tx) => tx.update(t.closedTrades).set({ profit: 1e6 }),
    'plan without rights': (tx) =>
      tx.update(t.eaSettings).set({ masterPlanId: notGranted.masterPlanId }),
    'personal plan of another': (tx) =>
      tx.update(t.eaSettings).set({ personalPlanId: other.personal_plans.id }),
    'personal plan for another': (tx) =>
      tx.insert(t.personalPlans).values({ ...plan, customerId: otherId }),
    'personal plan from a plan without rights': (tx) =>
      tx.insert(t.personalPlans).values({ ...plan, baseVersionId: notGranted.id }),
    'broker of another': (tx) => tx.update(t.tradingAccounts).set({ brokerId: other.brokers.id }),
    'broker for everybody': (tx) =>
      tx.insert(t.brokers).values({ name: 'x', shortCode: 'X', platform: 'MT5' }),
    'config for another': (tx) =>
      tx
        .insert(t.eaConfigSnapshots)
        .values({ ...config, tradingAccountId: other.trading_accounts.id }),
    'config from a plan without rights': (tx) =>
      tx.insert(t.eaConfigSnapshots).values({ ...config, planVersionId: notGranted.id }),
    'config signed by another': (tx) =>
      tx.insert(t.eaConfigSnapshots).values({ ...config, createdBy: otherId }),
    'command for another': (tx) =>
      tx.insert(t.eaCommands).values({ ...command, tradingAccountId: other.trading_accounts.id }),
    'command signed by another': (tx) =>
      tx.insert(t.eaCommands).values({ ...command, requestedBy: otherId }),
    'command with the config of another': (tx) =>
      tx.insert(t.eaCommands).values({
        ...command,
        type: 'sync_config',
        configSnapshotId: other.ea_config_snapshots.id,
      }),
    'command marked as done': (tx) =>
      tx.insert(t.eaCommands).values({ ...command, status: 'done', finishedAt: new Date() }),
    'text of a notification': (tx) => tx.update(t.notifications).set({ title: 'x' }),
    'notification for another': (tx) =>
      tx.insert(t.notifications).values({ ...note, recipientId: otherId }),
  };
  for (const [what, attempt] of Object.entries(attempts)) {
    await assertFails(REFUSED, asSecond(async (tx) => attempt(tx)), what);
  }
});

// ---------------------------------------------------------------- What the database refuses

test('values outside the limits on screen, readable passwords and rewritten history', async () => {
  const { accountId } = await second();
  const [config] = await db
    .select()
    .from(t.eaConfigSnapshots)
    .where(eq(t.eaConfigSnapshots.tradingAccountId, accountId));
  await assertFails(BREAKS_A_CHECK, db.update(t.eaSettings).set({ riskPercentPerTrade: 5.25 }));
  await assertFails(
    BREAKS_A_CHECK,
    db.insert(t.eaConfigSnapshots).values({ ...config, id: undefined, riskPercentPerTrade: 5.25 })
  );
  await assertFails(BREAKS_A_CHECK, db.update(t.eaSettings).set({ status: 'running' })); // no start time
  await assertFails(BREAKS_A_CHECK, db.update(t.users).set({ passwordHash: '123456' }));
  const asks = { fullName: 'x', email: 'x@example.com', packageTierCode: 'starter' };
  await assertFails(BREAKS_A_CHECK, db.insert(t.signUps).values({ ...asks, passwordHash: '123456' }));
  await assertFails(
    BREAKS_A_CHECK,
    db.update(t.brokerConnections).set({ passwordCiphertext: Buffer.from('secret') })
  );
  await assertFails(BREAKS_A_CHECK, db.update(t.brokerConnections).set({ apiKeyId: 'no private half' }));
  await assertFails(BREAKS_A_CHECK, db.update(t.tradingAccounts).set({ currency: '$' }));
  await assertFails(RAISED, db.update(t.masterPlanVersions).set({ defaultLot: 0.5 }));
  await assertFails(RAISED, db.update(t.eaConfigSnapshots).set({ configHash: 'x' }));
});

test('a signal is a whole order or says why it is none, once for each bar', async () => {
  const { accountId } = await second();
  const [config] = await db
    .select()
    .from(t.eaConfigSnapshots)
    .where(eq(t.eaConfigSnapshots.tradingAccountId, accountId));
  const add = (changes: Partial<typeof t.planSignals.$inferInsert>) =>
    db.insert(t.planSignals).values({
      ...signal,
      ...changes,
      tradingAccountId: accountId,
      configSnapshotId: config.id,
    });
  const noOrder = {
    lot: null,
    entryPrice: null,
    stopLoss: null,
    takeProfit: null,
    loss: null,
    gain: null,
  };
  await assertFails(NOT_UNIQUE, add({}));
  await assertFails(BREAKS_A_CHECK, add({ symbol: 'GBPUSD', reason: 'x' }));
  await assertFails(BREAKS_A_CHECK, add({ symbol: 'GBPUSD', stopLoss: null }));
  await assertFails(BREAKS_A_CHECK, add({ symbol: 'GBPUSD', ...noOrder }));
  await assertFails(BREAKS_A_CHECK, add({ symbol: 'GBPUSD', ...noOrder, outcome: 'blocked' }));
  await assertFails(BREAKS_A_CHECK, add({ symbol: 'GBPUSD', outcome: 'filtered', reason: 'x' }));
  await add({ symbol: 'GBPUSD', ...noOrder, outcome: 'filtered', reason: 'x' });
  await add({ timeframe: 'M15' });
});

test('a sign-in password is checked against its hash', async () => {
  const hash = await hashPassword('รหัสลับ 123');
  assert.notEqual(hash, await hashPassword('รหัสลับ 123'));
  assert.equal(await verifyPassword('รหัสลับ 123', hash), true);
  assert.equal(await verifyPassword('รหัสลับ 124', hash), false);
});
