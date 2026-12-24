/**
 * Connects accounts to a stand-in for Exness, the way a customer does in the browser. Like the
 * other API tests it needs .env.local: npm run api:test
 */
import assert from 'node:assert/strict';
import { createPublicKey, randomBytes } from 'node:crypto';
import { after, afterEach, before, mock, test } from 'node:test';
import { eq, sql } from 'drizzle-orm';
import * as t from '../db/schema.js';
import type { Account, CustomerData, NewApiKey } from '../src/types/api.js';
import { loadSigningKey } from './exness.js';
import { type FakeAccount, type FakeDeal, FakeExness, newKeyPair } from './fake-exness.js';
import {
  ADMIN,
  type Browser,
  closeTestSite,
  db,
  FIRST,
  openTestSite,
  planCalled,
  registered,
  settingsOf,
  signedIn,
} from './test-site.js';

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

const exness = new FakeExness();
/** What the server wrote down during a test */
let log: string[] = [];
let admin: Browser;
let planIds: string[];

before(async () => {
  process.env.BROKER_SECRETS_KEY = randomBytes(32).toString('base64');
  mock.method(globalThis, 'fetch', exness.fetch);
  mock.method(console, 'error', (...parts: unknown[]) => log.push(parts.join(' ')));
  await openTestSite();
  const { browser, session } = await signedIn(ADMIN);
  admin = browser;
  planIds = [planCalled(session.admin!, 'Steady').id];
});
after(closeTestSite);

afterEach(() => {
  for (const line of log) {
    assert.match(line, /^(Exness \/v1\/|BROKER_SECRETS_KEY )/, 'an unexpected error');
    assert.doesNotMatch(line, /90000\d|exnsk-|[0-9a-f]{32}/, 'an account number or a key');
  }
  log = [];
});

// ---------------------------------------------------------------- What Exness holds

const gold = { contract_size: '100', base_currency: 'XAU', quote_currency: 'USD' };

