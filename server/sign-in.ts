import { and, eq, type SQL, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database, Transaction } from '../db/connect.js';
import { hashPassword, temporaryPassword, verifyNobody, verifyPassword } from '../db/password.js';
import { customers, sessions, users } from '../db/schema.js';
import type { SessionUser } from '../src/types/api.js';
import { Refusal } from './http.js';
import { sessionUser, startSession } from './sessions.js';

const ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const LOCK_RULE = `ถ้าใส่ผิดครบ ${ATTEMPTS} ครั้งติดกัน ต้องรอ ${LOCK_MINUTES} นาทีจึงลองใหม่ได้`;

/** A space copied along with a password is not part of it, here or when it was set */
const password = z.string().trim().min(1).max(200);

export const SignIn = z.object({ account: z.string().trim().min(1).max(254), password });

/** One that people choose themselves */
export const chosenPassword = z
  .string()
  .trim()
  .min(10, 'รหัสผ่านใหม่ต้องมีอย่างน้อย 10 ตัวอักษร')
  .max(200);

export const PasswordChange = z.object({
  /** Not asked for after signing in with a temporary password */
  currentPassword: password.optional(),
  newPassword: chosenPassword,
});

/**
 * Finds whose password it is, and locks the account after too many wrong ones. The attempt is
 * counted before the check, so guesses sent at the same moment cannot get past the limit.
 */
async function matchPassword(db: Database, account: SQL, given: string): Promise<SessionUser | null> {
  // A lock that has ended starts the count again
  const attempt = sql`case when ${users.lockedUntil} is null then ${users.failedLoginCount} else 0 end + 1`;
  const [found] = await db
    .update(users)
    .set({
      failedLoginCount: attempt,
      lockedUntil: sql`case when ${attempt} >= ${ATTEMPTS} then now() + make_interval(mins => ${LOCK_MINUTES}) end`,
    })
    .where(and(account, sql`coalesce(${users.lockedUntil} <= now(), true)`))
    .returning({ ...sessionUser, passwordHash: users.passwordHash });

  if (!found) {
    await verifyNobody(given);
    return null;
  }
  const { passwordHash, ...user } = found;
  if (!(await verifyPassword(given, passwordHash))) return null;
  await db
    .update(users)
    .set({ failedLoginCount: 0, lockedUntil: null })
    .where(eq(users.id, user.id));
  return user;
}

export async function signIn(
  db: Database,
  { account, password: given }: z.infer<typeof SignIn>,
  headers: Headers
): Promise<SessionUser> {
  const user = await matchPassword(
    db,
    account.includes('@')
      ? sql`lower(${users.email}) = lower(${account})`
      : sql`${users.memberCode} = upper(${account})`,
    given
  );
  // One answer for a wrong password, a locked account, one that does not exist and one that still
  // waits for an Admin's approval
  if (!user) {
    throw new Refusal(
      401,
      `อีเมล/รหัสสมาชิก หรือรหัสผ่านไม่ถูกต้อง ${LOCK_RULE} หากสมัครเอง จะเข้าได้เมื่อผู้ดูแลระบบอนุมัติแล้ว`
    );
  }
  const isSuspended = and(eq(customers.userId, user.id), eq(customers.status, 'suspended'));
  if (await db.$count(customers, isSuspended)) {
    throw new Refusal(403, 'บัญชีของคุณถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ (Admin)');
  }
  await startSession(db, user, headers);
  return user;
}

/** For changes that could lock the owner out, so that an open browser is not enough */
export async function confirmPassword(
  db: Database,
  user: SessionUser,
  current: string | undefined
): Promise<void> {
  if (!current || !(await matchPassword(db, eq(users.id, user.id), current))) {
    throw new Refusal(403, `รหัสผ่านปัจจุบันไม่ถูกต้อง ${LOCK_RULE}`);
  }
}

/** Signs this person out everywhere, then back in here */
export async function changePassword(
  db: Database,
  user: SessionUser,
  { currentPassword, newPassword }: z.infer<typeof PasswordChange>,
  headers: Headers
): Promise<SessionUser> {
  if (!user.mustChangePassword) await confirmPassword(db, user, currentPassword);
  const [old] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, user.id));
  if (await verifyPassword(newPassword, old.passwordHash)) {
    throw new Refusal(400, 'รหัสผ่านใหม่ต้องไม่เหมือนรหัสเดิม');
  }
  const passwordHash = await hashPassword(newPassword);
  await db.transaction(async (tx) => {
    await setPassword(tx, user.id, { passwordHash, mustChangePassword: false });
    await startSession(tx, user, headers);
  });
  return { ...user, mustChangePassword: false };
}

/** For someone who cannot sign in. They have to replace the password it returns. */
export async function resetPassword(db: Database, userId: string): Promise<string> {
  const temporary = temporaryPassword();
  const passwordHash = await hashPassword(temporary);
  await db.transaction((tx) =>
    setPassword(tx, userId, { passwordHash, mustChangePassword: true })
  );
  return temporary;
}

async function setPassword(
  tx: Transaction,
  userId: string,
  values: { passwordHash: string; mustChangePassword: boolean }
): Promise<void> {
  await tx
    .update(users)
    .set({ ...values, failedLoginCount: 0, lockedUntil: null })
    .where(eq(users.id, userId));
  await tx.delete(sessions).where(eq(sessions.userId, userId));
}
