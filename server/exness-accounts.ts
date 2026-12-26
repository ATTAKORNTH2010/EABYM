/** Connecting a customer's account on Exness's own platform, and keeping its data up to date */
import { and, eq, isNull, lt, min, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { asCustomer, type Database, type Transaction } from '../db/connect.js';
import {
  brokerConnections,
  brokers,
  closedTrades,
  eaSettings,
  openPositions,
  tradingAccounts,
} from '../db/schema.js';
import type { NewApiKey, SessionUser } from '../src/types/api.js';
import { changePlans, followGrants, stopped } from './ea-settings.js';
import { type Access, ExnessRefusal, loadSigningKey, readAccount, type Report } from './exness.js';
import { choiceIsGone, Refusal, text } from './http.js';
import { forgetConnection } from './profile.js';
import { checkSecretsKey, seal, unseal } from './secrets.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const ApiKey = z.object({
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{4,20}$/, 'เลขบัญชีต้องเป็นตัวเลขเท่านั้น'),
  apiKeyId: z
    .string()
    .trim()
    .regex(/^[!-~]{1,200}$/, 'API Key ID ต้องเป็นตัวอักษรอังกฤษ ตัวเลข และเครื่องหมาย ไม่มีเว้นวรรค'),
  privateKey: text(1000),
}) satisfies z.ZodType<NewApiKey>;

/**
 * Adds the account, or replaces the key of one the customer has already. Exness is asked first, so
 * a key that does not open the account changes nothing here.
 */
export async function connectAccount(
  db: Database,
  user: SessionUser,
  { accountNumber, apiKeyId, privateKey }: NewApiKey
): Promise<void> {
  checkSecretsKey();
  const access = { accountNumber, apiKeyId, signingKey: loadSigningKey(privateKey) };
  const report = await readAccount(access, null, null);

  // Adding an account fills in its EA settings from the plans, so no plan may change meanwhile
  await changePlans(db, async (tx) => {
    const account = { brokerId: await exnessBroker(tx), accountNumber, mode: report.mode };
    const [known] = await tx
      .select({ id: tradingAccounts.id })
      .from(tradingAccounts)
      .where(
        and(
          eq(tradingAccounts.customerId, user.id),
          eq(tradingAccounts.brokerId, account.brokerId),
          eq(tradingAccounts.accountNumber, account.accountNumber),
          eq(tradingAccounts.mode, account.mode)
        )
      );
    const [{ id }] = known
      ? [known]
      : await tx
          .insert(tradingAccounts)
          .values({ ...account, customerId: user.id, label: report.name ?? 'บัญชี Exness' })
          .returning({ id: tradingAccounts.id });

    const connection = { ...seal(privateKey, id), passwordSavedAt: new Date(), apiKeyId };
    await tx
      .insert(brokerConnections)
      .values({ tradingAccountId: id, ...connection })
      .onConflictDoUpdate({ target: brokerConnections.tradingAccountId, set: connection });
    await followGrants(tx, [user.id], user.id);
    await saveReport(tx, id, apiKeyId, report);
  });
}

/** Offered to everybody, and added when the first account needs it */
async function exnessBroker(tx: Transaction): Promise<string> {
  const exness = { name: 'Exness', shortCode: 'EX', platform: 'API' } as const;
  await tx.insert(brokers).values(exness).onConflictDoNothing();
  const [{ id }] = await tx
    .select({ id: brokers.id })
    .from(brokers)
    .where(
      and(
        eq(brokers.name, exness.name),
        eq(brokers.platform, exness.platform),
        isNull(brokers.ownerCustomerId)
      )
    );
  return id;
}

/**
 * Asks Exness for what is new. If that fails, the account keeps the data it had and the time it is
 * from, and says why.
 */
export async function refreshAccount(
  db: Database,
  user: SessionUser,
  accountId: string
): Promise<void> {
  const { accountNumber, syncedAt } = await ownAccount(db, user, accountId);
  const [connection] = await db
    .select()
    .from(brokerConnections)
    .where(eq(brokerConnections.tradingAccountId, accountId));
  const apiKeyId = connection?.apiKeyId;
  if (!apiKeyId) throw new Refusal(409, 'บัญชีนี้ยังไม่ได้ใส่ API Key');
  // Two pages of the same person do not have to ask Exness twice
  if (syncedAt && Date.now() - syncedAt.getTime() < 5_000) return;

  try {
    const access = openKey(connection, accountNumber);
    const since = syncedAt && (await startOfNews(db, accountId, syncedAt));
    const report = await readAccount(access, connection.accessPoint, since);
    await db.transaction((tx) => saveReport(tx, accountId, apiKeyId, report));
  } catch (error) {
    if (!(error instanceof ExnessRefusal)) throw error;
    await noteRefusal(db, accountId, apiKeyId, error);
  }
}

/** Keeps why Exness gave nothing, for the screens and for the next attempt */
export async function noteRefusal(
  db: Database,
  accountId: string,
  apiKeyId: string,
  { reason, message }: ExnessRefusal
): Promise<void> {
  await db
    .update(brokerConnections)
    .set({
      status: reason === 'key' ? 'disconnected' : 'reconnecting',
      problem: message,
      // The account may have moved to another host: look it up next time
      ...(reason === 'host' && { accessPoint: null }),
    })
    .where(usesKey(accountId, apiKeyId));
}

