/**
 * Calls the API the way a browser does, on an extra database with the sample data that is dropped
 * at the end. Needs .env.local: npm run api:test
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { desc, eq, sql } from 'drizzle-orm';
import * as t from '../db/schema.js';
import { computePlanConfigHash } from '../src/data/knowledgeLibrary.js';
import { MARKET_PLANS } from '../src/data/marketPlans.js';
import { MASTER_PLANS } from '../src/data/mockData';
import { riskGuardOfPlan } from '../src/data/riskGuard.js';
import type {
  AdminData,
  CustomerData,
  CustomerPlan,
  Approval,
  NewCustomer,
  NewPassword,
  NewSignUp,
  PlanInput,
  SavedPlan,
  Session,
  SignUp,
  SignUpChoices,
} from '../src/types/api.js';
import type { MasterPlan } from '../src/types/trading.js';
import { routes } from './app.js';
import { createAdmin } from './create-admin.js';
import {
  addAccount,
  ADMIN,
  api,
  Browser,
  closeTestSite,
  db,
  FIRST,
  newCustomer,
  openTestSite,
  planCalled,
  pool,
  registered,
  SECOND,
  settingsOf,
  signedIn,
  SITE,
  THIRD,
  userRow,
} from './test-site.js';

before(openTestSite);
after(closeTestSite);

const versionsOf = (planId: string) =>
  db
    .select()
    .from(t.masterPlanVersions)
    .where(eq(t.masterPlanVersions.masterPlanId, planId))
    .orderBy(desc(t.masterPlanVersions.revision));

async function addPersonalPlan(customerId: string, plan: MasterPlan, baseVersionId: string) {
  const [personal] = await db
    .insert(t.personalPlans)
    .values({
      ...riskGuardOfPlan(plan),
      customerId,
      baseVersionId,
      name: 'สูตรส่วนตัว',
      indicators: plan.indicators,
    })
    .returning();
  await db
    .update(t.eaSettings)
    .set({ personalPlanId: personal.id })
    .where(eq(t.eaSettings.tradingAccountId, (await settingsOf(customerId)).tradingAccountId));
}

// ---------------------------------------------------------------- Signing in

test('signs in with an email or a member code, whatever the letter case', async () => {
  for (const account of ['Customer1@Example.com', ' eabym-88421 ']) {
    const { session } = await signedIn({ account, password: '123456' });
    assert.equal(session.user?.memberCode, 'EABYM-88421');
    assert.equal(session.customer?.profile.email, 'customer1@example.com');
    assert.equal(session.admin, undefined);
  }
  const { session } = await signedIn(ADMIN);
  assert.equal(session.user?.role, 'admin');
  assert.equal(session.admin?.customers.length, 3);
  assert.equal(session.customer, undefined);
});

test('keeps the session in a cookie that scripts and other sites cannot use', async () => {
  const browser = new Browser();
  const { setCookie } = await browser.call('POST', '/api/sign-in', FIRST);
  assert.match(
    setCookie,
    /^__Host-session=[\w-]{43}; Max-Age=604800; Path=\/; HttpOnly; Secure; SameSite=Strict$/
  );
  const token = Buffer.from(browser.cookie.split('=')[1]);
  const { rowCount } = await pool.query('select from sessions where token_hash = sha256($1)', [
    token,
  ]);
  assert.equal(rowCount, 1);
  const admin = await new Browser().call('POST', '/api/sign-in', ADMIN);
  assert.match(admin.setCookie, /Max-Age=43200;/);
});

test('signing out ends the session, also for a copy of the cookie', async () => {
  const { browser } = await signedIn(FIRST);
  const copy = new Browser();
  copy.cookie = browser.cookie;
  const { data, setCookie } = await browser.call<Session>('POST', '/api/sign-out');
  assert.equal(data.user, null);
  assert.match(setCookie, /^__Host-session=; Max-Age=0;/);
  assert.equal((await copy.session()).user, null);
});

test('a session ends by itself', async () => {
  const { browser, id } = await signedIn(FIRST);
  await db
    .update(t.sessions)
    .set({ expiresAt: sql`now() - interval '1 second'` })
    .where(eq(t.sessions.userId, id));
  assert.equal((await browser.session()).user, null);
  // The next sign-in clears it away
  await signedIn(SECOND);
  assert.equal(await db.$count(t.sessions, eq(t.sessions.userId, id)), 0);
});

test('five wrong passwords in a row lock the account for 15 minutes', async () => {
  const { id } = await signedIn(SECOND);
  const wrong = { ...SECOND, password: 'wrong' };
  const attempt = (person: object) => new Browser().call('POST', '/api/sign-in', person);

  for (let i = 0; i < 4; i += 1) await attempt(wrong);
  assert.equal((await userRow(id)).lockedUntil, null);
  await signedIn(SECOND); // starts the count again
  assert.equal((await userRow(id)).failedLoginCount, 0);

  // Sent together, they do not get more than five checks either
  const answers = await Promise.all(Array.from({ length: 8 }, () => attempt(wrong)));
  assert.deepEqual(new Set(answers.map(({ status }) => status)), new Set([401]));
  const locked = await userRow(id);
  assert.equal(locked.failedLoginCount, 5);
  const minutes = (locked.lockedUntil!.getTime() - Date.now()) / 60_000;
  assert.ok(minutes > 14 && minutes < 16, `${minutes} minutes`);

  // Nothing tells a locked account from a wrong password or an account that does not exist
  const right = await attempt(SECOND);
  const nobody = await attempt({ account: 'nobody@example.com', password: '123456' });
  assert.deepEqual([right.status, right.data], [401, answers[0].data]);
  assert.deepEqual([nobody.status, nobody.data], [401, answers[0].data]);

  // Once the lock has ended, one wrong password does not lock it again
  await db
    .update(t.users)
    .set({ lockedUntil: sql`now() - interval '1 second'` })
    .where(eq(t.users.id, id));
  await attempt(wrong);
  await signedIn(SECOND);
});

// ---------------------------------------------------------------- Who may call what

test('every address refuses people it is not for', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const { browser: customer } = await signedIn(FIRST);
  const { browser: newcomer } = await registered(admin);
  const nobody = new Browser();
  for (const { method, address, access } of routes) {
    const path = address.pathname.replace(/:\w+/g, () => randomUUID());
    const body = method === 'GET' ? undefined : {};
    const statusFor = async (browser: Browser) => (await browser.call(method, path, body)).status;
    if (access === 'anyone') continue;
    assert.equal(await statusFor(nobody), 401, `signed out: ${method} ${path}`);
    if (access === 'signed in') continue;
    assert.equal(await statusFor(newcomer), 403, `temporary password: ${method} ${path}`);
    const otherRole = access === 'admin' ? customer : admin;
    assert.equal(await statusFor(otherRole), 403, `other role: ${method} ${path}`);
  }
  const open = routes.filter(({ access }) => access === 'anyone' || access === 'signed in');
  assert.deepEqual(
    open.map(({ method, address }) => `${method} ${address.pathname}`),
    [
      'GET /api/session',
      'POST /api/sign-in',
      'POST /api/sign-out',
      'GET /api/sign-up',
      'POST /api/sign-up',
      'POST /api/password',
    ]
  );
});

test('only carries out changes asked for by its own pages', async () => {
  const { browser } = await signedIn(FIRST);
  const change = { fullName: 'ถูกเปลี่ยน', phone: null, email: 'customer1@example.com' };
  const senders: Record<string, string>[] = [
    {},
    { origin: 'null' },
    { origin: 'https://evil.example' },
  ];
  for (const headers of senders) {
    const { status } = await browser.call('PATCH', '/api/me', change, headers);
    assert.equal(status, 403, JSON.stringify(headers));
  }
  const { user } = await browser.session();
  assert.notEqual(user?.fullName, 'ถูกเปลี่ยน');
});

test('answers requests it does not understand with a reason', async () => {
  const { browser } = await signedIn(ADMIN);
  const active = { status: 'active' };
  assert.equal((await browser.call('GET', '/api/nothing')).status, 404);
  assert.equal((await browser.call('PATCH', '/api/admin/customers/1', active)).status, 404);
  const stranger = `/api/admin/customers/${randomUUID()}`;
  assert.equal((await browser.call('PATCH', stranger, active)).status, 409);
  assert.equal((await browser.call('GET', `${stranger}/profile`)).status, 409);

  const incomplete = await browser.call('POST', '/api/admin/customers', { fullName: 'x' });
  assert.equal(incomplete.status, 400);
  assert.match(incomplete.data.error, /\(email\)$/);
  const broken = await api(
    new Request(`${SITE}/api/sign-in`, { method: 'POST', headers: { origin: SITE }, body: '{' })
  );
  assert.equal(broken.status, 400);
});

// ---------------------------------------------------------------- Registering customers

test('registering creates everything a customer needs', async () => {
  const { browser: admin, id: adminId, session: adminSession } = await signedIn(ADMIN);
  const plans = [planCalled(adminSession.admin!, 'Gold'), planCalled(adminSession.admin!, 'Steady')];
  const { input, answer, id, session } = await registered(admin, {
    planIds: plans.map((plan) => plan.id),
  });
  assert.equal(answer.customerId, id);
  assert.match(answer.temporaryPassword, /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);

  const listed = answer.admin.customers[0];
  assert.match(listed.memberCode, /^EABYM-\d{5}$/);
  assert.deepEqual(
    { ...listed, planIds: new Set(listed.planIds) },
    {
      id,
      memberCode: session.user?.memberCode,
      fullName: 'ทดสอบ ระบบใหม่',
      displayName: 'ทดสอบ ร.',
      email: input.email,
      phone: null,
      tier: 'Starter',
      joinedOn: listed.joinedOn,
      subscriptionExpiresOn: '2027-12-05',
      timezone: 'Asia/Bangkok',
      lineHandle: '@new_customer',
      telegramHandle: null,
      status: 'active',
      notes: 'เห็นเฉพาะ Admin',
      planIds: new Set(input.planIds),
      // The customer is to add their trading account with its broker
      accounts: [],
    }
  );

  assert.equal(await db.$count(t.notificationSettings, eq(t.notificationSettings.userId, id)), 1);
  const [row] = await db.select().from(t.customers).where(eq(t.customers.userId, id));
  assert.equal(row.registeredBy, adminId);

  // The EA settings come with the account. Both plans were granted at once, so it starts on the older one.
  assert.equal(await settingsOf(id), undefined);
  await addAccount(id, adminId);
  const settings = await settingsOf(id);
  const inUse = plans.find((plan) => plan.id === settings.masterPlanId)!;
  assert.deepEqual(settings.indicators, inUse.indicators);
  assert.equal(settings.riskPercentPerTrade, inUse.defaultRiskPercent);
  assert.equal(settings.status, 'stopped');
});

test('a new customer has to choose a password first', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const { browser, session, person, id } = await registered(admin);
  assert.equal(session.user?.mustChangePassword, true);
  assert.equal(session.customer, undefined);
  const other = await signedIn(person);

  const choose = (newPassword: string) =>
    browser.call<Session & { error: string }>('POST', '/api/password', { newPassword });
  const short = await choose('123456789');
  assert.equal(short.status, 400);
  assert.match(short.data.error, /^รหัสผ่านใหม่ต้องมีอย่างน้อย 10 ตัวอักษร/);
  assert.equal((await choose(person.password)).status, 400);

  const oldCookie = browser.cookie;
  const { status, data } = await choose('รหัสใหม่ของฉัน');
  assert.equal(status, 200);
  assert.equal(data.user?.mustChangePassword, false);
  assert.equal(data.customer?.profile.id, id);
  assert.deepEqual(data.customer?.accounts, []);

  // The temporary password and every other session stop working
  assert.notEqual(browser.cookie, oldCookie);
  assert.equal((await browser.session()).user?.id, id);
  assert.equal((await other.browser.session()).user, null);
  assert.equal((await new Browser().call('POST', '/api/sign-in', person)).status, 401);
  await signedIn({ ...person, password: 'รหัสใหม่ของฉัน' });
});

test('a later password change asks for the current one', async () => {
  const { browser, id } = await signedIn(SECOND);
  const { passwordHash } = await userRow(id);
  const newPassword = 'another password';
  for (const currentPassword of [undefined, 'wrong']) {
    const { status } = await browser.call('POST', '/api/password', { currentPassword, newPassword });
    assert.equal(status, 403);
  }
  const { password: currentPassword } = SECOND;
  await browser.ask('POST', '/api/password', { currentPassword, newPassword });
  await signedIn({ ...SECOND, password: newPassword });
  await db.update(t.users).set({ passwordHash }).where(eq(t.users.id, id));
});

test('an email in use or a choice that is gone is refused, and nothing is left behind', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const people = await db.$count(t.users);

  const tries: [Partial<NewCustomer>, RegExp][] = [
    [{ email: 'CUSTOMER1@example.com' }, /^อีเมลนี้มีบัญชีอยู่แล้ว$/],
    [{ tierCode: 'gone' }, /โหลดหน้าใหม่/],
    [{ planIds: [randomUUID()] }, /โหลดหน้าใหม่/],
  ];
  for (const [changes, reason] of tries) {
    const input = await newCustomer(admin, changes);
    const { status, data } = await admin.call('POST', '/api/admin/customers', input);
    assert.equal(status, 409, JSON.stringify(changes));
    assert.match(data.error, reason);
  }
  assert.equal(await db.$count(t.users), people);
});

test('suspending signs a customer out at once, until they are active again', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const { browser, id, person } = await registered(admin);
  const setStatus = (status: string) =>
    admin.ask<AdminData>('PATCH', `/api/admin/customers/${id}`, { status });

  const { customers } = await setStatus('suspended');
  assert.equal(customers.find((customer) => customer.id === id)?.status, 'suspended');
  assert.equal((await browser.session()).user, null);
  assert.equal(await db.$count(t.sessions, eq(t.sessions.userId, id)), 0);

  // Only somebody who knows the password hears why
  const refused = await new Browser().call('POST', '/api/sign-in', person);
  assert.equal(refused.status, 403);
  assert.match(refused.data.error, /ถูกระงับ/);
  const wrong = await new Browser().call('POST', '/api/sign-in', { ...person, password: 'wrong' });
  assert.equal(wrong.status, 401);
  assert.doesNotMatch(wrong.data.error, /ถูกระงับ/);

  await setStatus('active');
  await signedIn(person);
});

test('a new temporary password replaces a forgotten one', async () => {
  const { browser: admin, id: adminId } = await signedIn(ADMIN);
  const { browser, id, person } = await registered(admin);
  for (let i = 0; i < 5; i += 1) {
    await new Browser().call('POST', '/api/sign-in', { ...person, password: 'forgotten' });
  }
  const { temporaryPassword, customerId } = await admin.ask<NewPassword>(
    'POST',
    `/api/admin/customers/${id}/password`
  );
  assert.equal(customerId, id);
  assert.equal((await browser.session()).user, null);
  assert.equal((await new Browser().call('POST', '/api/sign-in', person)).status, 401);
  const { session } = await signedIn({ ...person, password: temporaryPassword });
  assert.equal(session.user?.mustChangePassword, true);

  // Not for Admins: nobody resets their password from a browser
  const { status } = await admin.call('POST', `/api/admin/customers/${adminId}/password`);
  assert.equal(status, 409);
});

test('an Admin added with the command chooses their own password', async () => {
  const { memberCode, temporary } = await createAdmin(db, 'admin2@example.com', 'ผู้ดูแล คนที่สอง');
  assert.equal(memberCode, 'ADMIN-002');
  const { browser, session } = await signedIn({ account: memberCode, password: temporary });
  assert.equal(session.user?.role, 'admin');
  assert.equal(session.user.mustChangePassword, true);
  assert.equal(session.admin, undefined);
  const chosen = { newPassword: 'รหัสของ Admin เอง' };
  assert.ok((await browser.ask<Session>('POST', '/api/password', chosen)).admin);
});

// ---------------------------------------------------------------- Asking for an account

let signUpsSent = 0;

function newSignUp(changes: Partial<NewSignUp> = {}): NewSignUp {
  signUpsSent += 1;
  return {
    fullName: 'สมัคร ด้วยตนเอง',
    email: `asks${signUpsSent}@example.com`,
    phone: '089-000-0000',
    tierCode: 'pro_trader',
    lineHandle: '@asks',
    telegramHandle: '',
    password: 'รหัสที่ตั้งเอง',
    ...changes,
  };
}

/** Sent by somebody who is not signed in, and what the Admin then sees of it */
async function signUpSent(admin: Browser, changes?: Partial<NewSignUp>) {
  const input = newSignUp(changes);
  await new Browser().ask('POST', '/api/sign-up', input);
  const { signUps } = (await admin.session()).admin!;
  const request = signUps.find(({ email }) => email === input.email)!;
  return { input, request, person: { account: input.email, password: input.password } };
}