function fakeAccount(changes: Partial<FakeAccount> = {}): FakeAccount {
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

const deal = (deal_id: string, type: string, days: number, rest: object = {}): FakeDeal => ({
  deal_id,
  type,
  create_time: ago(days),
  ...rest,
});
const usd = (amount: string) => ({ profit: { amount, currency: 'USD' } });

let accountsMade = 0;

/** A customer with their own password, and an account at Exness with a key that opens it */
async function customerOfExness(account = fakeAccount()) {
  accountsMade += 1;
  const accountNumber = `90000${accountsMade}`;
  const key = newKeyPair(`exnsk-test-${accountsMade}`);
  exness.accounts.set(accountNumber, account);
  exness.allow(key, accountNumber);
  const typed: NewApiKey = { accountNumber, apiKeyId: key.apiKeyId, privateKey: key.privateKey };

  const { browser, id } = await registered(admin, { planIds });
  await browser.ask('POST', '/api/password', { newPassword: 'my own password' });
  return { browser, id, account, accountNumber, key, typed };
}

const connect = (browser: Browser, typed: NewApiKey) =>
  browser.ask<CustomerData>('POST', '/api/me/exness-accounts', typed);

/** As if the page asked a minute after the last report */
async function refresh(browser: Browser, { id }: Account): Promise<CustomerData> {
  await db
    .update(t.tradingAccounts)
    .set({ syncedAt: sql`${t.tradingAccounts.syncedAt} - interval '1 minute'` })
    .where(eq(t.tradingAccounts.id, id));
  return browser.ask<CustomerData>('POST', `/api/me/accounts/${id}/refresh`);
}

const connectionOf = async ({ id }: Account) =>
  (
    await db.select().from(t.brokerConnections).where(eq(t.brokerConnections.tradingAccountId, id))
  )[0];

// ---------------------------------------------------------------- Connecting

test('connecting shows the account, its open orders and its history', async () => {
  const { browser, id, accountNumber, key, typed } = await customerOfExness(
    fakeAccount({
      state: {
        account_state: { balance: '979.28', equity: '1179.28', used_margin: '13.25' },
        positions: [
          {
            position_id: 'P9',
            direction: 'buy',
            instrument: 'XAUUSD',
            volume: '0.10',
            open_price: '2650.123',
            create_time: ago(1),
            commission: '-0.35',
            swap: '-0.10',
          },
        ],
        orders: [
          { order_id: 'O8', order_type: 'limit', stop_loss_price: '1' },
          { order_id: 'O9', order_type: 'sltp', position_id: 'P9', stop_loss_price: '2640' },
          { order_id: 'O10', order_type: 'sltp', position_id: 'P9', take_profit_price: '2700.5' },
        ],
      },
      deals: [
        // Opened before the history starts
        deal('D0', 'close', 25, {
          position_id: 'P0',
          order_id: 'O0',
          instrument: 'EURUSD',
          direction: 'buy',
          volume: '1',
          price: '1.05',
          ...usd('12.5'),
        }),
        deal('D1', 'balance', 20, usd('1000')),
        // One order, closed in two parts
        deal('D2', 'open', 10, {
          position_id: 'P1',
          order_id: 'O1',
          instrument: 'XAUUSD',
          direction: 'buy',
          volume: '0.10',
          price: '2600',
          commission: '-0.35',
        }),
        deal('D3', 'swap_fee', 9, { position_id: 'P1', ...usd('-0.50') }),
        deal('D4', 'close', 8.5, {
          position_id: 'P1',
          order_id: 'O2',
          instrument: 'XAUUSD',
          direction: 'sell',
          volume: '0.04',
          price: '2610',
          commission: '-0.14',
          ...usd('40'),
        }),
        deal('D5', 'swap_fee', 8, { position_id: 'P1', ...usd('-0.30') }),
        deal('D6', 'close', 7, {
          position_id: 'P1',
          order_id: 'O3',
          instrument: 'XAUUSD',
          direction: 'sell',
          volume: '0.06',
          price: '2590',
          commission: '-0.21',
          ...usd('-60'),
        }),
        deal('D7', 'open', 1, {
          position_id: 'P9',
          order_id: 'O7',
          instrument: 'XAUUSD',
          direction: 'buy',
          volume: '0.10',
          price: '2650.123',
          commission: '-0.35',
        }),
      ],
      reasons: { O0: 'so', O2: 'undefined', O3: 'sl' },
    })
  );
  assert.equal(await settingsOf(id), undefined);

  const data = await connect(browser, typed);
  const [account] = data.accounts;
  const broker = data.brokers.find((each) => each.id === account.brokerId)!;
  assert.deepEqual([broker.name, broker.platform], ['Exness', 'API']);
  assert.ok(account.latencyMs !== null && account.syncedAt);
  assert.deepEqual(data.accounts, [
    {
      id: account.id,
      brokerId: broker.id,
      server: account.server,
      accountNumber,
      label: 'พอร์ตทดสอบ',
      mode: 'real',
      currency: 'USD',
      accountType: 'Standard',
      leverage: '2000',
      balance: 979.28,
      credit: 0,
      equity: 1179.28,
      marginUsed: 13.25,
      floatingProfit: 200,
      syncedAt: account.syncedAt,
      connection: 'connected',
      problem: null,
      latencyMs: account.latencyMs,
      vpsRegion: null,
    },
  ]);

  const [order] = data.openOrders;
  assert.deepEqual(data.openOrders, [
    {
      id: order.id,
      accountId: account.id,
      ticket: 'P9',
      symbol: 'XAUUSD',
      side: 'BUY',
      lot: 0.1,
      openPrice: 2650.123,
      stopLoss: 2640,
      takeProfit: 2700.5,
      profit: 200, // the only open order, so all of the floating profit
      openedAt: order.openedAt,
    },
  ]);

  // From new to old. The deposit is not a trade, and the open order is not closed yet.
  const shown = data.trades.map(({ ticket, side, lot, profit, closeReason, openedAt }) => [
    ticket,
    side,
    lot,
    profit,
    closeReason,
    openedAt !== null,
  ]);
  assert.deepEqual(shown, [
    ['P1', 'BUY', 0.06, -60.72, 'SL', true], // -60 - 0.30 swap - 0.21 - 6/10 of 0.35
    ['P1', 'BUY', 0.04, 39.22, 'Manual', true], // 40 - 0.50 swap - 0.14 - 4/10 of 0.35
    ['P0', 'SELL', 1, 12.5, 'Stop Out', false],
  ]);
  assert.ok(exness.asked.some((path) => path.includes('cursor=')), 'more than one page');

  // The plan of the customer comes with the account
  assert.equal((await settingsOf(id)).status, 'stopped');

  // Nobody gets the key back, and the database does not hold it either
  const saved = await connectionOf(account);
  assert.equal(saved.apiKeyId, key.apiKeyId);
  assert.equal(saved.passwordCiphertext?.length, 128);
  assert.ok(!saved.passwordCiphertext?.includes(key.privateKey.slice(0, 16)));
  const answers = [data, await browser.session(), await admin.session()];
  for (const answer of answers.map((each) => JSON.stringify(each))) {
    assert.ok(answer.includes(accountNumber));
    assert.ok(!answer.includes(key.apiKeyId) && !answer.includes(key.privateKey.slice(0, 16)));
  }
});

test('a key that does not open the account changes nothing', async () => {
  const { browser, id, typed } = await customerOfExness();
  const other = newKeyPair('exnsk-of-another-account');
  exness.allow(other, '1234567');
  const isRefused = async (changes: Partial<NewApiKey>, status: number, reason: RegExp) => {
    const answer = await browser.call('POST', '/api/me/exness-accounts', { ...typed, ...changes });
    assert.equal(answer.status, status, answer.data.error);
    assert.match(answer.data.error, reason);
    assert.equal(await db.$count(t.tradingAccounts, eq(t.tradingAccounts.customerId, id)), 0);
  };

  await isRefused({ apiKeyId: 'exnsk-unknown' }, 409, /รหัส 1000/);
  await isRefused({ privateKey: other.privateKey }, 409, /รหัส 1001/);
  const { apiKeyId, privateKey } = other;
  await isRefused({ apiKeyId, privateKey }, 409, /Read-only.*รหัส 1002/);
  assert.deepEqual(log.at(-1), 'Exness /v1/trading/access-point: HTTP 403, code 1002');

  // Noticed here, without asking Exness
  const asked = exness.asked.length;
  await isRefused({ privateKey: typed.privateKey.slice(1) }, 400, /ยาว 127 ตัว/);
  const flipped = typed.privateKey.startsWith('0') ? '1' : '0';
  await isRefused({ privateKey: flipped + typed.privateKey.slice(1) }, 400, /คัดลอก/);
  await isRefused({ privateKey: ' ' }, 400, /privateKey/);
  await isRefused({ apiKeyId: 'กุญแจ' }, 400, /API Key ID/);
  await isRefused({ accountNumber: 'MT5-1' }, 400, /เลขบัญชี/);
  assert.equal(exness.asked.length, asked);

});

test('what was copied along with the key does no harm', async () => {
  const { browser, typed, key } = await customerOfExness();
  const { privateKey, apiKeyId } = typed;
  const [first, second] = [privateKey.slice(0, 64), privateKey.slice(64)];
  for (const copied of [
    ` ${first}\r\n${second}\n`,
    `${first}\u200b${second}`,
    `a${privateKey}`,
    `${privateKey}\r\n${apiKeyId}`,
  ]) {
    const found = createPublicKey(loadSigningKey(copied));
    assert.deepEqual(found.export({ format: 'der', type: 'spki' }), key.spki);
  }

  const { accounts } = await connect(browser, { ...typed, privateKey: `${privateKey}7` });
  assert.equal((await refresh(browser, accounts[0])).accounts[0].connection, 'connected');
});

test('a key of one’s own in a PEM file works too', async () => {
  const { browser, typed, key } = await customerOfExness();
  const { accounts } = await connect(browser, { ...typed, privateKey: key.pem });
  assert.equal((await refresh(browser, accounts[0])).accounts[0].connection, 'connected');
});

test('without the key for encrypting nothing is stored, and Exness is not asked', async () => {
  const { browser, id, typed } = await customerOfExness();
  const key = process.env.BROKER_SECRETS_KEY;
  const asked = exness.asked.length;
  for (const missing of ['', 'too short']) {
    process.env.BROKER_SECRETS_KEY = missing;
    const { status, data } = await browser.call('POST', '/api/me/exness-accounts', typed);
    assert.equal(status, 503);
    assert.match(data.error, /ผู้ดูแลระบบ/);
  }
  process.env.BROKER_SECRETS_KEY = key;
  assert.equal(exness.asked.length, asked);
  assert.equal(await db.$count(t.tradingAccounts, eq(t.tradingAccounts.customerId, id)), 0);
});

// ---------------------------------------------------------------- Keeping up to date

test('a refresh adds what is new, once', async () => {
  const position = {
    position_id: 'P1',
    direction: 'sell',
    instrument: 'XAUUSD',
    volume: '0.20',
    open_price: '2700',
    create_time: ago(40), // before the history Exness keeps
  };
  const { browser, account: held, typed } = await customerOfExness(
    fakeAccount({
      state: {
        account_state: { balance: '1000', equity: '1600', used_margin: '20' },
        positions: [position],
      },
    })
  );
  const first = await connect(browser, typed);
  const [account] = first.accounts;
  assert.equal(first.openOrders.length, 1);
  assert.equal(first.trades.length, 0);

  // Within five seconds Exness is not asked again
  const asked = exness.asked.length;
  await browser.ask('POST', `/api/me/accounts/${account.id}/refresh`);
  assert.equal(exness.asked.length, asked);

  held.state = { account_state: { balance: '1580.4', equity: '1580.4', used_margin: '0' } };
  held.deals = [
    deal('D1', 'close', 0.01, {
      position_id: 'P1',
      order_id: 'O1',
      instrument: 'XAUUSD',
      direction: 'buy',
      volume: '0.20',
      price: '2670.9',
      ...usd('582'),
    }),
  ];
  held.reasons = { O1: 'tp' };
  const second = await refresh(browser, account);
  assert.deepEqual(second.openOrders, []);
  assert.deepEqual([second.accounts[0].balance, second.accounts[0].floatingProfit], [1580.4, 0]);
  const [trade] = second.trades;
  assert.deepEqual(
    [trade.side, trade.profit, trade.closeReason, trade.openedAt],
    ['SELL', 582, 'TP', position.create_time] // known from when it was open
  );

  // An order that was opened and closed between two reports, with a swap booked after that
  const order = { position_id: 'P2', instrument: 'XAUUSD', volume: '0.20', price: '2670' };
  held.deals.push(
    deal('D2', 'open', 0.008, { ...order, direction: 'sell' }),
    deal('D3', 'close', 0.005, { ...order, direction: 'buy', ...usd('582') })
  );
  await refresh(browser, account);
  held.deals.push(deal('D4', 'swap_fee', 0.001, { position_id: 'P2', ...usd('-1.6') }));
  const third = await refresh(browser, account);
  assert.deepEqual(
    third.trades.map(({ ticket, profit }) => [ticket, profit]),
    [
      ['P2', 580.4],
      ['P1', 582],
    ]
  );
  assert.equal(third.trades[1].openedAt, position.create_time);

  // The host is looked up once
  const lookups = exness.asked.filter((path) => path.endsWith(`account_id=${typed.accountNumber}`));
  assert.equal(lookups.length, 1);
});

test('profit of several open orders is worked out from the latest price', async () => {
  const symbols: FakeAccount['symbols'] = {
    XAUUSD: { bid: 2670, ask: 2671, conditions: gold },
    USDJPY: {
      bid: 149.9,
      ask: 150,
      conditions: { contract_size: '100000', base_currency: 'USD', quote_currency: 'JPY' },
    },
    EURGBP: {
      bid: 0.83,
      ask: 0.84,
      conditions: { contract_size: '100000', base_currency: 'EUR', quote_currency: 'GBP' },
    },
  };
  const open = (position_id: string, instrument: string, direction: string, price?: string) => ({
    position_id,
    instrument,
    direction,
    volume: '0.10',
    open_price: price,
    create_time: ago(1),
  });
  const { browser, typed } = await customerOfExness(
    fakeAccount({
      symbols,
      state: {
        account_state: { balance: '1000', equity: '1234.56', used_margin: '50' },
        positions: [
          open('P1', 'XAUUSD', 'buy', '2650'),
          open('P2', 'XAUUSD', 'sell', '2650'),
          open('P3', 'USDJPY', 'sell', '151.5'),
          open('P4', 'EURGBP', 'buy', '0.80'), // takes the rate of the pound
          open('P5', 'NOPRICE', 'buy', '1'),
          open('P6', 'XAUUSD', 'buy'),
        ],
      },
    })
  );
  const { openOrders, accounts } = await connect(browser, typed);
  const profits = openOrders.map(({ ticket, profit }) => [ticket, profit]);
  assert.deepEqual(Object.fromEntries(profits), {
    P1: 200, // 0.10 x 100 oz x 20
    P2: -210, // at the ask price
    P3: 100, // 0.10 x 100,000 x 1.5 yen / 150
    P4: null,
    P5: null,
    P6: null,
  });
  assert.equal(accounts[0].floatingProfit, 234.56); // as Exness says, not the sum
});

test('when Exness does not answer, the last data stays with the reason', async () => {
  const { browser, account: held, typed } = await customerOfExness();
  const before = await connect(browser, typed);
  const [account] = before.accounts;
  held.state = { account_state: { balance: '5', equity: '5', used_margin: '0' } };

  const outages: [() => Response, RegExp][] = [
    [() => new Response('<html>Forbidden</html>', { status: 403 }), /HTTP 403/],
    [() => new Response(null, { status: 302, headers: { location: 'https://x.test' } }), /HTTP 302/],
    [() => Response.json({ code: 5000 }, { status: 503 }), /HTTP 503/],
    [() => Response.json({ code: 3003 }, { status: 429 }), /เว้นช่วง/],
    [() => Response.json({ unexpected: true }), /ยังไม่รู้จัก/],
    [
      () => {
        throw new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } });
      },
      /ติดต่อ Exness ไม่ได้/,
    ],
  ];
  for (const [outage, reason] of outages) {
    exness.outage = outage;
    const [now] = (await refresh(browser, account)).accounts;
    assert.equal(now.connection, 'reconnecting');
    assert.match(now.problem!, reason);
    assert.equal(now.balance, 1000);
    // The person sees how old the data is
    assert.ok(Date.parse(now.syncedAt!) < Date.parse(account.syncedAt!));
  }
  const refused = await browser.call('POST', '/api/me/exness-accounts', typed);
  assert.equal(refused.status, 502);
  exness.outage = null;

  const [now] = (await refresh(browser, account)).accounts;
  assert.deepEqual([now.connection, now.problem, now.balance], ['connected', null, 5]);
});

