/** Everything the screens show, read in one go per person. The types are in src/types/api.ts. */
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { asCustomer, type Database } from '../db/connect.js';
import {
  brokerConnections,
  brokers,
  closedTrades,
  customerPlanGrants,
  customers,
  eaConfigSnapshots,
  eaSettings,
  masterPlans,
  masterPlanVersions,
  openPositions,
  packageTierPlans,
  packageTiers,
  planSignals,
  signUps,
  tradingAccounts,
  users,
} from '../db/schema.js';
import { planProblems } from '../src/data/knowledgeLibrary.js';
import {
  type CheckedTimeframe,
  closesBetween,
  nextClose,
  timeframeProblem,
} from '../src/data/marketHours.js';
import type {
  AdminData,
  CustomerData,
  PlanInput,
  PlanRun,
  SignUpChoices,
} from '../src/types/api.js';
import { choiceIsGone } from './http.js';

const profile = {
  id: users.id,
  memberCode: users.memberCode,
  fullName: users.fullName,
  displayName: users.displayName,
  email: users.email,
  phone: customers.phone,
  tier: packageTiers.name,
  joinedOn: customers.joinedOn,
  subscriptionExpiresOn: customers.subscriptionExpiresOn,
  timezone: customers.timezone,
  lineHandle: customers.lineHandle,
  telegramHandle: customers.telegramHandle,
};

const broker = {
  id: brokers.id,
  name: brokers.name,
  shortCode: brokers.shortCode,
  platform: brokers.platform,
  server: brokers.server,
  accountType: brokers.accountType,
  leverage: brokers.leverage,
  commissionPerLot: brokers.commissionPerLot,
  avgSpreadPips: brokers.avgSpreadPips,
};

const plan = {
  id: masterPlanVersions.masterPlanId,
  name: masterPlanVersions.name,
  subtitle: masterPlanVersions.subtitle,
  masterName: masterPlanVersions.masterName,
  masterBadge: masterPlanVersions.masterBadge,
  version: masterPlanVersions.versionLabel,
  updatedAt: masterPlanVersions.createdAt,
  riskLevel: masterPlanVersions.riskLevel,
  symbols: masterPlanVersions.symbols,
  timeframe: masterPlanVersions.timeframe,
  style: masterPlanVersions.style,
  monthlyReturnRange: masterPlanVersions.monthlyReturnRange,
  winRate: masterPlanVersions.winRate,
  maxDrawdown: masterPlanVersions.maxDrawdown,
  profitFactor: masterPlanVersions.profitFactor,
  minCapitalUsd: masterPlanVersions.minCapitalUsd,
  description: masterPlanVersions.description,
  defaultLot: masterPlanVersions.defaultLot,
  defaultRiskPercent: masterPlanVersions.defaultRiskPercent,
  defaultMaxOrders: masterPlanVersions.defaultMaxOrders,
  indicators: masterPlanVersions.indicators,
  cockpit: masterPlanVersions.cockpit,
};

/** What a customer reads about a plan, but of the cockpit only what customerData() takes out */
const grantedPlan = {
  id: plan.id,
  name: plan.name,
  subtitle: plan.subtitle,
  masterName: plan.masterName,
  version: plan.version,
  riskLevel: plan.riskLevel,
  symbols: plan.symbols,
  timeframe: plan.timeframe,
  style: plan.style,
  monthlyReturnRange: plan.monthlyReturnRange,
  minCapitalUsd: plan.minCapitalUsd,
  description: plan.description,
  defaultRiskPercent: plan.defaultRiskPercent,
  defaultMaxOrders: plan.defaultMaxOrders,
  indicators: plan.indicators,
  cockpit: plan.cockpit,
};

/** Why a plan cannot be started. Nothing if it can. */
export function cannotRun(
  input: Pick<PlanInput, 'timeframe' | 'indicators' | 'cockpit'>
): string | null {
  const [problem] = planProblems(input);
  return problem ?? timeframeProblem(input.timeframe);
}