const approve = (admin: Browser, { id }: SignUp, changes: Partial<Approval> = {}) =>
  admin.call<AdminData & { error: string }>('POST', `/api/admin/sign-ups/${id}/approval`, {
    tierCode: 'starter',
    subscriptionExpiresOn: '2027-06-30',
    planIds: [],
    notes: null,
    ...changes,
  } satisfies Approval);

test('whoever signs up can sign in once an Admin approves, with what the Admin decided', async () => {
  const { browser: admin, id: adminId, session: before } = await signedIn(ADMIN);
  const choices = await new Browser().ask<SignUpChoices>('GET', '/api/sign-up');
  assert.deepEqual(
    choices,
    // Without the plans of each package, which only customers and Admins read about
    { tiers: before.admin!.tiers.map(({ code, name }) => ({ code, name })) }
  );

  const { input, request, person } = await signUpSent(admin);
  const { password: _password, ...sent } = input;
  assert.deepEqual(request, {
    ...sent,
    telegramHandle: null,
    id: request.id,
    sentAt: request.sentAt,
  });
  assert.ok(Math.abs(Date.now() - Date.parse(request.sentAt)) < 60_000);
  assert.deepEqual((await admin.session()).admin!.customers, before.admin!.customers);

  // Nothing tells a request that waits from an account that does not exist
  const signIn = (account: string) =>
    new Browser().call('POST', '/api/sign-in', { ...person, account });
  const early = await signIn(person.account);
  assert.equal(early.status, 401);
  assert.deepEqual(early, await signIn('nobody@example.com'));

  const steady = planCalled(before.admin!, 'Steady');
  const { status, data } = await approve(admin, request, { planIds: [steady.id], notes: 'คุยแล้ว' });
  assert.equal(status, 200);
  assert.ok(!data.signUps.some(({ id }) => id === request.id));

  const { session, id } = await signedIn(person);
  assert.equal(session.user?.mustChangePassword, false);
  assert.deepEqual(session.customer?.plans.map((plan) => plan.id), [steady.id]);
  const listed = data.customers[0];
  assert.match(listed.memberCode, /^EABYM-\d{5}$/);
  assert.deepEqual(listed, {
    id,
    memberCode: listed.memberCode,
    fullName: input.fullName,
    displayName: 'สมัคร ด.',
    email: input.email,
    phone: input.phone,
    tier: 'Starter', // not the Pro Trader they asked for
    joinedOn: listed.joinedOn,
    subscriptionExpiresOn: '2027-06-30',
    timezone: 'Asia/Bangkok',
    lineHandle: '@asks',
    telegramHandle: null,
    status: 'active',
    notes: 'คุยแล้ว',
    planIds: [steady.id],
    accounts: [],
  });
  assert.equal(await db.$count(t.notificationSettings, eq(t.notificationSettings.userId, id)), 1);
  const [row] = await db.select().from(t.customers).where(eq(t.customers.userId, id));
  assert.equal(row.registeredBy, adminId);
});

