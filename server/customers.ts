/** Admin Register: registering customers, their plans, suspending them and resetting passwords */
import { randomInt } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { Database, Transaction } from '../db/connect.js';
import { hashPassword, temporaryPassword } from '../db/password.js';
import {
  customerPlanGrants,
  customers,
  eaSettings,
  notificationSettings,
  sessions,
  tradingAccounts,
  users,
} from '../db/schema.js';
import type { NewCustomer } from '../src/types/api.js';
import { changePlans, followGrants, stopped } from './ea-settings.js';
import { choiceIsGone, optionalText, text } from './http.js';
import { refuseDeleted } from './plans.js';
import { resetPassword } from './sign-in.js';

export const Registration = z.object({
  fullName: text(120),
  email: z.email().max(254),
  phone: optionalText(40),
  tierCode: text(60),
  subscriptionExpiresOn: z.iso.date(),
  lineHandle: optionalText(80),
  telegramHandle: optionalText(80),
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

/**
 * Without a trading account, which customers add themselves on their profile page. The plans are
 * granted now. Whatever adds the account has to fill in its EA settings (followGrants).
 * Runs inside changePlans().
 */
export async function addCustomer(
  tx: Transaction,
  adminId: string,
  input: NewCustomer,
  password: { passwordHash: string; mustChangePassword: boolean }
): Promise<string> {
  await refuseDeleted(tx, input.planIds);
  const [{ id }] = await tx
    .insert(users)
    .values({
      ...password,
      memberCode: await freeMemberCode(tx),
      role: 'customer',
      email: input.email,
      fullName: input.fullName,
      displayName: shortName(input.fullName),
    })
    .returning({ id: users.id });
  await tx.insert(customers).values({
    userId: id,
    packageTierCode: input.tierCode,
    subscriptionExpiresOn: input.subscriptionExpiresOn,
    phone: input.phone,
    lineHandle: input.lineHandle,
    telegramHandle: input.telegramHandle,
    registeredBy: adminId,
    notes: input.notes,
  });
  await tx.insert(notificationSettings).values({ userId: id });
  await grant(tx, adminId, id, input.planIds);
  return id;
}

export async function register(
  db: Database,
  adminId: string,
  input: NewCustomer
): Promise<{ customerId: string; temporaryPassword: string }> {
  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);
  const customerId = await changePlans(db, (tx) =>
    addCustomer(tx, adminId, input, { passwordHash, mustChangePassword: true })
  );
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

/** A suspended customer is signed out at once and cannot sign in. Plans that run stop for good. */
export async function setStatus(
  db: Database,
  customerId: string,
  { status }: z.infer<typeof StatusChange>
): Promise<void> {
  await changePlans(db, async (tx) => {
    const changed = await tx
      .update(customers)
      .set({ status })
      .where(eq(customers.userId, customerId))
      .returning({ id: customers.userId });
    if (changed.length === 0) throw choiceIsGone();
    if (status === 'active') return;
    await tx.delete(sessions).where(eq(sessions.userId, customerId));
    const accounts = tx
      .select({ id: tradingAccounts.id })
      .from(tradingAccounts)
      .where(eq(tradingAccounts.customerId, customerId));
    await tx
      .update(eaSettings)
      .set(stopped)
      .where(inArray(eaSettings.tradingAccountId, accounts));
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