/** Each plan's highest revision, with the plan */
export const isLive = sql`${masterPlanVersions.revision} = (
  select max(newest.revision) from ${masterPlanVersions} newest
  where newest.master_plan_id = ${masterPlanVersions.masterPlanId}
)`;

/** The order in which a customer got their plans. Those ticked at registration are equally old. */
export const firstGranted = [
  asc(customerPlanGrants.grantedAt),
  asc(masterPlans.createdAt),
  asc(masterPlans.id),
];

const tierNames = (db: Database) =>
  db
    .select({ code: packageTiers.code, name: packageTiers.name })
    .from(packageTiers)
    .orderBy(asc(packageTiers.sortOrder));

/** For people without an account, so without the plans that come with each package */
export async function signUpChoices(db: Database): Promise<SignUpChoices> {
  return { tiers: await tierNames(db) };
}

export async function adminData(db: Database): Promise<AdminData> {
  const [waiting, people, accounts, grants, plans, tiers, tierPlans] = await Promise.all([
    db
      .select({
        id: signUps.id,
        fullName: signUps.fullName,
        email: signUps.email,
        phone: signUps.phone,
        tierCode: signUps.packageTierCode,
        lineHandle: signUps.lineHandle,
        telegramHandle: signUps.telegramHandle,
        sentAt: signUps.createdAt,
      })
      .from(signUps)
      .orderBy(asc(signUps.createdAt), asc(signUps.id)),
    db
      .select({ ...profile, status: customers.status, notes: customers.notes })
      .from(customers)
      .innerJoin(users, eq(users.id, customers.userId))
      .innerJoin(packageTiers, eq(packageTiers.code, customers.packageTierCode))
      .orderBy(desc(users.createdAt), asc(users.memberCode)),
    db
      .select({
        customerId: tradingAccounts.customerId,
        id: tradingAccounts.id,
        accountNumber: tradingAccounts.accountNumber,
        label: tradingAccounts.label,
        mode: tradingAccounts.mode,
        currency: tradingAccounts.currency,
        balance: tradingAccounts.balance,
        brokerName: brokers.name,
      })
      .from(tradingAccounts)
      .innerJoin(brokers, eq(brokers.id, tradingAccounts.brokerId))
      .orderBy(asc(tradingAccounts.createdAt), asc(tradingAccounts.id)),
    db
      .select({
        customerId: customerPlanGrants.customerId,
        planId: customerPlanGrants.masterPlanId,
      })
      .from(customerPlanGrants),
    db
      .select(plan)
      .from(masterPlanVersions)
      .innerJoin(masterPlans, eq(masterPlans.id, masterPlanVersions.masterPlanId))
      .where(and(isLive, isNull(masterPlans.archivedAt)))
      .orderBy(asc(masterPlans.createdAt), asc(masterPlans.id)),
    tierNames(db),
    db.select().from(packageTierPlans),
  ]);

  return {
    signUps: waiting.map((signUp) => ({ ...signUp, sentAt: signUp.sentAt.toISOString() })),
    customers: people.map((person) => ({
      ...person,
      planIds: grants.filter((g) => g.customerId === person.id).map((g) => g.planId),
      accounts: accounts
        .filter((account) => account.customerId === person.id)
        .map(({ customerId: _owner, ...account }) => account),
    })),
    plans: plans.map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
      activeSubscribers: grants.filter((g) => g.planId === row.id).length,
    })),
    tiers: tiers.map((tier) => ({
      ...tier,
      planIds: tierPlans.filter((t) => t.packageTierCode === tier.code).map((t) => t.masterPlanId),
    })),
  };
}

/** Of the account's open orders. Only for a broker that does not report the equity itself. */
const openProfit = sql`(
  select coalesce(sum(${openPositions.profit} + ${openPositions.swap} + ${openPositions.commission}), 0)
  from ${openPositions} where ${openPositions.tradingAccountId} = ${tradingAccounts.id}
)`;
const equity = sql`coalesce(${tradingAccounts.equity}, ${tradingAccounts.balance} + ${tradingAccounts.credit} + ${openProfit})`;