test('a sign-up is refused if the email is taken or something is wrong with it', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const { input, request, person } = await signUpSent(admin);
  const tries: [Partial<NewSignUp>, number, RegExp][] = [
    [{ email: 'Customer1@Example.com' }, 409, /^อีเมลนี้มีบัญชีอยู่แล้ว/],
    [{ email: 'admin@example.com' }, 409, /^อีเมลนี้มีบัญชีอยู่แล้ว/],
    // Somebody else must not get to replace the password of a request that waits
    [{ email: input.email.toUpperCase(), password: 'another password' }, 409, /^อีเมลนี้ส่งคำขอ/],
    [{ password: '123456789' }, 400, /อย่างน้อย 10 ตัวอักษร/],
    [{ email: 'nobody' }, 400, /\(email\)$/],
    [{ fullName: ' ' }, 400, /\(fullName\)$/],
    [{ tierCode: 'gone' }, 409, /โหลดหน้าใหม่/],
  ];
  const waiting = await db.$count(t.signUps);
  for (const [changes, status, reason] of tries) {
    const refused = await new Browser().call('POST', '/api/sign-up', newSignUp(changes));
    assert.equal(refused.status, status, JSON.stringify(changes));
    assert.match(refused.data.error, reason);
  }
  assert.equal(await db.$count(t.signUps), waiting);

  assert.equal((await approve(admin, request)).status, 200);
  await signedIn(person);
});