/** Nothing if the key was replaced or deleted while Exness was asked */
export const usesKey = (accountId: string, apiKeyId: string) =>
  and(eq(brokerConnections.tradingAccountId, accountId), eq(brokerConnections.apiKeyId, apiKeyId));

/** Deletes the key, which stops the plan. The account stays, with the data it had. */
export async function disconnectAccount(
  db: Database,
  user: SessionUser,
  accountId: string
): Promise<void> {
  await ownAccount(db, user, accountId);
  await changePlans(db, async (tx) => {
    await tx.update(eaSettings).set(stopped).where(eq(eaSettings.tradingAccountId, accountId));
    await forgetConnection(tx, accountId);
  });
}

export async function ownAccount(db: Database, user: SessionUser, accountId: string) {
  const [account] = await asCustomer(db, user.id, (tx) =>
    tx
      .select({ accountNumber: tradingAccounts.accountNumber, syncedAt: tradingAccounts.syncedAt })
      .from(tradingAccounts)
      .where(eq(tradingAccounts.id, accountId))
  );
  if (!account) throw choiceIsGone();
  return account;
}

/** For an account that has a key */
export function openKey(
  connection: typeof brokerConnections.$inferSelect,
  accountNumber: string
): Access {
  const privateKey = unseal(connection, connection.tradingAccountId);
  if (!privateKey) {
    throw new ExnessRefusal('key', 'ระบบเปิดอ่าน API Key ที่เก็บไว้ไม่ได้ กรุณาใส่ API Key ใหม่');
  }
  return {
    accountNumber,
    apiKeyId: connection.apiKeyId!,
    signingKey: loadSigningKey(privateKey),
  };
}

/**
 * Where the history has to start to complete every order closed since the last report: before it was
 * opened. The day on top is for deals that reach the history late.
 */
async function startOfNews(db: Database, accountId: string, syncedAt: Date): Promise<Date> {
  const [{ oldest }] = await db
    .select({ oldest: min(openPositions.openedAt) })
    .from(openPositions)
    .where(eq(openPositions.tradingAccountId, accountId));
  return new Date(Math.min(syncedAt.getTime() - DAY, (oldest?.getTime() ?? Infinity) - MINUTE));
}

/** One command to Postgres takes 65,535 values, which a month of trades can go over */
function inParts<Item>(items: Item[]): Item[][] {
  const parts: Item[][] = [];
  for (let at = 0; at < items.length; at += 1000) parts.push(items.slice(at, at + 1000));
  return parts;
}

async function saveReport(
  tx: Transaction,
  accountId: string,
  apiKeyId: string,
  report: Report
): Promise<void> {
  const { host, takenAt, latencyMs, account, positions, trades } = report;
  const connected = await tx
    .update(brokerConnections)
    .set({
      status: 'connected',
      problem: null,
      accessPoint: host,
      latencyMs,
      lastHeartbeatAt: takenAt,
    })
    .where(usesKey(accountId, apiKeyId))
    .returning({ accountId: brokerConnections.tradingAccountId });
  if (connected.length === 0) return;

  const updated = await tx
    .update(tradingAccounts)
    .set({ ...account, syncedAt: takenAt })
    .where(
      and(
        eq(tradingAccounts.id, accountId),
        or(isNull(tradingAccounts.syncedAt), lt(tradingAccounts.syncedAt, takenAt))
      )
    )
    .returning({ id: tradingAccounts.id });
  if (updated.length === 0) return; // Another page was faster, with newer data

  const before = await tx
    .delete(openPositions)
    .where(eq(openPositions.tradingAccountId, accountId))
    .returning();
  for (const part of inParts(positions)) {
    await tx
      .insert(openPositions)
      .values(part.map((position) => ({ ...position, tradingAccountId: accountId })));
  }

  for (const part of inParts(trades.filter((trade) => trade.openedAt))) {
    await tx
      .insert(closedTrades)
      .values(part.map((trade) => ({ ...trade, tradingAccountId: accountId })))
      .onConflictDoUpdate({
        target: [closedTrades.tradingAccountId, closedTrades.dealId],
        // All that can still reach the history after the closing itself
        set: {
          swap: sql`excluded.swap`,
          commission: sql`excluded.commission`,
          closeReason: sql`excluded.close_reason`,
        },
      });
  }
  // Opened before the history starts: what was known while it was open completes it. Not again
  // later, when nothing is known about it any more.
  for (const part of inParts(trades.filter((trade) => !trade.openedAt))) {
    await tx
      .insert(closedTrades)
      .values(
        part.map((trade) => {
          const open = before.find(({ ticket }) => ticket === trade.ticket);
          return {
            ...trade,
            tradingAccountId: accountId,
            side: open?.side ?? trade.side,
            openPrice: open?.openPrice,
            openedAt: open?.openedAt,
          };
        })
      )
      .onConflictDoNothing();
  }
}
