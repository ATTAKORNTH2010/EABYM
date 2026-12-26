/** What customers change about themselves. The database refuses rows that are not theirs. */
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { asCustomer, type Database, type Transaction } from '../db/connect.js';
import { brokerConnections, brokers, customers, tradingAccounts, users } from '../db/schema.js';
import type { NewBroker, ProfileChange, SessionUser } from '../src/types/api.js';
import { shortName } from './customers.js';
import { choiceIsGone, optionalText, Refusal, text } from './http.js';
import { confirmPassword } from './sign-in.js';

export const Profile = z.object({
  fullName: text(120),
  phone: optionalText(40),
  email: z.email().max(254),
  currentPassword: z.string().trim().max(200).optional(),
}) satisfies z.ZodType<ProfileChange>;

export const BrokerChoice = z.object({ brokerId: z.uuid() });

export const OwnBroker = z.object({
  accountId: z.uuid(),
  name: text(80),
  platform: z.enum(['MT5', 'MT4', 'cTrader']),
  server: text(120),
  leverage: z.int().min(1).max(5000),
}) satisfies z.ZodType<NewBroker>;

export async function changeProfile(
  db: Database,
  user: SessionUser,
  { fullName, phone, email, currentPassword }: ProfileChange
): Promise<void> {
  if (email !== user.email) await confirmPassword(db, user, currentPassword);
  const displayName = fullName === user.fullName ? user.displayName : shortName(fullName);
  await asCustomer(db, user.id, async (tx) => {
    await tx.update(users).set({ email, fullName, displayName }).where(eq(users.id, user.id));
    await tx.update(customers).set({ phone }).where(eq(customers.userId, user.id));
  });
}

export async function chooseBroker(
  db: Database,
  user: SessionUser,
  accountId: string,
  { brokerId }: z.infer<typeof BrokerChoice>
): Promise<void> {
  await asCustomer(db, user.id, (tx) => moveAccount(tx, accountId, brokerId));
  await forgetConnection(db, accountId);
}

/** Adds a broker that only this customer sees, and moves the account to it */
export async function addBroker(
  db: Database,
  user: SessionUser,
  { accountId, ...input }: NewBroker
): Promise<void> {
  await asCustomer(db, user.id, async (tx) => {
    const [{ id }] = await tx
      .insert(brokers)
      .values({
        ...input,
        ownerCustomerId: user.id,
        shortCode: input.name.slice(0, 2).toUpperCase(),
      })
      .returning({ id: brokers.id });
    await moveAccount(tx, accountId, id);
  });
  await forgetConnection(db, accountId);
}

async function moveAccount(tx: Transaction, accountId: string, brokerId: string): Promise<void> {
  const [from] = await tx
    .select({ platform: brokers.platform })
    .from(tradingAccounts)
    .innerJoin(brokers, eq(brokers.id, tradingAccounts.brokerId))
    .where(eq(tradingAccounts.id, accountId));
  const [to] = await tx
    .select({ platform: brokers.platform, server: brokers.server })
    .from(brokers)
    .where(eq(brokers.id, brokerId));
  if (!from || !to) throw choiceIsGone();
  // Such an account comes from exness-accounts.ts and exists nowhere else
  if (from.platform === 'API' || to.platform === 'API') {
    throw new Refusal(409, 'บัญชีบนแพลตฟอร์ม Exness ย้ายไปหรือย้ายมาจากโบรกเกอร์อื่นไม่ได้');
  }
  await tx
    .update(tradingAccounts)
    .set({ brokerId, server: to.server })
    .where(eq(tradingAccounts.id, accountId));
}

/** The saved state and the password or API key belong to the broker the account leaves */
export async function forgetConnection(
  db: Database | Transaction,
  accountId: string
): Promise<void> {
  await db
    .update(brokerConnections)
    .set({
      status: 'disconnected',
      problem: null,
      latencyMs: null,
      vpsRegion: null,
      lastHeartbeatAt: null,
      accessPoint: null,
      apiKeyId: null,
      passwordCiphertext: null,
      passwordIv: null,
      passwordTag: null,
      passwordKeyVersion: null,
      passwordSavedAt: null,
    })
    .where(eq(brokerConnections.tradingAccountId, accountId));
}
