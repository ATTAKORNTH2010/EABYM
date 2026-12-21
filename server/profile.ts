/** What customers change about themselves. The database refuses rows that are not theirs. */
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { asCustomer, type Database, type Transaction } from '../db/connect.js';
import { brokerConnections, brokers, customers, tradingAccounts, users } from '../db/schema.js';
import type { NewBroker, ProfileChange, SessionUser } from '../src/types/api.js';
import { shortName } from './customers.js';
import { choiceIsGone, optionalText, text } from './http.js';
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
  const [broker] = await tx
    .select({ server: brokers.server })
    .from(brokers)
    .where(eq(brokers.id, brokerId));
  if (!broker) throw choiceIsGone();
  const moved = await tx
    .update(tradingAccounts)
    .set({ brokerId, server: broker.server })
    .where(eq(tradingAccounts.id, accountId))
    .returning({ id: tradingAccounts.id });
  if (moved.length === 0) throw choiceIsGone();
}

/** The saved state and MT4/MT5 password belong to the broker the account has just left */
async function forgetConnection(db: Database, accountId: string): Promise<void> {
  await db
    .update(brokerConnections)
    .set({
      status: 'disconnected',
      latencyMs: null,
      vpsRegion: null,
      lastHeartbeatAt: null,
      passwordCiphertext: null,
      passwordIv: null,
      passwordTag: null,
      passwordKeyVersion: null,
      passwordSavedAt: null,
    })
    .where(eq(brokerConnections.tradingAccountId, accountId));
}
