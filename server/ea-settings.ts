import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Database, Transaction } from '../db/connect.js';
import {
  customerPlanGrants,
  eaCommands,
  eaSettings,
  masterPlans,
  masterPlanVersions,
  tradingAccounts,
} from '../db/schema.js';
import { riskGuardOfPlan } from '../src/data/riskGuard.js';
import { firstGranted, isLive } from './data.js';

/**
 * For every change to plans, to who may use them and to what an account runs on. They happen one at
 * a time, so each one sees what the last one did. They are rare and short.
 */
export function changePlans<T>(
  db: Database,
  change: (tx: Transaction) => Promise<T>
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('eabym plans'))`);
    return change(tx);
  });
}

/**
 * An account runs only while its owner is active, may use the plan and has a key at the broker.
 * Whatever takes one of them away sets this.
 */
export const stopped = { status: 'stopped', startedAt: null } as const;

/** New values differ from those of the last start. Before the first there is nothing to differ from. */
export const unsyncedNow = sql<boolean>`${eaSettings.syncedConfigId} is not null`;

/**
 * Brings trading accounts in line with the plans their owners may use, after a grant was added or
 * taken away. An account has settings as long as its owner has a plan: the first plan fills them
 * in, and losing the plan in use stops it and moves to the first one left, if there is one.
 */
export async function followGrants(
  tx: Transaction,
  customerIds: string[],
  adminId: string
): Promise<void> {
  const plans = await tx
    .select({
      customerId: customerPlanGrants.customerId,
      id: masterPlans.id,
      indicators: masterPlanVersions.indicators,
      cockpit: masterPlanVersions.cockpit,
      defaultLot: masterPlanVersions.defaultLot,
      defaultRiskPercent: masterPlanVersions.defaultRiskPercent,
      defaultMaxOrders: masterPlanVersions.defaultMaxOrders,
    })
    .from(customerPlanGrants)
    .innerJoin(masterPlans, eq(masterPlans.id, customerPlanGrants.masterPlanId))
    .innerJoin(
      masterPlanVersions,
      and(eq(masterPlanVersions.masterPlanId, masterPlans.id), isLive)
    )
    .where(inArray(customerPlanGrants.customerId, customerIds))
    .orderBy(...firstGranted);

  const accounts = await tx
    .select({
      id: tradingAccounts.id,
      customerId: tradingAccounts.customerId,
      planId: eaSettings.masterPlanId,
      status: eaSettings.status,
    })
    .from(tradingAccounts)
    .leftJoin(eaSettings, eq(eaSettings.tradingAccountId, tradingAccounts.id))
    .where(inArray(tradingAccounts.customerId, customerIds));

  for (const account of accounts) {
    const granted = plans.filter((plan) => plan.customerId === account.customerId);
    if (granted.some((plan) => plan.id === account.planId)) continue;

    const [first] = granted;
    if (first) {
      const values = {
        masterPlanId: first.id,
        personalPlanId: null,
        indicators: first.indicators,
        ...riskGuardOfPlan(first),
      };
      await tx
        .insert(eaSettings)
        .values({ tradingAccountId: account.id, ...values })
        .onConflictDoUpdate({
          target: eaSettings.tradingAccountId,
          set: { ...values, ...stopped, hasUnsyncedChanges: unsyncedNow },
        });
    } else if (account.planId) {
      if (account.status !== 'stopped') {
        await tx
          .insert(eaCommands)
          .values({ tradingAccountId: account.id, type: 'stop', requestedBy: adminId });
      }
      await tx.delete(eaSettings).where(eq(eaSettings.tradingAccountId, account.id));
    }
  }
}
