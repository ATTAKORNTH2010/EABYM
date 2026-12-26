/**
 * Checks the running plans on a bar that has just closed. What they find is only kept: neither this
 * file nor anything it calls can open an order.
 */
import { and, eq } from 'drizzle-orm';
import type { Database, Transaction } from '../db/connect.js';
import {
  brokerConnections,
  eaConfigSnapshots,
  eaSettings,
  masterPlanVersions,
  planSignals,
  tradingAccounts,
} from '../db/schema.js';
import { type CheckedTimeframe, closesBefore, hoursOf } from '../src/data/marketHours.js';
import type { Clock, ClosedBar } from './clock.js';
import { changePlans } from './ea-settings.js';
import { type Connection, connectionTo, ExnessRefusal, snapshotOf } from './exness.js';
import { noteRefusal, openKey, usesKey } from './exness-accounts.js';
import { barsOf, instrumentsOf, marketOf, namesIn } from './exness-market.js';
import { logFailure, Refusal } from './http.js';
import { type Order, orderFor } from './strategy/order.js';
import { evaluate, type Signal } from './strategy/signal.js';

const MINUTE = 60_000;
/** Minutes after the close. Later than this, the price can be far from where the signal was. */
const LATEST = 5;

/** Also those that have stopped since because their market closed */
const startedOn = (db: Database | Transaction, timeframe: CheckedTimeframe) =>
  db
    .select({
      accountNumber: tradingAccounts.accountNumber,
      currency: tradingAccounts.currency,
      connection: brokerConnections,
      startedAt: eaSettings.startedAt,
      /** The values it started with, whatever happened to the plan since */
      config: eaConfigSnapshots,
      plan: masterPlanVersions,
    })
    .from(eaSettings)
    .innerJoin(eaConfigSnapshots, eq(eaConfigSnapshots.id, eaSettings.syncedConfigId))
    .innerJoin(masterPlanVersions, eq(masterPlanVersions.id, eaConfigSnapshots.planVersionId))
    .innerJoin(tradingAccounts, eq(tradingAccounts.id, eaSettings.tradingAccountId))
    .innerJoin(brokerConnections, eq(brokerConnections.tradingAccountId, tradingAccounts.id))
    .where(and(eq(eaSettings.status, 'running'), eq(masterPlanVersions.timeframe, timeframe)));

type Run = Awaited<ReturnType<typeof startedOn>>[number];
/** When its market closes. The bar that closes just then is not checked any more. */
const endOf = ({ startedAt, config }: Run) =>
  hoursOf(config.sessionFilter, startedAt!.getTime()).closes;

/** A plan on an account, and the bar it is checked on */
interface Check {
  run: Run;
  closedAt: number;
  now: () => number;
}

/** Throws when the queue has to bring the message again. What was found the first time stays. */
export async function checkPlans(
  db: Database,
  clock: Clock,
  { timeframe, closedAt }: ClosedBar
): Promise<void> {
  let isDone = false;
  try {
    const started = await startedOn(db, timeframe);
    const due = started.filter(
      (run) => run.startedAt!.getTime() < closedAt && closedAt < endOf(run)
    );
    const { now } = clock;
    const checks = await Promise.all(due.map((run) => checkAccount(db, { run, closedAt, now })));
    isDone = !checks.includes(false);
    const bar = `${timeframe} bar of ${new Date(closedAt).toISOString()}`;
    console.log(`${bar}: ${due.length} plans, ${Math.round((now() - closedAt) / 1000)} s after it closed`);

    const waitsForMore = (run: Run) => closesBefore(timeframe, closedAt, endOf(run)).length > 0;
    if (!started.some(waitsForMore)) {
      await changePlans(db, async (tx) => {
        // Again, as somebody may have just started one
        if (!(await startedOn(tx, timeframe)).some(waitsForMore)) await clock.stop(timeframe);
      });
    }
  } catch (error) {
    logFailure(`Checking ${timeframe} bars`, error);
  }
  // Without the reason, which the queue would write to the log as it is
  if (!isDone) throw new Error('This bar has to be checked again');
}

