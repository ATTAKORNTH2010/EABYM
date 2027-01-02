/**
 * Starts plans the way a customer does, and checks them on the bars of a stand-in for Exness. Like
 * the other API tests it needs .env.local: npm run api:test
 */
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import * as t from '../db/schema.js';
import type { CheckedTimeframe } from '../src/data/marketHours.js';
import type { CustomerData, PlanInput, SavedPlan } from '../src/types/api.js';
import type { SessionFilter } from '../src/types/trading.js';
import { connectionTo, loadSigningKey } from './exness.js';
import { instrumentsOf, marketOf } from './exness-market.js';
import type { FakeAccount, FakeSymbol } from './fake-exness.js';
import { checkPlans } from './plan-runner.js';
import { END, exampleBars, others } from './strategy/sample-bars.js';
import { planOf } from './strategy/sample-plans.js';
import type { Strategy } from './strategy/signal.js';
import {
  admin,
  connect,
  connectionOf,
  customerOfExness,
  exness,
  fakeAccount,
  gold,
  log,
  openExness,
} from './test-exness.js';
import { clock, clockLog, db, FIRST, settingsOf, signedIn } from './test-site.js';

openExness(/^(Exness \/v1\/|(M15|H1) bar of 2026-|Checking a plan on H1 failed: )/);

afterEach(async () => {
  exness.outage = null;
  clockLog.length = 0;
  await db.update(t.eaSettings).set({ status: 'stopped', startedAt: null });
});

const HOUR = 3_600_000;
const iso = (moment: number) => new Date(moment).toISOString();

/** 9:00 UTC on a Wednesday in winter: Asia has just closed, and New York opens four hours later */
const NOW = END - HOUR;
const [LONDON_CLOSES, NEW_YORK_CLOSES] = [NOW + 8 * HOUR, NOW + 13 * HOUR];
let clockTime = NOW;
clock.now = () => clockTime;
afterEach(() => {
  clockTime = NOW;
});

// ---------------------------------------------------------------- What everybody starts with

/** The example of docs/strategy.md: gold that rises on the large timeframes, and turns up on H1 */
const EXAMPLE = planOf(['CANDLE'], { slRule: 'invalidation_atr' });
const rising = (): FakeSymbol => ({
  bid: 3606.96,
  ask: 3607.16,
  conditions: gold,
  bars: new Map([...others(['MN', 'W1', 'D1']), ['H1', exampleBars()]]),
});
const holding = (
  equity: string,
  symbols: FakeAccount['symbols'] = { XAUUSD: rising() }
): FakeAccount =>
  fakeAccount({
    symbols,
    state: { account_state: { balance: equity, equity, used_margin: '0' } },
  });

const inputOf = (plan: Strategy, changes: Partial<PlanInput> = {}): PlanInput => ({
  name: 'แผนทดสอบ',
  subtitle: 'ทดสอบ',
  masterName: 'ผู้ดูแล',
  masterBadge: 'ทดสอบ',
  version: 'v1',
  riskLevel: 'low',
  symbols: ['XAUUSD'],
  style: 'ทดสอบ',
  monthlyReturnRange: '-',
  minCapitalUsd: 0,
  description: 'ทดสอบ',
  situation: null,
  defaultLot: 0.01,
  defaultRiskPercent: 1,
  defaultMaxOrders: 1,
  ...plan,
  ...changes,
});
const newPlan = async (plan: Strategy, changes?: Partial<PlanInput>) =>
  (await admin.ask<SavedPlan>('POST', '/api/admin/plans', inputOf(plan, changes))).planId;

/** A customer with a key and one plan, before and after the Start button */
async function ready(
  account = holding('3000'),
  plan: Strategy = EXAMPLE,
  changes?: Partial<PlanInput>
) {
  const planId = await newPlan(plan, changes);
  const customer = await customerOfExness(account, [planId]);
  const [{ id }] = (await connect(customer.browser, customer.typed)).accounts;
  const path = `/api/me/accounts/${id}`;
  return {
    ...customer,
    customerId: customer.id,
    id,
    planId,
    path,
    start: (session: SessionFilter = 'london_ny') =>
      customer.browser.call('POST', `${path}/start`, { planId, session }),
    /** What the page shows about it */
    async shown() {
      const { accounts, signals } = (await customer.browser.session()).customer!;
      const [{ run, session }] = accounts;
      return { run, session, signals };
    },
  };
}
async function running(...setup: Parameters<typeof ready>) {
  const customer = await ready(...setup);
  assert.equal((await customer.start()).status, 200);
  return customer;
}