test('turning a sign-up down removes it, and they can ask again', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const { request, person, input } = await signUpSent(admin);
  const address = `/api/admin/sign-ups/${request.id}`;
  const { signUps } = await admin.ask<AdminData>('DELETE', address);
  assert.ok(!signUps.some(({ id }) => id === request.id));
  assert.equal((await new Browser().call('POST', '/api/sign-in', person)).status, 401);

  // A second answer, from a page that still shows the request
  assert.equal((await admin.call('DELETE', address)).status, 409);
  assert.equal((await approve(admin, request)).status, 409);

  const again = await signUpSent(admin, { email: input.email });
  const answers = await Promise.all([approve(admin, again.request), approve(admin, again.request)]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
});

test('a sign-up that cannot be approved stays on the list', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const { request, input } = await signUpSent(admin);
  await registered(admin, { email: input.email.toUpperCase() }); // by the Admin, in the meantime
  const people = await db.$count(t.users);

  const other = await signUpSent(admin);
  const tries: [SignUp, Partial<Approval>, RegExp][] = [
    [request, {}, /^อีเมลนี้มีบัญชีอยู่แล้ว$/],
    [other.request, { planIds: [randomUUID()] }, /โหลดหน้าใหม่/],
    [other.request, { tierCode: 'gone' }, /โหลดหน้าใหม่/],
  ];
  for (const [asked, changes, reason] of tries) {
    const { status, data } = await approve(admin, asked, changes);
    assert.equal(status, 409);
    assert.match(data.error, reason);
    assert.equal(await db.$count(t.signUps, eq(t.signUps.id, asked.id)), 1);
  }
  assert.equal(await db.$count(t.users), people);
});

