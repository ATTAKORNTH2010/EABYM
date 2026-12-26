/** The Start and Stop buttons: which plan an account runs on, and from when to when */
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Database, Transaction } from '../db/connect.js';
import {
  brokerConnections,
  customerPlanGrants,
  customers,
  eaConfigSnapshots,
  eaSettings,
  masterPlanVersions,
  tradingAccounts,
} from '../db/schema.js';
import type { CheckedTimeframe } from '../src/data/marketHours.js';
import { riskGuardOfPlan } from '../src/data/riskGuard.js';
import type { PlanChoice as Choice, SessionUser } from '../src/types/api.js';
import type { Clock } from './clock.js';
import { cannotRun, isLive } from './data.js';
import { changePlans, stopped } from './ea-settings.js';
import { connectionTo } from './exness.js';
import { openKey, ownAccount } from './exness-accounts.js';
import { instrumentsOf, namesIn } from './exness-market.js';
import { choiceIsGone, Refusal } from './http.js';

export const PlanChoice = z.object({ planId: z.uuid() }) satisfies z.ZodType<Choice>;

/** Keeps the values the plan has now, and checks the bars that close from here on */
export async function startPlan(
  db: Database,
  clock: Clock,
  user: SessionUser,
  accountId: string,
  { planId }: Choice
): Promise<void> {
  const { connection, accountNumber, plan } = await readyToStart(db, user, accountId, planId);
  // Before the lock, as everybody who changes a plan would have to wait for Exness
  const access = openKey(connection, accountNumber);
  const at = await connectionTo(access, connection.accessPoint, 15_000);
  namesIn(await instrumentsOf(at), plan.symbols);

  await changePlans(db, async (tx) => {
    // Again, as the plan, the key or the customer can have changed meanwhile
    const { plan: version } = await readyToStart(tx, user, accountId, planId);
    const values = { indicators: version.indicators, ...riskGuardOfPlan(version) };
    const [config] = await tx
      .insert(eaConfigSnapshots)
      .values({
        ...values,
        tradingAccountId: accountId,
        planVersionId: version.id,
        configHash: version.configHash,
        createdBy: user.id,
      })
      .returning({ id: eaConfigSnapshots.id });
    await tx
      .update(eaSettings)
      .set({
        ...values,
        masterPlanId: planId,
        personalPlanId: null,
        syncedConfigId: config.id,
        hasUnsyncedChanges: false,
        status: 'running',
        startedAt: new Date(),
        checkedAt: null,
        checkNote: null,
      })
      .where(eq(eaSettings.tradingAccountId, accountId));
    await clock.start(version.timeframe as CheckedTimeframe);
  });
}

async function readyToStart(
  db: Database | Transaction,
  user: SessionUser,
  accountId: string,
  planId: string
) {
  const [found] = await db
    .select({
      accountNumber: tradingAccounts.accountNumber,
      connection: brokerConnections,
      status: eaSettings.status,
      plan: masterPlanVersions,
    })
    .from(tradingAccounts)
    .innerJoin(customers, eq(customers.userId, tradingAccounts.customerId))
    .innerJoin(brokerConnections, eq(brokerConnections.tradingAccountId, tradingAccounts.id))
    .innerJoin(eaSettings, eq(eaSettings.tradingAccountId, tradingAccounts.id))
    .innerJoin(customerPlanGrants, eq(customerPlanGrants.customerId, tradingAccounts.customerId))
    .innerJoin(
      masterPlanVersions,
      and(eq(masterPlanVersions.masterPlanId, customerPlanGrants.masterPlanId), isLive)
    )
    .where(
      and(
        eq(tradingAccounts.id, accountId),
        eq(tradingAccounts.customerId, user.id),
        eq(customers.status, 'active'),
        eq(customerPlanGrants.masterPlanId, planId)
      )
    );
  if (!found) throw choiceIsGone();
  if (!found.connection.apiKeyId) throw new Refusal(409, 'บัญชีนี้ยังไม่ได้ใส่ API Key');
  if (found.status !== 'stopped') {
    throw new Refusal(409, 'บัญชีนี้มี Plan ทำงานอยู่ กรุณาหยุดก่อนแล้วเริ่มใหม่');
  }
  const problem = cannotRun(found.plan);
  if (problem) throw new Refusal(409, problem);
  return found;
}

/** The clock goes on until the next close, when checkPlans() finds nobody on it */
export async function stopPlan(
  db: Database,
  user: SessionUser,
  accountId: string
): Promise<void> {
  await ownAccount(db, user, accountId);
  await db.update(eaSettings).set(stopped).where(eq(eaSettings.tradingAccountId, accountId));
}
