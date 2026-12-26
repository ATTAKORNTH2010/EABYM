/**
 * What the API tests share: an extra database with the sample data, and people who use the API the
 * way a browser does.
 */
import assert from 'node:assert/strict';
import { eq, isNull } from 'drizzle-orm';
import { Pool } from 'pg';
import { type Database, toDatabase } from '../db/connect.js';
import * as t from '../db/schema.js';
import { createTestDatabase, type TestDatabase } from '../db/test-database.js';
import type { AdminData, NewCustomer, NewPassword, Session } from '../src/types/api.js';
import { createApi } from './app.js';
import type { Clock } from './clock.js';
import { followGrants } from './ea-settings.js';

export const SITE = 'https://eabym.test';
export const ADMIN = { account: 'ADMIN-001', password: 'admin123' };
export const FIRST = { account: 'EABYM-88421', password: '123456' };
export const SECOND = { account: 'EABYM-88455', password: '123456' };
export const THIRD = { account: 'EABYM-88490', password: '123456' };

let testDatabase: TestDatabase;
export let pool: Pool;
export let db: Database;
export let api: (request: Request) => Promise<Response>;
/** What the clock was told, instead of a real one */
export const clockLog: string[] = [];
export const clock: Clock = {
  now: Date.now,
  start: async (timeframe) => void clockLog.push(`start ${timeframe}`),
  stop: async (timeframe) => void clockLog.push(`stop ${timeframe}`),
};

export async function openTestSite(): Promise<void> {
  testDatabase = await createTestDatabase();
  pool = new Pool({ connectionString: testDatabase.url });
  db = toDatabase(pool);
  api = createApi(db, clock);
}

export async function closeTestSite(): Promise<void> {
  await pool?.end();
  await testDatabase?.drop();
}

/** Keeps its own session cookie */
export class Browser {
  cookie = '';

  async call<T = { error: string }>(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = { origin: SITE }
  ): Promise<{ status: number; data: T; setCookie: string }> {
    const response = await api(
      new Request(SITE + path, {
        method,
        headers: { ...headers, cookie: this.cookie },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    );
    const setCookie = response.headers.get('set-cookie') ?? '';
    if (setCookie) this.cookie = setCookie.split(';')[0];
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return { status: response.status, data: (await response.json()) as T, setCookie };
  }

  /** A call that has to work */
  async ask<T>(method: string, path: string, body?: unknown): Promise<T> {
    const { status, data } = await this.call<T>(method, path, body);
    assert.equal(status, 200, `${method} ${path}: ${JSON.stringify(data)}`);
    return data;
  }

  session = () => this.ask<Session>('GET', '/api/session');
}

export async function signedIn(person: { account: string; password: string }) {
  const browser = new Browser();
  const session = await browser.ask<Session>('POST', '/api/sign-in', person);
  return { browser, session, id: session.user!.id };
}

let registrations = 0;

export async function newCustomer(admin: Browser, changes: Partial<NewCustomer> = {}) {
  const { admin: data } = await admin.session();
  registrations += 1;
  return {
    fullName: 'ทดสอบ ระบบใหม่',
    email: `new${registrations}@example.com`,
    phone: '',
    tierCode: 'starter',
    subscriptionExpiresOn: '2027-12-05',
    lineHandle: '@new_customer',
    telegramHandle: null,
    planIds: [planCalled(data!, 'Steady').id],
    notes: 'เห็นเฉพาะ Admin',
    ...changes,
  } satisfies NewCustomer;
}

/** A customer who has just signed in with the temporary password */
export async function registered(admin: Browser, changes?: Partial<NewCustomer>) {
  const input = await newCustomer(admin, changes);
  const answer = await admin.ask<NewPassword>('POST', '/api/admin/customers', input);
  const person = { account: input.email, password: answer.temporaryPassword };
  return { input, answer, person, ...(await signedIn(person)) };
}

let accountsAdded = 0;

/**
 * An account at MT4 or MT5, for the tests that need one: no page adds those. With the first shared
 * broker, unless one is given.
 */
export async function addAccount(
  customerId: string,
  adminId: string,
  { brokerId, ...values }: Partial<typeof t.tradingAccounts.$inferInsert> = {}
) {
  accountsAdded += 1;
  return db.transaction(async (tx) => {
    const [broker] = await tx
      .select()
      .from(t.brokers)
      .where(brokerId ? eq(t.brokers.id, brokerId) : isNull(t.brokers.ownerCustomerId))
      .limit(1);
    const [account] = await tx
      .insert(t.tradingAccounts)
      .values({
        customerId,
        brokerId: broker.id,
        server: broker.server,
        accountNumber: `7000${accountsAdded}`,
        label: 'พอร์ตหลัก',
        mode: 'real',
        ...values,
      })
      .returning();
    await tx.insert(t.brokerConnections).values({ tradingAccountId: account.id });
    await followGrants(tx, [customerId], adminId);
    return account;
  });
}

export const planCalled = (admin: AdminData, name: string) =>
  admin.plans.find((plan) => plan.name.startsWith(name))!;

export const userRow = async (id: string) =>
  (await db.select().from(t.users).where(eq(t.users.id, id)))[0];

export async function settingsOf(customerId: string) {
  const [row] = await db
    .select()
    .from(t.eaSettings)
    .innerJoin(t.tradingAccounts, eq(t.tradingAccounts.id, t.eaSettings.tradingAccountId))
    .where(eq(t.tradingAccounts.customerId, customerId));
  return row?.ea_settings;
}
