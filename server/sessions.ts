import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lte, sql } from 'drizzle-orm';
import type { Database, Transaction } from '../db/connect.js';
import { customers, sessions, users } from '../db/schema.js';
import type { SessionUser } from '../src/types/api.js';

/** The __Host- name makes browsers accept the cookie only from this site, over a secure connection */
const COOKIE = '__Host-session';
const LASTS_HOURS = { admin: 12, customer: 7 * 24 };

/** The columns of a SessionUser */
export const sessionUser = {
  id: users.id,
  memberCode: users.memberCode,
  role: users.role,
  email: users.email,
  fullName: users.fullName,
  displayName: users.displayName,
  mustChangePassword: users.mustChangePassword,
};

/** The database keeps only this, so a copy of it signs nobody in */
const hashOf = (token: string) => createHash('sha256').update(token).digest();

function tokenOf(request: Request): string | undefined {
  const cookies = request.headers.get('cookie')?.split('; ') ?? [];
  return cookies.find((cookie) => cookie.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
}

function setCookie(headers: Headers, token: string, seconds: number): void {
  const rules = 'Path=/; HttpOnly; Secure; SameSite=Strict';
  headers.append('Set-Cookie', `${COOKIE}=${token}; Max-Age=${seconds}; ${rules}`);
}

export async function startSession(
  db: Database | Transaction,
  user: SessionUser,
  headers: Headers
): Promise<void> {
  const token = randomBytes(32).toString('base64url');
  const seconds = LASTS_HOURS[user.role] * 60 * 60;
  await db.delete(sessions).where(lte(sessions.expiresAt, sql`now()`));
  await db.insert(sessions).values({
    tokenHash: hashOf(token),
    userId: user.id,
    expiresAt: sql`now() + make_interval(secs => ${seconds})`,
  });
  setCookie(headers, token, seconds);
}

export async function endSession(db: Database, request: Request, headers: Headers): Promise<void> {
  const token = tokenOf(request);
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashOf(token)));
  setCookie(headers, '', 0);
}

/** Who is asking. Nobody once the session has ended or the customer is suspended. */
export async function findUser(db: Database, request: Request): Promise<SessionUser | null> {
  const token = tokenOf(request);
  if (!token) return null;
  const [found] = await db
    .select({ user: sessionUser, status: customers.status })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .leftJoin(customers, eq(customers.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashOf(token)), gt(sessions.expiresAt, sql`now()`)));
  return found && found.status !== 'suspended' ? found.user : null;
}