test('no more than 50 sign-ups can wait', async () => {
  const room = 49 - (await db.$count(t.signUps));
  const passwordHash = '$scrypt$';
  await db.insert(t.signUps).values(
    Array.from({ length: room }, () => {
      const { password: _password, tierCode: packageTierCode, ...person } = newSignUp();
      return { ...person, packageTierCode, passwordHash };
    })
  );
  // Sent together, they do not get past the limit either
  const send = () => new Browser().call('POST', '/api/sign-up', newSignUp());
  const answers = await Promise.all([send(), send(), send()]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 429, 429]);
  assert.equal(await db.$count(t.signUps), 50);
  await db.delete(t.signUps).where(eq(t.signUps.passwordHash, passwordHash));
  assert.equal((await send()).status, 200);
});

// ---------------------------------------------------------------- Plans

/** What the Cockpit sends: a plan without the values the server fills in */
function asInput(plan: MasterPlan): PlanInput {
  const {
    id: _id,
    updatedAt: _updatedAt,
    activeSubscribers: _activeSubscribers,
    winRate: _winRate,
    maxDrawdown: _maxDrawdown,
    profitFactor: _profitFactor,
    ...input
  } = plan;
  return { ...input, cockpit: plan.cockpit! };
}

test('a plan is stored as it was sent, with the HASH shown in the Cockpit', async () => {
  const { browser: admin, id: adminId } = await signedIn(ADMIN);
  for (const sent of [...MASTER_PLANS.map(asInput), MARKET_PLANS[0]]) {
    const { planId, admin: data } = await admin.ask<SavedPlan>('POST', '/api/admin/plans', sent);
    const saved = data.plans.find((plan) => plan.id === planId)!;
    assert.deepEqual(asInput(saved), sent);
    assert.equal(JSON.stringify(saved.cockpit), JSON.stringify(sent.cockpit)); // also in this order
    assert.deepEqual([saved.winRate, saved.maxDrawdown, saved.profitFactor], [null, null, null]);
    assert.equal(saved.activeSubscribers, 0);
    const [version] = await versionsOf(planId);
    assert.equal(version.configHash, computePlanConfigHash(saved));
    assert.equal(version.configHash, computePlanConfigHash(sent));
    assert.equal(version.createdBy, adminId);
    await admin.ask('DELETE', `/api/admin/plans/${planId}`);
  }
});

test('the values an Admin saves become the defaults of the plan', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const plan = asInput(MASTER_PLANS[0]);
  const [trigger, filter, ...others] = plan.indicators;
  const [param, ...params] = filter.params;
  assert.notEqual(param.defaultValue, param.min);
  const changed = {
    ...filter,
    enabled: !filter.defaultEnabled,
    params: [{ ...param, value: param.min }, ...params],
  };
  const { planId, admin: data } = await admin.ask<SavedPlan>('POST', '/api/admin/plans', {
    ...plan,
    indicators: [trigger, changed, ...others],
  });
  const [, saved] = data.plans.find((each) => each.id === planId)!.indicators;
  assert.equal(saved.defaultEnabled, changed.enabled);
  assert.equal(saved.params[0].defaultValue, param.min);
  await admin.ask('DELETE', `/api/admin/plans/${planId}`);
});

test('a plan outside the limits of the Cockpit is refused', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const plan = asInput(MASTER_PLANS[0]);
  const gate = { ...plan.cockpit.dayTraderGate, maxSpreadX: 9 };
  const [indicator] = plan.indicators;
  const [param] = indicator.params;
  const tooHigh = { ...indicator, params: [{ ...param, value: param.max + 1 }] };
  const changes: Record<string, object> = {
    name: { name: ' ' },
    situation: { situation: undefined }, // from a page that was opened before there was one
    symbols: { symbols: [] },
    'symbols.0': { symbols: ['DOGEUSD'] },
    indicators: { indicators: [] },
    defaultRiskPercent: { defaultRiskPercent: 5.5 },
    'cockpit.dayTraderGate.maxSpreadX': { cockpit: { ...plan.cockpit, dayTraderGate: gate } },
    'indicators.0.params.0': { indicators: [tooHigh] },
  };
  for (const [field, change] of Object.entries(changes)) {
    const { status, data } = await admin.call('POST', '/api/admin/plans', { ...plan, ...change });
    assert.equal(status, 400, field);
    assert.ok(data.error.endsWith(`(${field})`), data.error);
  }
});

test('a plan that could not open an order is refused, with the first thing to fix', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const plan = asInput(MASTER_PLANS[0]);
  const { trigger, ...without } = plan.cockpit;
  const off = plan.indicators.map((each) => ({ ...each, enabled: each.code !== trigger }));
  const changes: [string, object, RegExp][] = [
    ['no trigger', { cockpit: without }, /^ยังไม่ได้เลือกตัวจับจังหวะ \(BAY 04\)$/],
    ['its trigger is off', { indicators: off }, /^ตัวจับจังหวะ EMA ปิดอยู่/],
    ['a trigger that does not exist', { cockpit: { ...without, trigger: 'NEWS' } }, /cockpit\.trigger/],
  ];
  for (const [name, change, reason] of changes) {
    const { status, data } = await admin.call('POST', '/api/admin/plans', { ...plan, ...change });
    assert.equal(status, 400, name);
    assert.match(data.error, reason, name);
  }
});