/** The queue may take its time to bring a message, and the check to finish */
const LATE_AFTER = 2 * 60_000;

function runOf(
  { startedAt, checkedAt, ...run }: Pick<PlanRun, 'checkNote' | 'hasNewerValues'> &
    Record<'startedAt' | 'checkedAt', Date | null>,
  plan: PlanRun['plan']
): PlanRun {
  const timeframe = plan.timeframe as CheckedTimeframe; // or it could not have started
  const now = Date.now();
  const checkedUntil = (checkedAt ?? startedAt)!.getTime();
  return {
    ...run,
    startedAt: startedAt!.toISOString(),
    plan,
    checkedAt: checkedAt?.toISOString() ?? null,
    nextCheckAt: new Date(nextClose(timeframe, now)).toISOString(),
    isLate: closesBetween(timeframe, checkedUntil, now - LATE_AFTER).length > 0,
  };
}

/** Read as the customer, so the database itself leaves out everybody else's rows */
export function customerData(db: Database, customerId: string): Promise<CustomerData> {
  return asCustomer(db, customerId, async (tx) => {
    const [person] = await tx
      .select(profile)
      .from(customers)
      .innerJoin(users, eq(users.id, customers.userId))
      .innerJoin(packageTiers, eq(packageTiers.code, customers.packageTierCode))
      .where(eq(customers.userId, customerId));
    if (!person) throw choiceIsGone();

    const plans = await tx
      .select(grantedPlan)
      .from(customerPlanGrants)
      .innerJoin(masterPlans, eq(masterPlans.id, customerPlanGrants.masterPlanId))
      .innerJoin(masterPlanVersions, and(eq(plan.id, masterPlans.id), isLive))
      .where(eq(customerPlanGrants.customerId, customerId))
      .orderBy(...firstGranted);

    const accounts = await tx
      .select({
        id: tradingAccounts.id,
        brokerId: tradingAccounts.brokerId,
        server: tradingAccounts.server,
        accountNumber: tradingAccounts.accountNumber,
        label: tradingAccounts.label,
        mode: tradingAccounts.mode,
        currency: tradingAccounts.currency,
        accountType: tradingAccounts.accountType,
        leverage: tradingAccounts.leverage,
        balance: tradingAccounts.balance,
        credit: tradingAccounts.credit,
        equity: equity.mapWith(Number),
        marginUsed: tradingAccounts.marginUsed,
        floatingProfit:
          sql`${equity} - ${tradingAccounts.balance} - ${tradingAccounts.credit}`.mapWith(Number),
        syncedAt: tradingAccounts.syncedAt,
        connection: brokerConnections.status,
        problem: brokerConnections.problem,
        latencyMs: brokerConnections.latencyMs,
        vpsRegion: brokerConnections.vpsRegion,
        planId: eaSettings.masterPlanId,
        run: {
          startedAt: eaSettings.startedAt,
          checkedAt: eaSettings.checkedAt,
          checkNote: eaSettings.checkNote,
          hasNewerValues: eaSettings.hasUnsyncedChanges,
        },
        runsOn: {
          name: plan.name,
          version: plan.version,
          symbols: plan.symbols,
          timeframe: plan.timeframe,
        },
      })
      .from(tradingAccounts)
      .innerJoin(brokerConnections, eq(brokerConnections.tradingAccountId, tradingAccounts.id))
      .leftJoin(eaSettings, eq(eaSettings.tradingAccountId, tradingAccounts.id))
      .leftJoin(
        eaConfigSnapshots,
        and(eq(eaConfigSnapshots.id, eaSettings.syncedConfigId), eq(eaSettings.status, 'running'))
      )
      .leftJoin(masterPlanVersions, eq(masterPlanVersions.id, eaConfigSnapshots.planVersionId))
      .where(eq(tradingAccounts.customerId, customerId))
      .orderBy(asc(tradingAccounts.createdAt), asc(tradingAccounts.id));

    const openOrders = await tx
      .select({
        id: openPositions.id,
        accountId: openPositions.tradingAccountId,
        ticket: openPositions.ticket,
        symbol: openPositions.symbol,
        side: openPositions.side,
        lot: openPositions.lot,
        openPrice: openPositions.openPrice,
        stopLoss: openPositions.stopLoss,
        takeProfit: openPositions.takeProfit,
        // A broker that reports the equity has taken the swap and commission off the balance already
        profit: sql`${openPositions.profit} + case when ${tradingAccounts.equity} is null
          then ${openPositions.swap} + ${openPositions.commission} else 0 end`.mapWith(Number),
        openedAt: openPositions.openedAt,
      })
      .from(openPositions)
      .innerJoin(tradingAccounts, eq(tradingAccounts.id, openPositions.tradingAccountId))
      .where(eq(tradingAccounts.customerId, customerId))
      .orderBy(desc(openPositions.openedAt));

    const trades = await tx
      .select({
        id: closedTrades.id,
        accountId: closedTrades.tradingAccountId,
        ticket: closedTrades.ticket,
        symbol: closedTrades.symbol,
        side: closedTrades.side,
        lot: closedTrades.lot,
        profit: closedTrades.netProfit,
        openedAt: closedTrades.openedAt,
        closedAt: closedTrades.closedAt,
        planName: closedTrades.planName,
        closeReason: closedTrades.closeReason,
      })
      .from(closedTrades)
      .innerJoin(tradingAccounts, eq(tradingAccounts.id, closedTrades.tradingAccountId))
      .where(eq(tradingAccounts.customerId, customerId))
      .orderBy(desc(closedTrades.closedAt));

    const signals = await tx
      .select({
        id: planSignals.id,
        accountId: planSignals.tradingAccountId,
        planName: planSignals.planName,
        symbol: planSignals.symbol,
        timeframe: planSignals.timeframe,
        barClosedAt: planSignals.barClosedAt,
        checkedAt: planSignals.checkedAt,
        side: planSignals.side,
        outcome: planSignals.outcome,
        reason: planSignals.reason,
        readings: planSignals.readings,
        lot: planSignals.lot,
        entryPrice: planSignals.entryPrice,
        stopLoss: planSignals.stopLoss,
        takeProfit: planSignals.takeProfit,
        loss: planSignals.loss,
        gain: planSignals.gain,
      })
      .from(planSignals)
      .innerJoin(tradingAccounts, eq(tradingAccounts.id, planSignals.tradingAccountId))
      .where(eq(tradingAccounts.customerId, customerId))
      .orderBy(desc(planSignals.barClosedAt), asc(planSignals.symbol))
      .limit(50);

    return {
      profile: person,
      plans: plans.map(({ cockpit, ...row }) => ({
        ...row,
        indicators: row.indicators
          .filter((indicator) => indicator.enabled)
          .map(({ id, code, name }) => ({ id, code, name })),
        trigger: cockpit.trigger ?? null,
        minRewardRisk: cockpit.dayTraderGate.minRewardRisk,
        cannotRun: cannotRun({ ...row, cockpit }),
      })),
      brokers: await tx
        .select(broker)
        .from(brokers)
        .orderBy(asc(brokers.createdAt), asc(brokers.name)),
      accounts: accounts.map(({ run, runsOn, ...account }) => ({
        ...account,
        syncedAt: account.syncedAt?.toISOString() ?? null,
        run: run && runsOn && runOf(run, runsOn),
      })),
      openOrders: openOrders.map((order) => ({
        ...order,
        openedAt: order.openedAt.toISOString(),
      })),
      trades: trades.map((trade) => ({
        ...trade,
        openedAt: trade.openedAt?.toISOString() ?? null,
        closedAt: trade.closedAt.toISOString(),
      })),
      signals: signals.map((signal) => ({
        ...signal,
        barClosedAt: signal.barClosedAt.toISOString(),
        checkedAt: signal.checkedAt.toISOString(),
      })),
    };
  });
}