/** The queue brings the message some seconds after the bar closed */
const check = (seconds = 7, closedAt = END, timeframe: CheckedTimeframe = 'H1') =>
  checkPlans(db, { ...clock, now: () => closedAt + seconds * 1000 }, { timeframe, closedAt });
const checkAgain = { message: 'This bar has to be checked again' };

// ---------------------------------------------------------------- Signals

test('a plan finds the example of docs/strategy.md, once', async () => {
  const { id, shown } = await running();
  assert.deepEqual(clockLog, ['start H1']);
  assert.deepEqual(await shown(), {
    session: 'london_ny',
    run: {
      startedAt: iso(NOW),
      endsAt: iso(NEW_YORK_CLOSES),
      plan: { name: 'แผนทดสอบ', version: 'v1', symbols: ['XAUUSD'], timeframe: 'H1' },
      hasNewerValues: false,
      checkedAt: null,
      checkNote: null,
    },
    signals: [],
  });

  await check();
  const after = await shown();
  assert.deepEqual([after.run?.checkedAt, after.run?.checkNote], [iso(END + 7_000), null]);
  assert.deepEqual(after.signals, [
    {
      id: after.signals[0].id,
      accountId: id,
      planName: 'แผนทดสอบ',
      symbol: 'XAUUSD',
      timeframe: 'H1',
      barClosedAt: iso(END),
      checkedAt: iso(END + 7_000),
      side: 'BUY',
      outcome: 'ready',
      reason: null,
      readings: [{ code: 'CANDLE', passed: true, note: 'Bullish Engulfing คะแนน 4' }],
      lot: 0.02,
      entryPrice: 3607.16,
      stopLoss: 3592.25,
      takeProfit: 3629.53,
      loss: 29.82,
      gain: 44.74,
    },
  ]);
  assert.deepEqual(log, [`H1 bar of ${iso(END)}: 1 plans, 7 s after it closed`]);

  // The queue can bring a message twice, and a bar without a signal leaves nothing
  await check(20);
  await check(7, END + HOUR);
  assert.deepEqual((await shown()).signals, after.signals);
});

test('what speaks against a signal is kept with it', async () => {
  const [{ account, shown }, strict] = await Promise.all([
    running(),
    running(undefined, planOf(['CANDLE', 'EMA'], { slRule: 'invalidation_atr' })),
  ]);
  await check();
  const [filtered] = (await strict.shown()).signals;
  assert.deepEqual([filtered.outcome, filtered.reason], ['filtered', 'ตัวกรองไม่ผ่าน: EMA']);
  assert.deepEqual(
    filtered.readings.map(({ code, passed }) => [code, passed]),
    [['CANDLE', true], ['EMA', false]]
  );

  const { point_digits: _digits, ...vague } = gold;
  const cases: [reason: RegExp, FakeAccount, seconds?: number][] = [
    [/ช้าไป 5 นาที/, holding('3000'), 5 * 60 + 1],
    [/Equity น้อยไป/, holding('1000')],
    [/Spread กว้าง 4 /, holding('3000', { XAUUSD: { ...rising(), usualSpread: 0.05 } })],
    [
      /ปิดการเทรด XAUUSD/,
      holding('3000', {
        XAUUSD: { ...rising(), conditions: { ...gold, trade_mode: 'trading_disabled' } },
      }),
    ],
    [/ไม่ครบ$/, holding('3000', { XAUUSD: { ...rising(), conditions: vague } })],
  ];
  for (const [reason, held, seconds] of cases) {
    await db.delete(t.planSignals);
    Object.assign(account, held);
    await check(seconds);
    const [signal, ...rest] = (await shown()).signals;
    assert.deepEqual([signal.outcome, signal.lot, rest], ['blocked', null, []], String(reason));
    assert.match(signal.reason!, reason);
    assert.equal(signal.readings[0].note, 'Bullish Engulfing คะแนน 4');
  }
});