test('a key that stops working is replaced on the same account', async () => {
  const { browser, account: held, accountNumber, typed, key } = await customerOfExness();
  held.deals = [
    deal('D1', 'open', 3, {
      position_id: 'P1',
      instrument: 'XAUUSD',
      direction: 'buy',
      volume: '0.01',
      price: '2600',
    }),
    deal('D2', 'close', 2, {
      position_id: 'P1',
      instrument: 'XAUUSD',
      direction: 'sell',
      volume: '0.01',
      price: '2610',
      ...usd('10'),
    }),
  ];
  const { accounts, trades } = await connect(browser, typed);
  exness.keys.delete(key.apiKeyId);
  const [refused] = (await refresh(browser, accounts[0])).accounts;
  assert.equal(refused.connection, 'disconnected');
  assert.match(refused.problem!, /รหัส 1000/);

  const next = newKeyPair('exnsk-the-next-one');
  exness.allow(next, accountNumber);
  const { apiKeyId, privateKey } = next;
  const replaced = await connect(browser, { ...typed, apiKeyId, privateKey });
  assert.deepEqual(
    replaced.accounts.map(({ id, connection, problem }) => [id, connection, problem]),
    [[accounts[0].id, 'connected', null]]
  );
  assert.deepEqual(replaced.trades, trades);
  assert.equal((await refresh(browser, accounts[0])).accounts[0].connection, 'connected');

  // Sealed for this account only, and only with the server's key
  const secretsKey = process.env.BROKER_SECRETS_KEY;
  process.env.BROKER_SECRETS_KEY = randomBytes(32).toString('base64');
  const [unreadable] = (await refresh(browser, accounts[0])).accounts;
  process.env.BROKER_SECRETS_KEY = secretsKey;
  assert.equal(unreadable.connection, 'disconnected');
  assert.match(unreadable.problem!, /ใส่ API Key ใหม่/);
});