/** Whether that is all that can be done about this bar */
async function checkAccount(db: Database, check: Check): Promise<boolean> {
  const { accountNumber, connection, config, plan } = check.run;
  const accountId = connection.tradingAccountId;
  const save = (values: Partial<typeof eaSettings.$inferInsert>) =>
    db
      .update(eaSettings)
      .set(values)
      // Not if it was stopped or started anew meanwhile
      .where(
        and(
          eq(eaSettings.tradingAccountId, accountId),
          eq(eaSettings.syncedConfigId, config.id),
          eq(eaSettings.status, 'running')
        )
      );

  try {
    const access = openKey(connection, accountNumber);
    const at = await connectionTo(access, connection.accessPoint, 2 * MINUTE, true);
    if (!connection.accessPoint) {
      await db
        .update(brokerConnections)
        .set({ accessPoint: at.host })
        .where(usesKey(accountId, access.apiKeyId));
    }
    const instruments = await instrumentsOf(at);
    const quiet: string[] = [];
    let failure: unknown;
    // One after the other, or Exness gets too many requests at once
    for (const symbol of namesIn(instruments, plan.symbols)) {
      try {
        const isThere = await checkSymbol(db, check, at, instruments, symbol);
        if (!isThere) quiet.push(symbol);
      } catch (error) {
        failure ??= error; // The other symbols can still be checked
      }
    }
    if (failure) throw failure;
    await save({
      checkedAt: new Date(check.now()),
      checkNote:
        quiet.length > 0 ? `${quiet.join(', ')} ไม่มีแท่งใหม่ ตลาดน่าจะปิดอยู่` : null,
    });
    return true;
  } catch (error) {
    if (error instanceof ExnessRefusal) {
      await noteRefusal(db, accountId, connection.apiKeyId!, error);
    }
    if (error instanceof Refusal) {
      await save({ checkNote: error.message });
      // Asking again helps, unless it is the key or a symbol that the account does not have
      return !(error instanceof ExnessRefusal) || error.reason === 'key';
    }
    logFailure(`Checking a plan on ${plan.timeframe}`, error);
    await save({ checkNote: 'ระบบตรวจไม่สำเร็จ' });
    return false;
  }
}

/** Whether there was a bar */
async function checkSymbol(
  db: Database,
  check: Check,
  at: Connection,
  instruments: string[],
  symbol: string
): Promise<boolean> {
  const { connection, config, plan, currency } = check.run;
  const strategy = { ...plan, indicators: config.indicators };
  const history = await barsOf(at, symbol, strategy, check.closedAt);
  if (!history) return false;
  const signal = evaluate(strategy, history.bars, check.closedAt);
  if (!signal) return true;

  const found = await verdictOn(signal, check, async () => {
    const [market, { account_state: account }] = await Promise.all([
      marketOf(at, instruments, symbol, history.usualSpread, currency),
      snapshotOf(at),
    ]);
    if ('refusal' in market) return market;
    return orderFor(signal, market, account.equity, config, plan.cockpit.dayTraderGate);
  });
  await db
    .insert(planSignals)
    .values({
      ...found,
      tradingAccountId: connection.tradingAccountId,
      configSnapshotId: config.id,
      planName: plan.name,
      symbol,
      timeframe: plan.timeframe,
      barClosedAt: new Date(check.closedAt),
      checkedAt: new Date(check.now()),
      side: signal.side,
      readings: [
        { code: plan.cockpit.trigger!, passed: true, note: signal.trigger },
        ...signal.filters,
      ],
    })
    .onConflictDoNothing();
  return true;
}

type Verdict = Pick<
  typeof planSignals.$inferInsert,
  'outcome' | 'reason' | 'lot' | 'entryPrice' | 'stopLoss' | 'takeProfit' | 'loss' | 'gain'
>;

/** Exness is only asked for the order when nothing else speaks against it */
async function verdictOn(
  { filters }: Signal,
  { closedAt, now }: Check,
  orderNow: () => Promise<Order | { refusal: string }>
): Promise<Verdict> {
  const against = filters.filter(({ passed }) => !passed).map(({ code }) => code);
  if (against.length > 0) {
    return { outcome: 'filtered', reason: `ตัวกรองไม่ผ่าน: ${against.join(', ')}` };
  }
  const late = Math.floor((now() - closedAt) / MINUTE);
  if (late >= LATEST) {
    return { outcome: 'blocked', reason: `ตรวจช้าไป ${late} นาที ราคาอาจไปไกลแล้ว` };
  }
  const order = await orderNow();
  if ('refusal' in order) return { outcome: 'blocked', reason: order.refusal };
  const { lot, entry, stopLoss, takeProfit, loss, gain } = order;
  return { outcome: 'ready', lot, entryPrice: entry, stopLoss, takeProfit, loss, gain };
}