test('every symbol of the plan is checked, by the name that the account has for it', async () => {
  const quiet = { ...rising(), bars: new Map([...others([]), ['H1', others([]).get('H1')!]]) };
  const symbols = { EURUSDm: quiet, XAUUSDm: rising(), XAUUSD_x10: rising(), GBPUSDm: rising() };
  const { shown } = await running(holding('3000', symbols), EXAMPLE, {
    symbols: ['EURUSD', 'XAUUSD', 'GBPUSD'],
  });
  await check();
  const { signals, run } = await shown();
  assert.deepEqual(signals.map(({ symbol }) => symbol), ['GBPUSDm', 'XAUUSDm']);
  assert.equal(run?.checkNote, null);
});

test('money is worked out in the currency of the account', async () => {
  const pair = (bid: number, quote: string, changes: object = {}): FakeSymbol => ({
    bid,
    ask: bid,
    conditions: { ...gold, contract_size: '100000', quote_currency: quote, ...changes },
  });
  const fee = (type: string, amount: string, currency = 'USD') => ({
    commission_settings: { commission_type: type, commission_value: { amount, currency } },
  });
  const { typed, account } = await customerOfExness();
  account.symbols = {
    USDJPY: pair(150, 'JPY', fee('per_lot_per_side', '3.5')),
    GBPJPY: pair(200, 'JPY', fee('per_lot_per_trade', '-7')),
    EURUSD: pair(1.25, 'USD', fee('per_million_usd', '20')),
    XAUUSD: { ...pair(4000, 'USD'), conditions: gold },
    USDCHF: pair(0.8, 'CHF', fee('something new', '1')),
    GBPNZD: pair(2.2, 'NZD'),
  };
  const access = { ...typed, signingKey: loadSigningKey(typed.privateKey) };
  const at = await connectionTo(access, null, 10_000);
  const instruments = await instrumentsOf(at);
  const worth = async (symbol: string, currency: string) => {
    const market = await marketOf(at, instruments, symbol, 0, currency);
    if ('refusal' in market) return market.refusal;
    return [market.quoteRate, market.commissionPerLot].map((value) => Number(value.toFixed(6)));
  };
  assert.deepEqual(await worth('XAUUSD', 'USD'), [1, 0]);
  assert.deepEqual(await worth('XAUUSD', 'EUR'), [0.8, 0]); // a dollar is 1 / 1.25 euro
  assert.deepEqual(await worth('USDJPY', 'USD'), [0.006667, 7]); // in and out
  assert.deepEqual(await worth('GBPJPY', 'USD'), [0.006667, 7]);
  assert.deepEqual(await worth('EURUSD', 'USD'), [1, 5]); // 2 x 125,000 dollars x 20 / 1,000,000
  assert.deepEqual(await worth('EURUSD', 'EUR'), [0.8, 4]);
  assert.match(String(await worth('USDCHF', 'USD')), /USDCHF เป็น USD/);
  assert.match(String(await worth('GBPNZD', 'USD')), /GBPNZD เป็น USD/);
});

// ---------------------------------------------------------------- When a check does not work out

test('a bar that does not come means that the market is closed', async () => {
  const { shown } = await running();
  await check(7, END + HOUR);
  const { run, signals } = await shown();
  assert.deepEqual([run?.checkedAt, signals], [iso(END + HOUR + 7_000), []]);
  assert.match(run!.checkNote!, /^XAUUSD ไม่มีแท่งใหม่/);
  await check();
  assert.equal((await shown()).run?.checkNote, null);
});