test('disconnecting deletes the key and keeps the data', async () => {
  const { browser, typed } = await customerOfExness();
  const { accounts } = await connect(browser, typed);
  const [account] = accounts;
  const path = `/api/me/accounts/${account.id}`;
  const after = await browser.ask<CustomerData>('DELETE', `${path}/api-key`);
  assert.deepEqual(after.accounts, [{ ...account, connection: 'disconnected', latencyMs: null }]);
  const { apiKeyId, passwordCiphertext, accessPoint } = await connectionOf(account);
  assert.deepEqual([apiKeyId, passwordCiphertext, accessPoint], [null, null, null]);
  assert.equal((await browser.call('POST', `${path}/refresh`)).status, 409);

  // An answer that was still on its way does not bring the connection back
  await connect(browser, typed);
  let answerNow = () => {};
  const waiting = new Promise<void>((resolve) => (answerNow = resolve));
  const { fetch } = exness;
  const slow = mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => {
    await waiting;
    return fetch(url, init);
  });
  const late = refresh(browser, account);
  while (slow.mock.callCount() === 0) await new Promise((resolve) => setTimeout(resolve, 20));
  await browser.ask('DELETE', `${path}/api-key`);
  answerNow();
  assert.equal((await late).accounts[0].connection, 'disconnected');
  slow.mock.restore();
});