test('saving a plan moves the accounts that follow it to the new values', async () => {
  const { browser: admin, id: adminId, session } = await signedIn(ADMIN);
  const plan = planCalled(session.admin!, 'Steady');
  const follower = await registered(admin, { planIds: [plan.id] });
  const tuner = await registered(admin, { planIds: [plan.id] });
  await addAccount(follower.id, adminId);
  await addAccount(tuner.id, adminId);
  const revisions = await versionsOf(plan.id);
  await addPersonalPlan(tuner.id, plan, revisions[0].id);

  const changed = { ...asInput(plan), version: 'v9.9', defaultRiskPercent: 0.75 };
  const { admin: data } = await admin.ask<SavedPlan>('PUT', `/api/admin/plans/${plan.id}`, changed);
  const saved = data.plans.find(({ id }) => id === plan.id)!;
  assert.deepEqual([saved.version, saved.defaultRiskPercent], ['v9.9', 0.75]);
  assert.equal(saved.winRate, plan.winRate); // the track record stays with the plan
  const [latest, ...older] = await versionsOf(plan.id);
  assert.equal(latest.revision, revisions[0].revision + 1);
  assert.deepEqual(older, revisions);

  assert.equal((await settingsOf(follower.id)).riskPercentPerTrade, 0.75);
  assert.equal((await settingsOf(tuner.id)).riskPercentPerTrade, plan.defaultRiskPercent);
  await admin.ask('PUT', `/api/admin/plans/${plan.id}`, asInput(plan));
});

test('granting and revoking plans keeps the EA on a plan the customer may use', async () => {
  const { browser: admin, id: adminId, session } = await signedIn(ADMIN);
  const gold = planCalled(session.admin!, 'Gold');
  const steady = planCalled(session.admin!, 'Steady');
  const { id } = await registered(admin, { planIds: [] });
  const { id: accountId } = await addAccount(id, adminId);
  const change = async (method: 'PUT' | 'DELETE', plan: MasterPlan) => {
    const path = `/api/admin/customers/${id}/plans/${plan.id}`;
    const { customers } = await admin.ask<AdminData>(method, path);
    return new Set(customers.find((customer) => customer.id === id)?.planIds);
  };
  assert.equal(await settingsOf(id), undefined);

  assert.deepEqual(await change('PUT', steady), new Set([steady.id]));
  const granted = await settingsOf(id);
  assert.equal(granted.masterPlanId, steady.id);
  assert.equal(granted.riskPercentPerTrade, steady.defaultRiskPercent);
  assert.deepEqual(await change('PUT', gold), new Set([steady.id, gold.id]));
  assert.deepEqual(await change('PUT', gold), new Set([steady.id, gold.id])); // twice is fine
  assert.equal((await settingsOf(id)).masterPlanId, steady.id);

  assert.deepEqual(await change('DELETE', steady), new Set([gold.id]));
  const moved = await settingsOf(id);
  assert.equal(moved.masterPlanId, gold.id);
  assert.equal(moved.riskPercentPerTrade, gold.defaultRiskPercent);
  assert.deepEqual(moved.indicators, gold.indicators);

  await db
    .update(t.eaSettings)
    .set({ status: 'running', startedAt: new Date() })
    .where(eq(t.eaSettings.tradingAccountId, accountId));
  assert.deepEqual(await change('DELETE', gold), new Set());
  assert.equal(await settingsOf(id), undefined);
  const commands = await db
    .select({ type: t.eaCommands.type, requestedBy: t.eaCommands.requestedBy })
    .from(t.eaCommands)
    .where(eq(t.eaCommands.tradingAccountId, accountId));
  assert.deepEqual(commands, [{ type: 'stop', requestedBy: adminId }]);
});

test('deleting a plan takes it away from everybody but keeps its history', async () => {
  const { browser: admin, id: adminId } = await signedIn(ADMIN);
  const [sample] = MASTER_PLANS;
  const input = { ...asInput(sample), name: 'แผนที่จะลบ' };
  const { planId, admin: data } = await admin.ask<SavedPlan>('POST', '/api/admin/plans', input);
  const steady = planCalled(data, 'Steady');
  const { id } = await registered(admin, { planIds: [planId] });
  await addAccount(id, adminId);
  await admin.ask('PUT', `/api/admin/customers/${id}/plans/${steady.id}`);
  await addPersonalPlan(id, sample, (await versionsOf(planId))[0].id);
  await db.insert(t.packageTierPlans).values({ packageTierCode: 'starter', masterPlanId: planId });

  const left = await admin.ask<AdminData>('DELETE', `/api/admin/plans/${planId}`);
  assert.ok(!JSON.stringify(left).includes(planId));
  const settings = await settingsOf(id);
  assert.deepEqual([settings.masterPlanId, settings.personalPlanId], [steady.id, null]);
  assert.equal(await db.$count(t.personalPlans, eq(t.personalPlans.customerId, id)), 0);
  assert.equal((await versionsOf(planId)).length, 1);

  // From a page that still shows the plan
  const late: [string, string, unknown?][] = [
    ['DELETE', `/api/admin/plans/${planId}`],
    ['PUT', `/api/admin/plans/${planId}`, input],
    ['PUT', `/api/admin/customers/${id}/plans/${planId}`],
    ['POST', '/api/admin/customers', await newCustomer(admin, { planIds: [planId] })],
  ];
  for (const [method, path, body] of late) {
    assert.equal((await admin.call(method, path, body)).status, 409, `${method} ${path}`);
  }
});