test('when Exness does not answer, the queue brings the bar again', async () => {
  const { shown, id, browser } = await running();
  const other = await running(holding('3000', { XAUUSD: rising() }));
  const { accessPoint } = await connectionOf((await browser.session()).customer!.accounts[0]);
  exness.outage = () => Response.json({ code: 5000 }, { status: 503 });
  await assert.rejects(check(), checkAgain);
  const failed = await shown();
  assert.deepEqual([failed.run?.checkedAt, failed.signals], [null, []]);
  assert.match(failed.run!.checkNote!, /HTTP 503/);
  const [account] = (await browser.session()).customer!.accounts;
  assert.deepEqual([account.id, account.connection], [id, 'reconnecting']);
  assert.equal((await connectionOf(account)).accessPoint, null); // it may have moved

  // One account that has trouble does not hold up the other
  exness.outage = null;
  const held = other.account.symbols;
  other.account.symbols = { XAUUSD: { ...rising(), bars: new Map([['H1', exampleBars().slice(-9)]]) } };
  await assert.rejects(check(37), checkAgain);
  const now = await shown();
  assert.deepEqual([now.signals[0].outcome, now.run?.checkNote], ['ready', null]);
  assert.equal((await connectionOf(account)).accessPoint, accessPoint);
  const waits = await other.shown();
  assert.deepEqual([waits.signals, waits.run?.checkedAt], [[], null]);
  assert.equal(waits.run?.checkNote, 'ระบบตรวจไม่สำเร็จ');

  other.account.symbols = held;
  await check(67);
  assert.equal((await other.shown()).signals[0].outcome, 'ready');
});

test('a pause that Exness asks for is kept', async () => {
  const { shown } = await running();
  exness.outage = () => {
    exness.outage = null;
    return Response.json({ code: 3015 }, { status: 429 });
  };
  await check();
  assert.match(log[0], /HTTP 429/);
  assert.equal((await shown()).signals.length, 1);
});

test('a key that is refused is not tried again before the next bar', async () => {
  const { shown, key, browser } = await running();
  exness.keys.delete(key.apiKeyId);
  await check();
  assert.match((await shown()).run!.checkNote!, /รหัส 1000/);
  assert.equal((await browser.session()).customer!.accounts[0].connection, 'disconnected');
});

// ---------------------------------------------------------------- Start and Stop

test('Start refuses what cannot run', async () => {
  const [small, foreign, keyless, refused, old] = await Promise.all([
    ready(undefined, planOf(['EMA', 'ATR'], { slRule: 'atr_multiple' }, 'M5')),
    ready(undefined, EXAMPLE, { symbols: ['XAUUSD', 'US30'] }),
    ready(),
    ready(),
    ready(),
  ]);
  await keyless.browser.ask('DELETE', `${keyless.path}/api-key`);
  exness.keys.delete(refused.key.apiKeyId);

  // From before plans had a trigger
  const { trigger: _trigger, ...cockpit } = EXAMPLE.cockpit;
  const [{ revision: _revision, id: _id, ...version }] = await db
    .select()
    .from(t.masterPlanVersions)
    .where(eq(t.masterPlanVersions.masterPlanId, old.planId));
  await db.insert(t.masterPlanVersions).values({ ...version, revision: 2, cockpit });
  assert.match((await old.browser.session()).customer!.plans[0].cannotRun!, /ตัวจับจังหวะ/);

  for (const [customer, reason] of [
    [small, /แท่ง M5 ไม่ได้/],
    [foreign, /เทรด US30 ไม่ได้/],
    [keyless, /ยังไม่ได้ใส่ API Key/],
    [refused, /รหัส 1000/],
    [old, /ตัวจับจังหวะ/],
  ] as const) {
    const { status, data } = await customer.start();
    assert.equal(status, 409, data.error);
    assert.match(data.error, reason);
    assert.equal((await customer.shown()).run, null);
  }
  assert.equal(
    await db.$count(t.eaConfigSnapshots, inArray(t.eaConfigSnapshots.tradingAccountId, [small.id, foreign.id, keyless.id, refused.id, old.id])),
    0
  );
  assert.deepEqual(clockLog, []);
});

