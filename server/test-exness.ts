/** What the tests of accounts at Exness share: the stand-in for it, and customers with a key */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, afterEach, before, mock } from 'node:test';
import { eq } from 'drizzle-orm';
import * as t from '../db/schema.js';
import type { Account, CustomerData, NewApiKey } from '../src/types/api.js';
import { type FakeAccount, FakeExness, newKeyPair } from './fake-exness.js';
import {
  ADMIN,
  type Browser,
  closeTestSite,
  db,
  openTestSite,
  planCalled,
  registered,
  signedIn,
} from './test-site.js';

export const exness = new FakeExness();
/** What the server wrote down during a test */
export const log: string[] = [];
export let admin: Browser;
/** What new customers may use, unless a test wants something else */
let planIds: string[];

/** For the top of a test file. Every line that the server writes down has to match. */
export function openExness(expected: RegExp): void {
  before(async () => {
    process.env.BROKER_SECRETS_KEY = randomBytes(32).toString('base64');
    mock.method(globalThis, 'fetch', exness.fetch);
    const write = (...parts: unknown[]) => log.push(parts.join(' '));
    mock.method(console, 'error', write);
    mock.method(console, 'log', write);
    await openTestSite();
    const { browser, session } = await signedIn(ADMIN);
    admin = browser;
    planIds = [planCalled(session.admin!, 'Steady').id];
  });
  after(closeTestSite);

  afterEach(() => {
    for (const line of log.splice(0)) {
      assert.match(line, expected, 'an unexpected line');
      assert.doesNotMatch(line, /90000\d|exnsk-|[0-9a-f]{32}/, 'an account number or a key');
    }
  });
}

/** What Exness holds. Changes replace whole parts of it. */
export const gold = {
  contract_size: '100',
  base_currency: 'XAU',
  quote_currency: 'USD',
  point_digits: 2,
  volume_min: '0.01',
  volume_max: '200',
  volume_step: '0.01',
  trade_mode: 'enabled',
  commission_settings: {
    commission_type: 'undefined',
    commission_value: { amount: '0', currency: 'USD' },
  },
};

export function fakeAccount(changes: Partial<FakeAccount> = {}): FakeAccount {
  return {
    details: {
      account_id: 'not used',
      account_type: 'Standard',
      account_name: 'พอร์ตทดสอบ',
      is_demo: false,
      settings: { currency: 'USD', leverage: '2000', trade_mode: 'enabled' },
    },
    state: { account_state: { balance: '1000', equity: '1000', used_margin: '0' } },
    deals: [],
    reasons: {},
    symbols: { XAUUSD: { bid: 2670, ask: 2670.5, conditions: gold } },
    ...changes,
  };
}

let accountsMade = 0;

/** A customer with their own password, and an account at Exness with a key that opens it */
export async function customerOfExness(account = fakeAccount(), plans = planIds) {
  accountsMade += 1;
  const accountNumber = `90000${accountsMade}`;
  const key = newKeyPair(`exnsk-test-${accountsMade}`);
  exness.accounts.set(accountNumber, account);
  exness.allow(key, accountNumber);
  const typed: NewApiKey = { accountNumber, apiKeyId: key.apiKeyId, privateKey: key.privateKey };

  const { browser, id } = await registered(admin, { planIds: plans });
  await browser.ask('POST', '/api/password', { newPassword: 'my own password' });
  return { browser, id, account, accountNumber, key, typed };
}

export const connect = (browser: Browser, typed: NewApiKey) =>
  browser.ask<CustomerData>('POST', '/api/me/exness-accounts', typed);

export const connectionOf = async ({ id }: Account) =>
  (
    await db.select().from(t.brokerConnections).where(eq(t.brokerConnections.tradingAccountId, id))
  )[0];
