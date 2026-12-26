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
  sessionFilter,
  tradingAccounts,
} from '../db/schema.js';
import { type CheckedTimeframe, hoursOf, marketProblem } from '../src/data/marketHours.js';
import { riskGuardOfPlan } from '../src/data/riskGuard.js';
import { formatMoment } from '../src/format.js';
import type { PlanChoice as Choice, SessionUser } from '../src/types/api.js';
import type { Clock } from './clock.js';
import { cannotRun, isLive } from './data.js';
import { changePlans, stopped } from './ea-settings.js';
import { connectionTo } from './exness.js';
import { openKey, ownAccount } from './exness-accounts.js';
import { instrumentsOf, namesIn } from './exness-market.js';
import { choiceIsGone, Refusal } from './http.js';

export const PlanChoice = z.object({
  planId: z.uuid(),
  session: z.enum(sessionFilter.enumValues),
}) satisfies z.ZodType<Choice>;

/** Keeps the values the plan has now, and checks the bars from here on until the market closes */
export async function startPlan(
  db: Database,
  clock: Clock,
  user: SessionUser,
  accountId: string,
  choice: Choice
): Promise<void> {
  const ready = await readyToStart(db, clock.now(), user, accountId, choice);
  const { connection, accountNumber, plan } = ready;
  // Before the lock, as everybody who changes a plan would have to wait for Exness
  const access = openKey(connection, accountNumber);
  const at = await connectionTo(access, connection.accessPoint, 15_000);
  namesIn(await instrumentsOf(at), plan.symbols);

  await changePlans(db, async (tx) => {
    // Again, as the plan, the key or the customer can have changed meanwhile
    const now = clock.now();
    const { plan: version } = await readyToStart(tx, now, user, accountId, choice);
    const values = {
      indicators: version.indicators,
      ...riskGuardOfPlan(version),
      sessionFilter: choice.session,
    };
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
        masterPlanId: choice.planId,
        personalPlanId: null,
        syncedConfigId: config.id,
        hasUnsyncedChanges: false,
        status: 'running',
        startedAt: new Date(now),
        checkedAt: null,
        checkNote: null,
      })
      .where(eq(eaSettings.tradingAccountId, accountId));
    await clock.start(version.timeframe as CheckedTimeframe);
  });
}

async function readyToStart(
  db: Database | Transaction,
  now: number,
  user: SessionUser,
  accountId: string,
  { planId, session }: Choice
) {
  const [found] = await db
    .select({
      accountNumber: tradingAccounts.accountNumber,
      connection: brokerConnections,
      startedAt: eaSettings.startedAt,
      lastSession: eaConfigSnapshots.sessionFilter,
      plan: masterPlanVersions,
    })
    .from(tradingAccounts)
    .innerJoin(customers, eq(customers.userId, tradingAccounts.customerId))
    .innerJoin(brokerConnections, eq(brokerConnections.tradingAccountId, tradingAccounts.id))
    .innerJoin(eaSettings, eq(eaSettings.tradingAccountId, tradingAccounts.id))
    .leftJoin(eaConfigSnapshots, eq(eaConfigSnapshots.id, eaSettings.syncedConfigId))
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
  const { startedAt, lastSession } = found;
  if (startedAt && lastSession && now < hoursOf(lastSession, startedAt.getTime()).closes) {
    throw new Refusal(409, 'บัญชีนี้มี Plan ทำงานอยู่ กรุณาหยุดก่อนแล้วเริ่มใหม่');
  }
  const problem =
    cannotRun(found.plan) ??
    marketProblem(session, found.plan.timeframe as CheckedTimeframe, now, formatMoment);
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