test('Start waits until the market is open', async () => {
  const [hourly, slow] = await Promise.all([
    ready(),
    ready(undefined, planOf(['CANDLE'], { slRule: 'invalidation_atr' }, 'H4')),
  ]);
  const saturday = NOW + 3 * 24 * HOUR;
  for (const [customer, session, now, reason] of [
    [hourly, 'new_york', NOW, /^ตลาดนิวยอร์กปิดอยู่ เริ่มได้ตั้งแต่ 07 ม\.ค\. 2026 20:00 น\.$/],
    [hourly, 'asian', NOW, /^ตลาดเอเชียปิดอยู่ .* 08 ม\.ค\. 2026 07:00/],
    [hourly, 'all', saturday, /^ทุกตลาดปิดอยู่ .* 12 ม\.ค\. 2026 05:00/],
    [hourly, 'london', LONDON_CLOSES, /^ตลาดลอนดอนปิดอยู่ .* 08 ม\.ค\. 2026 15:00/],
    // It is open, but every bar that is left closes after it, or together with it
    [hourly, 'london', LONDON_CLOSES - HOUR, /^ไม่เหลือแท่ง H1 ที่จะปิดก่อนตลาดลอนดอนปิด/],
    [slow, 'london', LONDON_CLOSES - HOUR, /^ไม่เหลือแท่ง H4 ที่จะปิดก่อนตลาดลอนดอนปิด/],
  ] as const) {
    clockTime = now;
    const { status, data } = await customer.start(session);
    assert.equal(status, 409, data.error);
    assert.match(data.error, reason);
    const { run, session: last } = await customer.shown();
    assert.deepEqual([run, last], [null, null]);
  }

  // A minute earlier there is a bar left, for both of them
  clockTime = LONDON_CLOSES - HOUR - 60_000;
  for (const { start } of [hourly, slow]) assert.equal((await start('london')).status, 200);
  assert.deepEqual(clockLog, ['start H1', 'start H4']);
});

test('a plan stops by itself when its market closes', async () => {
  const [london, both] = await Promise.all([ready(), running()]);
  assert.equal((await london.start('london')).status, 200);
  const lastBar = LONDON_CLOSES - HOUR;
  const [checked, atTheEnd] = [iso(lastBar + 7_000), iso(LONDON_CLOSES)];

  // The bar that closes together with the market is not checked any more
  await check(7, lastBar);
  await check(7, LONDON_CLOSES);
  const { run, session } = await london.shown();
  assert.deepEqual([session, run?.endsAt, run?.checkedAt], ['london', atTheEnd, checked]);
  const { run: goesOn } = await both.shown();
  assert.deepEqual(
    [goesOn?.endsAt, goesOn?.checkedAt],
    [iso(NEW_YORK_CLOSES), iso(LONDON_CLOSES + 7_000)]
  );

  // It counts as running until the last moment, and then another one can start
  clockTime = LONDON_CLOSES - 1;
  assert.match((await london.start('london_ny')).data.error, /ทำงานอยู่/);
  clockTime = LONDON_CLOSES;
  assert.equal((await london.start('new_york')).status, 200);
  const { run: next, session: chosen } = await london.shown();
  assert.deepEqual(
    [chosen, next?.startedAt, next?.endsAt, next?.checkedAt],
    ['new_york', atTheEnd, iso(NEW_YORK_CLOSES), null]
  );
});

test('the clock stops after the last bar that somebody waits for', async ({ mock }) => {
  const [london, both] = await Promise.all([ready(), running()]);
  assert.equal((await london.start('london')).status, 200);
  clockLog.length = 0;
  await check(7, LONDON_CLOSES - HOUR);
  assert.deepEqual(clockLog, []);
  await both.browser.ask('POST', `${both.path}/stop`);

  // If that fails, the bar is still done: the clock goes on to the next one, which tries again
  const broken = mock.method(clock, 'stop', () => Promise.reject(new Error('no clock')));
  log.length = 0;
  await check(20, LONDON_CLOSES - HOUR);
  assert.match(log.splice(0).join(), /Checking H1 bars failed: Error: no clock$/);
  broken.mock.restore();
  await check(7, LONDON_CLOSES);
  assert.deepEqual(clockLog, ['stop H1']);
});

