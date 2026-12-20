/**
 * Fills the Preview database with the prototype's sample data, replacing everything in it.
 * Refuses to touch a database that is not labelled "preview". Run it with: npm run db:seed
 */
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { Client } from 'pg';
import { computePlanConfigHash, createDefaultCockpitPreset } from '../src/data/knowledgeLibrary';
import {
  ADMIN_ACCOUNT,
  INITIAL_ACCOUNTS,
  INITIAL_BROKERS,
  INITIAL_CUSTOMERS,
  INITIAL_ENGINE_LOGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_NOTIFICATION_SETTINGS,
  INITIAL_POSITIONS,
  INITIAL_RISK_GUARD,
  INITIAL_TRADE_HISTORY,
  MASTER_PLANS,
} from '../src/data/mockData';
import type { MasterPlan, RiskGuardConfig, UserProfile } from '../src/types/trading';
import { connectionString, toDatabase } from './connect.js';
import { readLabel } from './migrate.js';
import { hashPassword } from './password.js';
import * as tables from './schema.js';

/** Default plans are the same as TIER_DEFAULT_PLANS in AdminRegisterView.tsx */
const TIERS: Record<UserProfile['tier'], { code: string; planIds: string[] }> = {
  Starter: { code: 'starter', planIds: ['plan-steady-trend'] },
  'Pro Trader': { code: 'pro_trader', planIds: ['plan-gold-scalper', 'plan-steady-trend'] },
  'VIP Institutional': {
    code: 'vip_institutional',
    planIds: MASTER_PLANS.map((plan) => plan.id),
  },
};

const MONTHS = 'ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.'.split(' ');

/** '14 ม.ค. 2026' or '05 ธ.ค.' to '2026-01-14' */
function toDate(thai: string): string {
  const [day, month, year = '2026'] = thai.trim().split(' ');
  return `${year}-${String(MONTHS.indexOf(month) + 1).padStart(2, '0')}-${day}`;
}

/** '05 ธ.ค. 08:15', 'เมื่อวาน 21:10 น.' or '11:42:18'. The sample was written on 5 December 2026. */
function toMoment(thai: string): Date {
  const [time] = /\d\d:\d\d(:\d\d)?/.exec(thai) ?? [];
  if (!time) throw new Error(`No time in "${thai}"`);
  const day = thai.startsWith('เมื่อวาน')
    ? '2026-12-04'
    : /^\d\d /.test(thai)
      ? toDate(thai.slice(0, thai.indexOf(time)))
      : '2026-12-05';
  return new Date(`${day}T${time}+07:00`);
}

/** Same as defaultRiskGuardForPlan in TradingContext.tsx */
function riskGuardOf(plan: MasterPlan): RiskGuardConfig {
  const gate = plan.cockpit?.dayTraderGate;
  return {
    ...INITIAL_RISK_GUARD,
    fixedLot: plan.defaultLot,
    riskPercentPerTrade: plan.defaultRiskPercent,
    maxOpenOrders: plan.defaultMaxOrders,
    ...(gate && {
      maxTradesPerDay: gate.maxTradesPerDay,
      minRewardRisk: gate.minRewardRisk,
      maxSpreadX: gate.maxSpreadX,
      flatBy: gate.flatBy,
    }),
  };
}

const withoutHash = (ticket: string) => ticket.replace('#', '');