test('changes made at the same moment do not get in each other’s way', async () => {
  const { browser: admin, id: adminId, session } = await signedIn(ADMIN);
  const gold = planCalled(session.admin!, 'Gold');
  const steady = planCalled(session.admin!, 'Steady');
  const { id } = await registered(admin, { planIds: [gold.id] });
  await addAccount(id, adminId);
  const [{ revision }] = await versionsOf(steady.id);
  await Promise.all([
    admin.ask('PUT', `/api/admin/customers/${id}/plans/${steady.id}`),
    admin.ask('DELETE', `/api/admin/customers/${id}/plans/${gold.id}`),
    admin.ask('PUT', `/api/admin/plans/${steady.id}`, asInput(steady)),
    admin.ask('PUT', `/api/admin/plans/${steady.id}`, asInput(steady)),
  ]);
  assert.equal((await settingsOf(id)).masterPlanId, steady.id);
  assert.equal((await versionsOf(steady.id))[0].revision, revision + 2);
});

// ---------------------------------------------------------------- A customer's own screens

test('a customer gets their own data and nothing else', async () => {
  const { session, id } = await signedIn(FIRST);
  const { browser: admin, session: adminSession } = await signedIn(ADMIN);
  const data = session.customer!;
  assert.equal(data.profile.id, id);
  assert.deepEqual(data.plans.map(({ name }) => name).sort(), [
    'Gold Scalper Pro',
    'Steady Trend Rider',
  ]);
  const own = await db
    .select({ id: t.tradingAccounts.id })
    .from(t.tradingAccounts)
    .where(eq(t.tradingAccounts.customerId, id));
  const ownIds = own.map((account) => account.id);
  assert.deepEqual(data.accounts.map((account) => account.id).sort(), ownIds.sort());
  assert.ok(data.trades.length > 0);
  assert.ok(data.trades.every((trade) => ownIds.includes(trade.accountId)));

  for (const account of data.accounts) {
    const [{ profit }] = await db
      .select({ profit: sql`coalesce(sum(profit + swap + commission), 0)`.mapWith(Number) })
      .from(t.openPositions)
      .where(eq(t.openPositions.tradingAccountId, account.id));
    assert.equal(account.floatingProfit, profit);
  }

  const sent = JSON.stringify(session);
  const { customers } = adminSession.admin!;
  for (const other of customers.filter((customer) => customer.id !== id)) {
    const accountIds = other.accounts.map((account) => account.id);
    for (const value of [other.id, other.memberCode, other.email, ...accountIds]) {
      assert.ok(!sent.includes(value), value);
    }
  }
  const { notes } = customers.find((customer) => customer.id === id)!;
  assert.ok(notes && !sent.includes(notes));
  assert.ok(!sent.includes('$scrypt') && !JSON.stringify(adminSession).includes('$scrypt'));

  // The Admin's "ดูมุมมองลูกค้า" shows the same
  assert.deepEqual(await admin.ask('GET', `/api/admin/customers/${id}/profile`), data);
});

test('a customer sees the plans they were granted, as they are now', async () => {
  const { browser: admin, session } = await signedIn(ADMIN);
  const gold = planCalled(session.admin!, 'Gold');
  const steady = planCalled(session.admin!, 'Steady');
  // Nothing more than this: no settings, and nothing about other customers
  const shown = (plan: MasterPlan): CustomerPlan => ({
    id: plan.id,
    name: plan.name,
    subtitle: plan.subtitle,
    masterName: plan.masterName,
    version: plan.version,
    riskLevel: plan.riskLevel,
    symbols: plan.symbols,
    timeframe: plan.timeframe,
    style: plan.style,
    monthlyReturnRange: plan.monthlyReturnRange,
    minCapitalUsd: plan.minCapitalUsd,
    description: plan.description,
    situation: plan.situation,
    defaultRiskPercent: plan.defaultRiskPercent,
    defaultMaxOrders: plan.defaultMaxOrders,
    indicators: plan.indicators
      .filter((i) => i.enabled)
      .map(({ id, code, name }) => ({ id, code, name })),
    trigger: plan.cockpit!.trigger!,
    minRewardRisk: plan.cockpit!.dayTraderGate.minRewardRisk,
    cannotRun: plan.timeframe === 'M5' ? 'ยังตรวจแท่ง M5 ไม่ได้ ใช้ได้กับ M15, H1, H4' : null,
  });
  assert.ok(steady.indicators.some((i) => !i.enabled)); // or this would not show what is left out

  const { browser, id } = await registered(admin, { planIds: [steady.id] });
  const entered = await browser.ask<Session>('POST', '/api/password', {
    newPassword: 'รหัสใหม่ของฉัน',
  });
  assert.deepEqual(entered.customer?.plans, [shown(steady)]);

  const plansNow = async () => (await browser.session()).customer?.plans;
  await admin.ask('PUT', `/api/admin/customers/${id}/plans/${gold.id}`);
  assert.deepEqual(await plansNow(), [shown(steady), shown(gold)]); // in the order they came

  const changed = { ...asInput(steady), name: 'Steady รุ่นใหม่', version: 'v9.9', symbols: ['XAUUSD'] };
  const saved = await admin.ask<SavedPlan>('PUT', `/api/admin/plans/${steady.id}`, changed);
  assert.deepEqual(await plansNow(), [shown(planCalled(saved.admin, 'Steady')), shown(gold)]);
  assert.equal((await plansNow())?.[0].version, 'v9.9');
  await admin.ask('PUT', `/api/admin/plans/${steady.id}`, asInput(steady));

  await admin.ask('DELETE', `/api/admin/customers/${id}/plans/${steady.id}`);
  assert.deepEqual(await plansNow(), [shown(gold)]);
  await admin.ask('DELETE', `/api/admin/customers/${id}/plans/${gold.id}`);
  assert.deepEqual(await plansNow(), []);
});