test('a plan runs on one’s own account, and only if it was granted', async () => {
  const customer = await ready();
  const other = await ready();
  const { browser: first } = await signedIn(FIRST);
  const session = 'london_ny';
  for (const [browser, method, planId] of [
    [customer.browser, 'start', other.planId],
    [other.browser, 'start', customer.planId],
    [other.browser, 'start', other.planId],
    [first, 'stop', null],
  ] as const) {
    const body = { planId, session };
    const { status } = await browser.call('POST', `${customer.path}/${method}`, body);
    assert.equal(status, 409);
  }
  assert.equal((await customer.shown()).run, null);

  assert.equal((await customer.start()).status, 200);
  const again = await customer.start();
  assert.equal(again.status, 409);
  assert.match(again.data.error, /ทำงานอยู่/);
  assert.equal((await first.call('POST', `${customer.path}/stop`)).status, 409);
  assert.ok((await customer.shown()).run);
});

test('a clock that does not start leaves the plan stopped', async (test) => {
  const customer = await ready();
  test.mock.method(clock, 'start', () => Promise.reject(new Error('no clock')));
  assert.equal((await customer.start()).status, 500);
  assert.match(log.splice(0).join(), /^POST .* failed: Error: no clock/);
  assert.equal((await customer.shown()).run, null);
});

test('whatever takes the plan, the key or the customer away stops it', async () => {
  type Customer = Awaited<ReturnType<typeof running>>;
  const events: ((customer: Customer) => Promise<unknown>)[] = [
    ({ browser, path }) => browser.ask('POST', `${path}/stop`),
    ({ browser, path }) => browser.ask('DELETE', `${path}/api-key`),
    ({ customerId }) =>
      admin.ask('PATCH', `/api/admin/customers/${customerId}`, { status: 'suspended' }),
    ({ customerId, planId }) =>
      admin.ask('DELETE', `/api/admin/customers/${customerId}/plans/${planId}`),
    ({ planId }) => admin.ask('DELETE', `/api/admin/plans/${planId}`),
  ];
  const [spare, kept, ...customers] = await Promise.all([
    newPlan(EXAMPLE),
    running(),
    ...events.map(() => running()),
  ]);
  for (const [i, customer] of customers.entries()) {
    // With another plan left, the account moves to that one, but it does not start by itself
    await admin.ask('PUT', `/api/admin/customers/${customer.customerId}/plans/${spare}`);
    await events[i](customer);
    const settings = await settingsOf(customer.customerId);
    assert.deepEqual([settings.status, settings.startedAt], ['stopped', null], `event ${i}`);
    assert.equal(settings.masterPlanId, i < 3 ? customer.planId : spare);
  }
  await check();
  const found = await db.select().from(t.planSignals).where(eq(t.planSignals.barClosedAt, new Date(END)));
  assert.ok(found.some(({ tradingAccountId }) => tradingAccountId === kept.id));
  for (const { id } of customers) {
    assert.ok(!found.some(({ tradingAccountId }) => tradingAccountId === id));
  }

  // The clock goes on for the one that is left, and stops when a bar finds nobody
  assert.ok(!clockLog.includes('stop H1'));
  await kept.browser.ask('POST', `${kept.path}/stop`);
  assert.ok(!clockLog.includes('stop H1'));
  await check(7, END + HOUR);
  assert.equal(clockLog.at(-1), 'stop H1');
});

test('a new version of the plan waits for the next start', async () => {
  const { browser, path, planId, shown, start } = await ready();
  assert.equal((await start('london')).status, 200);
  const changed = inputOf(planOf(['CANDLE'], { minConfidenceScore: 5, slRule: 'invalidation_atr' }));
  await admin.ask('PUT', `/api/admin/plans/${planId}`, { ...changed, version: 'v2' });
  const { run, session } = await shown();
  assert.deepEqual([run?.plan.version, run?.hasNewerValues, session], ['v1', true, 'london']);
  await check();
  assert.equal((await shown()).signals.length, 1); // the new values want a score of 5

  await browser.ask<CustomerData>('POST', `${path}/stop`);
  const stopped = await shown();
  assert.deepEqual([stopped.run, stopped.session], [null, 'london']); // for the next start
  clockTime = END + 1;
  assert.equal((await start()).status, 200);
  await check(); // on a bar that closed before the start
  const { run: anew } = await shown();
  assert.deepEqual(
    [anew?.plan.version, anew?.hasNewerValues, anew?.checkedAt],
    ['v2', false, null]
  );
});
