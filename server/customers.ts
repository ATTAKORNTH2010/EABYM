/** Admin Register: registering customers, their plans, suspending them and resetting passwords */
import { randomInt } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { Database, Transaction } from '../db/connect.js';
import { hashPassword, temporaryPassword } from '../db/password.js';
import {
  brokerConnections,
  brokers,
  customerPlanGrants,
  customers,
  notificationSettings,
  sessions,
  tradingAccounts,
  users,
} from '../db/schema.js';
import type { NewCustomer } from '../src/types/api.js';
import { changePlans, followGrants } from './ea-settings.js';
import { choiceIsGone, optionalText, text } from './http.js';
import { refuseDeleted } from './plans.js';
import { resetPassword } from './sign-in.js';

export const Registration = z.object({
  fullName: text(120),
  email: z.email().max(254),
  phone: optionalText(40),
  tierCode: text(60),
  subscriptionExpiresOn: z.iso.date(),
  kycVerified: z.boolean(),
  lineHandle: optionalText(80),
  telegramHandle: optionalText(80),
  brokerId: z.uuid(),
  accountNumber: text(40),
  accountLabel: optionalText(80),
  accountMode: z.enum(['real', 'demo']),
  initialBalance: z.number().min(0).max(1_000_000_000),
  planIds: z.array(z.uuid()),
  notes: optionalText(2000),
}) satisfies z.ZodType<NewCustomer>;

export const StatusChange = z.object({ status: z.enum(['active', 'suspended']) });

/** 'อรรถกร ธนากุล' to 'อรรถกร ธ.', and 'สมชาย แก้วมณี' to 'สมชาย ก.' because แ is a vowel */
export function shortName(fullName: string): string {
  const [first, second = ''] = fullName.split(/\s+/);
  const initial = second.replace(/^[เแโใไ]/, '').slice(0, 1);
  return initial ? `${first} ${initial}.` : first;
}

/** Not in sequence, so a code does not tell how many customers there are */
async function freeMemberCode(tx: Transaction): Promise<string> {
  const memberCode = `EABYM-${randomInt(10_000, 100_000)}`;
  const taken = await tx.$count(users, eq(users.memberCode, memberCode));
  return taken ? freeMemberCode(tx) : memberCode;
}

export async function register(
  db: Database,
  adminId: string,
  input: NewCustomer
): Promise<{ customerId: string; temporaryPassword: string }> {
  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);

  const customerId = await changePlans(db, async (tx) => {
    await refuseDeleted(tx, input.planIds);
    const [broker] = await tx
      .select({ server: brokers.server })
      .from(brokers)
      .where(and(eq(brokers.id, input.brokerId), isNull(brokers.ownerCustomerId)));
    if (!broker) throw choiceIsGone();

    const [{ id }] = await tx
      .insert(users)
      .values({
        memberCode: await freeMemberCode(tx),
        role: 'customer',
        email: input.email,
        fullName: input.fullName,
        displayName: shortName(input.fullName),
        passwordHash,
      })
      .returning({ id: users.id });
    await tx.insert(customers).values({
      userId: id,
      packageTierCode: input.tierCode,
      subscriptionExpiresOn: input.subscriptionExpiresOn,
      phone: input.phone,
      lineHandle: input.lineHandle,
      telegramHandle: input.telegramHandle,
      kycVerified: input.kycVerified,
      registeredBy: adminId,
      notes: input.notes,
    });
    await tx.insert(notificationSettings).values({ userId: id });

    const [account] = await tx
      .insert(tradingAccounts)
      .values({
        customerId: id,
        brokerId: input.brokerId,
        server: broker.server,
        accountNumber: input.accountNumber,
        label: input.accountLabel ?? 'พอร์ตหลัก',
        mode: input.accountMode,
        balance: input.initialBalance,
        dailyStartEquity: input.initialBalance,
        totalDeposits: input.initialBalance,
      })
      .returning({ id: tradingAccounts.id });
    await tx.insert(brokerConnections).values({ tradingAccountId: account.id });

    await grant(tx, adminId, id, input.planIds);
    return id;
  });
  return { customerId, temporaryPassword: password };
}

async function grant(
  tx: Transaction,
  adminId: string,
  customerId: string,
  planIds: string[]
): Promise<void> {
  if (planIds.length === 0) return;
  await tx
    .insert(customerPlanGrants)
    .values(planIds.map((masterPlanId) => ({ customerId, masterPlanId, grantedBy: adminId })))
    .onConflictDoNothing();
  await followGrants(tx, [customerId], adminId);
}

export function grantPlan(
  db: Database,
  adminId: string,
  customerId: string,
  planId: string
): Promise<void> {
  return changePlans(db, async (tx) => {
    await refuseDeleted(tx, [planId]);
    await grant(tx, adminId, customerId, [planId]);
  });
}

export function revokePlan(
  db: Database,
  adminId: string,
  customerId: string,
  planId: string
): Promise<void> {
  return changePlans(db, async (tx) => {
    await tx
      .delete(customerPlanGrants)
      .where(
        and(
          eq(customerPlanGrants.customerId, customerId),
          eq(customerPlanGrants.masterPlanId, planId)
        )
      );
    await followGrants(tx, [customerId], adminId);
  });
}

/** A suspended customer is signed out at once and cannot sign in */
export async function setStatus(
  db: Database,
  customerId: string,
  { status }: z.infer<typeof StatusChange>
): Promise<void> {
  await db.transaction(async (tx) => {
    const changed = await tx
      .update(customers)
      .set({ status })
      .where(eq(customers.userId, customerId))
      .returning({ id: customers.userId });
    if (changed.length === 0) throw choiceIsGone();
    if (status === 'suspended') await tx.delete(sessions).where(eq(sessions.userId, customerId));
  });
}

/** Only for customers: an Admin's password is reset with a command, see create-admin.ts */
export async function resetCustomerPassword(
  db: Database,
  customerId: string
): Promise<{ customerId: string; temporaryPassword: string }> {
  if (!(await db.$count(customers, eq(customers.userId, customerId)))) throw choiceIsGone();
  return { customerId, temporaryPassword: await resetPassword(db, customerId) };
}