export async function seed(client: Client): Promise<void> {
  const { label } = await readLabel(client);
  if (label !== 'preview') {
    throw new Error(`Sample data is for the preview database. This one is: ${label ?? 'not labelled'}.`);
  }

  const ids = new Map<string, string>();
  /** The database id for an id in mockData.ts */
  const idOf = (mockId: string) => {
    const id = ids.get(mockId) ?? randomUUID();
    ids.set(mockId, id);
    return id;
  };
  const people = [
    { ...ADMIN_ACCOUNT, role: 'admin' as const, email: 'admin@example.com' },
    // Made-up contact details: the ones in mockData.ts could belong to real people
    ...INITIAL_CUSTOMERS.map((customer, i) => ({
      ...customer,
      role: 'customer' as const,
      email: `customer${i + 1}@example.com`,
    })),
  ];
  const passwordHashes = await Promise.all(people.map((person) => hashPassword(person.password)));
  const adminId = idOf(ADMIN_ACCOUNT.id);

  await toDatabase(client).transaction(async (tx) => {
    // Reaches every table but package_tiers, which the migrations fill
    await tx.execute(sql`truncate users, master_plans, brokers cascade`);

    await tx.insert(tables.users).values(
      people.map((person, i) => ({
        id: idOf(person.id),
        memberCode: person.id,
        role: person.role,
        email: person.email,
        fullName: person.fullName,
        displayName: person.displayName,
        passwordHash: passwordHashes[i],
        mustChangePassword: false,
      }))
    );
    await tx.insert(tables.customers).values(
      INITIAL_CUSTOMERS.map((customer, i) => ({
        userId: idOf(customer.id),
        packageTierCode: TIERS[customer.tier].code,
        status: customer.status,
        subscriptionExpiresOn: toDate(customer.subscriptionExpiry),
        joinedOn: toDate(customer.joinedDate),
        phone: `000-000-000${i + 1}`,
        lineHandle: `@sample_line_${i + 1}`,
        telegramHandle: customer.telegramConnected ? `@sample_telegram_${i + 1}` : null,
        kycVerified: customer.kycVerified,
        registeredBy: adminId,
        notes: customer.notes,
      }))
    );

    await tx.insert(tables.masterPlans).values(
      MASTER_PLANS.map((plan) => ({
        id: idOf(plan.id),
        createdAt: toMoment(`${plan.updatedAt} 09:00`),
      }))
    );
    await tx.insert(tables.masterPlanVersions).values(
      MASTER_PLANS.map(({ id, version, updatedAt, activeSubscribers: _counted, ...plan }) => ({
        ...plan,
        masterPlanId: idOf(id),
        revision: 1,
        versionLabel: version,
        cockpit: plan.cockpit ?? createDefaultCockpitPreset(),
        configHash: computePlanConfigHash({ ...plan, version }),
        createdBy: adminId,
        createdAt: toMoment(`${updatedAt} 09:00`),
      }))
    );
    await tx.insert(tables.packageTierPlans).values(
      Object.values(TIERS).flatMap(({ code, planIds }) =>
        planIds.map((planId) => ({ packageTierCode: code, masterPlanId: idOf(planId) }))
      )
    );
    await tx.insert(tables.customerPlanGrants).values(
      INITIAL_CUSTOMERS.flatMap((customer) =>
        customer.allowedPlanIds.map((planId) => ({
          customerId: idOf(customer.id),
          masterPlanId: idOf(planId),
          grantedBy: adminId,
        }))
      )
    );

    const brokerOf = new Map(INITIAL_BROKERS.map((broker) => [broker.id, broker]));
    await tx.insert(tables.brokers).values(
      INITIAL_BROKERS.map((broker) => ({
        id: idOf(broker.id),
        name: broker.name,
        shortCode: broker.shortCode,
        platform: broker.platform,
        server: broker.server,
        accountType: broker.accountType,
        leverage: Number(broker.leverage.replace('1:', '')),
        commissionPerLot: broker.commissionPerLot,
        avgSpreadPips: broker.avgSpreadPips,
      }))
    );
    const now = toMoment(INITIAL_ENGINE_LOGS[0].time);
    await tx.insert(tables.tradingAccounts).values(
      INITIAL_ACCOUNTS.map(({ id, customerId, brokerId, lastSynced: _text, ...account }) => ({
        ...account,
        id: idOf(id),
        customerId: idOf(customerId),
        brokerId: idOf(brokerId),
        server: brokerOf.get(brokerId)?.server,
        syncedAt: now,
      }))
    );
    await tx.insert(tables.brokerConnections).values(
      INITIAL_ACCOUNTS.map((account) => ({
        tradingAccountId: idOf(account.id),
        status: brokerOf.get(account.brokerId)?.status,
        latencyMs: brokerOf.get(account.brokerId)?.latencyMs,
        vpsRegion: brokerOf.get(account.brokerId)?.vpsRegion,
        lastHeartbeatAt: now,
      }))
    );

    // As after sign-in: the first granted plan, with the plan's own values, stopped
    await tx.insert(tables.eaSettings).values(
      INITIAL_ACCOUNTS.map((account) => {
        const owner = INITIAL_CUSTOMERS.find((customer) => customer.id === account.customerId)!;
        const plan = MASTER_PLANS.find(({ id }) => id === owner.allowedPlanIds[0])!;
        return {
          tradingAccountId: idOf(account.id),
          masterPlanId: idOf(plan.id),
          indicators: plan.indicators,
          ...riskGuardOf(plan),
        };
      })
    );
    const mainAccountId = idOf(INITIAL_ACCOUNTS[0].id);
    await tx.insert(tables.engineLogs).values(
      INITIAL_ENGINE_LOGS.map((log) => ({
        tradingAccountId: mainAccountId,
        level: log.level,
        message: log.message,
        loggedAt: toMoment(log.time),
      }))
    );

    await tx.insert(tables.openPositions).values(
      INITIAL_POSITIONS.map(({ id: _id, accountId, ticket, openTime, ...position }) => ({
        ...position,
        tradingAccountId: idOf(accountId),
        ticket: withoutHash(ticket),
        openedAt: toMoment(openTime),
      }))
    );
    await tx.insert(tables.closedTrades).values(
      INITIAL_TRADE_HISTORY.map((trade) => ({
        tradingAccountId: idOf(trade.accountId),
        ticket: withoutHash(trade.ticket),
        symbol: trade.symbol,
        side: trade.side,
        lot: trade.lot,
        profit: trade.profit,
        openedAt: toMoment(trade.openTime),
        closedAt: toMoment(trade.closeTime),
        closeReason: trade.closeReason,
        planName: trade.planName,
      }))
    );

    // The prototype shows one list to everybody; every item in it is about the first customer
    await tx.insert(tables.notifications).values(
      INITIAL_NOTIFICATIONS.map((item) => ({
        recipientId: idOf(INITIAL_CUSTOMERS[0].id),
        category: item.category,
        severity: item.severity,
        title: item.title,
        message: item.message,
        symbol: item.symbol,
        amount: item.amount,
        createdAt: toMoment(item.timestamp),
        readAt: item.read ? now : null,
      }))
    );
    const { channels, events, thresholds, quietHours } = INITIAL_NOTIFICATION_SETTINGS;
    await tx.insert(tables.notificationSettings).values(
      people.map((person) => ({
        userId: idOf(person.id),
        webPush: channels.webPush,
        line: channels.lineNotify,
        telegram: channels.telegram,
        email: channels.email,
        ...events,
        ...thresholds,
        quietHoursEnabled: quietHours.enabled,
        quietHoursStart: quietHours.start,
        quietHoursEnd: quietHours.end,
        quietHoursAllowCritical: quietHours.allowCritical,
      }))
    );
  });
}

if (import.meta.main) {
  const client = new Client({ connectionString: connectionString('DATABASE_URL_UNPOOLED') });
  await client.connect();
  try {
    await seed(client);
    console.log('The preview database now holds the sample data.');
  } finally {
    await client.end();
  }
}