// ---------------------------------------------------------------- Who may do what

test('an account and its key belong to one customer', async () => {
  const { browser, typed } = await customerOfExness();
  const { accounts } = await connect(browser, typed);
  const saved = await connectionOf(accounts[0]);
  const { browser: other, session } = await signedIn(FIRST);
  const asked = exness.asked.length;
  const path = `/api/me/accounts/${accounts[0].id}`;
  assert.equal((await other.call('POST', `${path}/refresh`)).status, 409);
  assert.equal((await other.call('DELETE', `${path}/api-key`)).status, 409);
  assert.equal(exness.asked.length, asked);

  const { status, data } = await other.call('POST', '/api/me/exness-accounts', typed);
  assert.equal(status, 409);
  assert.match(data.error, /ลงทะเบียน/);
  assert.deepEqual(await connectionOf(accounts[0]), saved);

  // Accounts at MT4 and MT5 do not become one of these by choosing the broker, nor the other way
  const { brokers, accounts: own } = (await other.session()).customer!;
  const exnessBroker = brokers.find(({ platform }) => platform === 'API')!;
  const moves: [Browser, string, string][] = [
    [other, own[0].id, exnessBroker.id],
    [browser, accounts[0].id, session.customer!.accounts[0].brokerId],
  ];
  for (const [person, accountId, brokerId] of moves) {
    const move = await person.call('PUT', `/api/me/accounts/${accountId}/broker`, { brokerId });
    assert.equal(move.status, 409);
    assert.match(move.data.error, /แพลตฟอร์ม Exness/);
  }
});

test('two pages that connect the same account at the same moment make one', async () => {
  const { browser, id, typed } = await customerOfExness();
  const [first, second] = await Promise.all([connect(browser, typed), connect(browser, typed)]);
  assert.equal(first.accounts[0].id, second.accounts[0].id);
  assert.equal(await db.$count(t.tradingAccounts, eq(t.tradingAccounts.customerId, id)), 1);
  const shared = await db.select().from(t.brokers).where(eq(t.brokers.platform, 'API'));
  assert.equal(shared.length, 1);
});