test('a customer cannot reach another customer through the API', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const { browser, session } = await signedIn(FIRST);
  const other = await signedIn(SECOND);
  const [otherAccount] = other.session.customer!.accounts;
  const broker = { name: 'Private', platform: 'MT5', server: 'Private-Live', leverage: 200 };
  const { brokers } = await other.browser.ask<CustomerData>('POST', '/api/me/brokers', {
    ...broker,
    accountId: otherAccount.id,
  });
  const otherBroker = brokers.find(({ name }) => name === 'Private')!;
  const everything = async () => JSON.stringify((await admin.session()).admin);
  const unchanged = await everything();

  const [account] = session.customer!.accounts;
  const [shared] = session.customer!.brokers;
  const attempts: [number, string, string, unknown?][] = [
    [403, 'GET', `/api/admin/customers/${other.id}/profile`],
    [403, 'PATCH', `/api/admin/customers/${other.id}`, { status: 'suspended' }],
    [403, 'POST', `/api/admin/customers/${other.id}/password`],
    [409, 'PUT', `/api/me/accounts/${otherAccount.id}/broker`, { brokerId: shared.id }],
    [409, 'PUT', `/api/me/accounts/${account.id}/broker`, { brokerId: otherBroker.id }],
    [409, 'POST', '/api/me/brokers', { ...broker, accountId: otherAccount.id }],
  ];
  for (const [expected, method, path, body] of attempts) {
    const { status, data } = await browser.call(method, path, body);
    assert.equal(status, expected, `${method} ${path}`);
    assert.deepEqual(Object.keys(data), ['error']);
  }
  assert.equal(await everything(), unchanged);
  assert.ok(!JSON.stringify(await browser.session()).includes(otherBroker.id));
  const still = (await other.browser.session()).customer!;
  assert.equal(still.accounts[0].brokerId, otherBroker.id);
  assert.equal(still.brokers.length, brokers.length);
});

test('a customer changes their name and phone, and their email with the password', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const { browser, person, id } = await registered(admin);
  const currentPassword = 'my own password';
  await browser.ask('POST', '/api/password', { newPassword: currentPassword });

  const change = { fullName: 'ชื่อใหม่ แก้วมณี', phone: ' 081-000-0000 ', email: person.account };
  const { profile } = await browser.ask<CustomerData>('PATCH', '/api/me', change);
  assert.deepEqual(
    [profile.fullName, profile.displayName, profile.phone, profile.email],
    ['ชื่อใหม่ แก้วมณี', 'ชื่อใหม่ ก.', '081-000-0000', person.account]
  );

  const email = 'moved@example.com';
  for (const wrong of [undefined, 'wrong']) {
    const body = { ...change, email, currentPassword: wrong };
    assert.equal((await browser.call('PATCH', '/api/me', body)).status, 403);
  }
  assert.equal((await userRow(id)).email, person.account);
  const taken = { ...change, email: 'customer2@example.com', currentPassword };
  assert.equal((await browser.call('PATCH', '/api/me', taken)).status, 409);
  await browser.ask('PATCH', '/api/me', { ...change, email, currentPassword });
  await signedIn({ account: email, password: currentPassword });
});

test('moving an account to another broker drops the old connection', async () => {
  const { browser: admin } = await signedIn(ADMIN);
  const { browser, session, id } = await signedIn(THIRD);
  const { accounts, brokers } = session.customer!;
  const [account] = accounts;
  assert.equal(account.connection, 'connected');
  const connection = eq(t.brokerConnections.tradingAccountId, account.id);
  await db
    .update(t.brokerConnections)
    .set({
      passwordCiphertext: Buffer.from('x'),
      passwordIv: Buffer.alloc(12),
      passwordTag: Buffer.alloc(16),
      passwordKeyVersion: 1,
      passwordSavedAt: new Date(),
    })
    .where(connection);

  const next = brokers.find((broker) => broker.id !== account.brokerId)!;
  const path = `/api/me/accounts/${account.id}/broker`;
  const moved = await browser.ask<CustomerData>('PUT', path, { brokerId: next.id });
  assert.deepEqual(moved.accounts.find((each) => each.id === account.id), {
    ...account,
    brokerId: next.id,
    server: next.server,
    connection: 'disconnected',
    latencyMs: null,
    vpsRegion: null,
  });
  const [saved] = await db.select().from(t.brokerConnections).where(connection);
  assert.equal(saved.passwordCiphertext, null);

  const own = { name: 'Vantage', platform: 'MT4', server: 'Vantage-Live 3', leverage: 500 };
  const added = await browser.ask<CustomerData>('POST', '/api/me/brokers', {
    ...own,
    accountId: account.id,
  });
  const broker = added.brokers.find(({ name }) => name === 'Vantage')!;
  const unknown = { accountType: null, commissionPerLot: null, avgSpreadPips: null };
  assert.deepEqual(broker, { ...own, id: broker.id, shortCode: 'VA', ...unknown });

  // The Admin sees where the account is now
  const { admin: data } = await admin.session();
  const listed = data!.customers.find((customer) => customer.id === id)!;
  assert.equal(listed.accounts.find((each) => each.id === account.id)?.brokerName, 'Vantage');
});

test('an account cannot move to a broker that has its number already', async () => {
  const { browser: admin, id: adminId } = await signedIn(ADMIN);
  const { session } = await signedIn(FIRST);
  const [taken] = session.customer!.accounts;
  const other = session.customer!.brokers.find((broker) => broker.id !== taken.brokerId)!;
  const { browser, id } = await registered(admin);
  await browser.ask('POST', '/api/password', { newPassword: 'my own password' });
  const account = await addAccount(id, adminId, {
    brokerId: other.id,
    accountNumber: taken.accountNumber,
    mode: taken.mode,
  });

  const path = `/api/me/accounts/${account.id}/broker`;
  const { status, data } = await browser.call('PUT', path, { brokerId: taken.brokerId });
  assert.equal(status, 409);
  assert.match(data.error, /^เลขบัญชีเทรดนี้ลงทะเบียน/);
});
