/** People who ask for an account themselves, and what an Admin answers */
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database, Transaction } from '../db/connect.js';
import { hashPassword } from '../db/password.js';
import { signUps, users } from '../db/schema.js';
import type { Approval, NewSignUp } from '../src/types/api.js';
import { addCustomer, Registration } from './customers.js';
import { changePlans } from './ea-settings.js';
import { choiceIsGone, Refusal } from './http.js';
import { chosenPassword } from './sign-in.js';

/** Anybody can send one, so this keeps a script from filling the Admin's list */
const MOST_WAITING = 50;

export const SignUpForm = Registration.pick({
  fullName: true,
  email: true,
  phone: true,
  tierCode: true,
  lineHandle: true,
  telegramHandle: true,
}).extend({ password: chosenPassword }) satisfies z.ZodType<NewSignUp>;

export const ApprovalForm = Registration.pick({
  tierCode: true,
  subscriptionExpiresOn: true,
  planIds: true,
  notes: true,
}) satisfies z.ZodType<Approval>;

export async function signUp(
  db: Database,
  { password, tierCode, ...person }: NewSignUp
): Promise<void> {
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    // One at a time, so that many at once cannot get past the limit
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('eabym sign-ups'))`);
    if ((await tx.$count(signUps)) >= MOST_WAITING) {
      throw new Refusal(
        429,
        'มีคำขอสมัครรออนุมัติเต็มแล้ว กรุณาลองใหม่ภายหลัง หรือติดต่อผู้ดูแลระบบ (Admin)'
      );
    }
    if (await tx.$count(users, sql`lower(${users.email}) = lower(${person.email})`)) {
      throw new Refusal(
        409,
        'อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ หรือขอรหัสชั่วคราวจากผู้ดูแลระบบ (Admin)'
      );
    }
    await tx.insert(signUps).values({ ...person, packageTierCode: tierCode, passwordHash });
  });
}

/** Removes the request, which only the first answer to it can do */
async function take(db: Database | Transaction, signUpId: string) {
  const [request] = await db.delete(signUps).where(eq(signUps.id, signUpId)).returning();
  if (!request) throw choiceIsGone();
  return request;
}

/** They sign in with the password they chose. If anything is refused, the request stays. */
export async function approve(
  db: Database,
  adminId: string,
  signUpId: string,
  approval: Approval
): Promise<void> {
  await changePlans(db, async (tx) => {
    const { passwordHash, ...person } = await take(tx, signUpId);
    const password = { passwordHash, mustChangePassword: false };
    await addCustomer(tx, adminId, { ...person, ...approval }, password);
  });
}

export async function turnDown(db: Database, signUpId: string): Promise<void> {
  await take(db, signUpId);
}
