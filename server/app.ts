import { z } from 'zod';
import type { Database } from '../db/connect.js';
import type { NewPassword, SavedPlan, Session, SessionUser } from '../src/types/api.js';
import {
  grantPlan,
  register,
  Registration,
  resetCustomerPassword,
  revokePlan,
  setStatus,
  StatusChange,
} from './customers.js';
import type { Clock } from './clock.js';
import { adminData, customerData, signUpChoices } from './data.js';
import {
  ApiKey,
  connectAccount,
  disconnectAccount,
  refreshAccount,
} from './exness-accounts.js';
import { readJson, Refusal, toRefusal } from './http.js';
import { archivePlan, Plan, savePlan } from './plans.js';
import {
  addBroker,
  BrokerChoice,
  changeProfile,
  chooseBroker,
  OwnBroker,
  Profile,
} from './profile.js';
import { endSession, findUser } from './sessions.js';
import { changePassword, PasswordChange, signIn, SignIn } from './sign-in.js';
import { ApprovalForm, approve, signUp, SignUpForm, turnDown } from './sign-ups.js';
import { PlanChoice, startPlan, stopPlan } from './start-stop.js';

/** 'signed in' includes people who still have to replace a temporary password */
type Access = 'anyone' | 'signed in' | 'admin' | 'customer';

interface Call<Body, User> {
  db: Database;
  clock: Clock;
  request: Request;
  /** Of the answer, for the session cookie */
  headers: Headers;
  /** The ids in the address */
  ids: Record<string, string>;
  body: Body;
  user: User;
}

interface Route {
  method: string;
  address: URLPattern;
  access: Access;
  body: z.ZodType | null;
  answer: (call: Call<never, never>) => Promise<unknown>;
}

const open =
  <User>(access: Access) =>
  <Body = null>(
    route: string,
    body: z.ZodType<Body> | null,
    answer: (call: Call<Body, User>) => Promise<unknown>
  ): Route => {
    const [method, pathname] = route.split(' ');
    return { method, address: new URLPattern({ pathname }), access, body, answer };
  };

const anyone = open<SessionUser | null>('anyone');
const signedIn = open<SessionUser>('signed in');
const admin = open<SessionUser>('admin');
const customer = open<SessionUser>('customer');

/** Who may call what. An address that is not here does not exist. */
export const routes = [
  anyone('GET /api/session', null, ({ db, user }) => sessionOf(db, user)),
  anyone('POST /api/sign-in', SignIn, async ({ db, body, headers }) =>
    sessionOf(db, await signIn(db, body, headers))
  ),
  anyone('POST /api/sign-out', null, async ({ db, request, headers }) => {
    await endSession(db, request, headers);
    return sessionOf(db, null);
  }),
  anyone('GET /api/sign-up', null, ({ db }) => signUpChoices(db)),
  anyone('POST /api/sign-up', SignUpForm, async ({ db, body }) => {
    await signUp(db, body);
    return {};
  }),
  signedIn('POST /api/password', PasswordChange, async ({ db, user, body, headers }) =>
    sessionOf(db, await changePassword(db, user, body, headers))
  ),

  admin('POST /api/admin/sign-ups/:signUp/approval', ApprovalForm, async ({ db, user, ids, body }) => {
    await approve(db, user.id, ids.signUp, body);
    return adminData(db);
  }),
  admin('DELETE /api/admin/sign-ups/:signUp', null, async ({ db, ids }) => {
    await turnDown(db, ids.signUp);
    return adminData(db);
  }),
  admin('POST /api/admin/customers', Registration, async ({ db, user, body }) => {
    const registered = await register(db, user.id, body);
    return { admin: await adminData(db), ...registered } satisfies NewPassword;
  }),
  admin('PATCH /api/admin/customers/:customer', StatusChange, async ({ db, ids, body }) => {
    await setStatus(db, ids.customer, body);
    return adminData(db);
  }),
  admin('POST /api/admin/customers/:customer/password', null, async ({ db, ids }) => {
    const reset = await resetCustomerPassword(db, ids.customer);
    return { admin: await adminData(db), ...reset } satisfies NewPassword;
  }),
  admin('GET /api/admin/customers/:customer/profile', null, ({ db, ids }) =>
    customerData(db, ids.customer)
  ),
  admin('PUT /api/admin/customers/:customer/plans/:plan', null, async ({ db, user, ids }) => {
    await grantPlan(db, user.id, ids.customer, ids.plan);
    return adminData(db);
  }),
  admin('DELETE /api/admin/customers/:customer/plans/:plan', null, async ({ db, user, ids }) => {
    await revokePlan(db, user.id, ids.customer, ids.plan);
    return adminData(db);
  }),
  admin('POST /api/admin/plans', Plan, async ({ db, user, body }) => {
    const planId = await savePlan(db, user.id, null, body);
    return { admin: await adminData(db), planId } satisfies SavedPlan;
  }),
  admin('PUT /api/admin/plans/:plan', Plan, async ({ db, user, ids, body }) => {
    const planId = await savePlan(db, user.id, ids.plan, body);
    return { admin: await adminData(db), planId } satisfies SavedPlan;
  }),
  admin('DELETE /api/admin/plans/:plan', null, async ({ db, user, ids }) => {
    await archivePlan(db, user.id, ids.plan);
    return adminData(db);
  }),

  customer('PATCH /api/me', Profile, async ({ db, user, body }) => {
    await changeProfile(db, user, body);
    return customerData(db, user.id);
  }),
  customer('PUT /api/me/accounts/:account/broker', BrokerChoice, async ({ db, user, ids, body }) => {
    await chooseBroker(db, user, ids.account, body);
    return customerData(db, user.id);
  }),
  customer('POST /api/me/brokers', OwnBroker, async ({ db, user, body }) => {
    await addBroker(db, user, body);
    return customerData(db, user.id);
  }),
  customer('POST /api/me/exness-accounts', ApiKey, async ({ db, user, body }) => {
    await connectAccount(db, user, body);
    return customerData(db, user.id);
  }),
  customer('POST /api/me/accounts/:account/refresh', null, async ({ db, user, ids }) => {
    await refreshAccount(db, user, ids.account);
    return customerData(db, user.id);
  }),
  customer('DELETE /api/me/accounts/:account/api-key', null, async ({ db, user, ids }) => {
    await disconnectAccount(db, user, ids.account);
    return customerData(db, user.id);
  }),
  customer(
    'POST /api/me/accounts/:account/start',
    PlanChoice,
    async ({ db, clock, user, ids, body }) => {
      await startPlan(db, clock, user, ids.account, body);
      return customerData(db, user.id);
    }
  ),
  customer('POST /api/me/accounts/:account/stop', null, async ({ db, user, ids }) => {
    await stopPlan(db, user, ids.account);
    return customerData(db, user.id);
  }),
];

async function sessionOf(db: Database, user: SessionUser | null): Promise<Session> {
  if (!user || user.mustChangePassword) return { user };
  return user.role === 'admin'
    ? { user, admin: await adminData(db) }
    : { user, customer: await customerData(db, user.id) };
}

/** Answers every address under /api but /api/health */
export function createApi(db: Database, clock: Clock): (request: Request) => Promise<Response> {
  return async (request) => {
    const headers = new Headers({ 'Cache-Control': 'no-store' });
    try {
      return Response.json(await handle(db, clock, request, headers), { headers });
    } catch (error) {
      const { status, message } = toRefusal(request, error);
      return Response.json({ error: message }, { status, headers });
    }
  };
}

async function handle(
  db: Database,
  clock: Clock,
  request: Request,
  headers: Headers
): Promise<unknown> {
  const { pathname, host } = new URL(request.url);
  const route = routes.find(
    (each) => each.method === request.method && each.address.test({ pathname })
  );
  const ids = (route?.address.exec({ pathname })?.pathname.groups ?? {}) as Record<string, string>;
  if (!route || !z.array(z.uuid()).safeParse(Object.values(ids)).success) {
    throw new Refusal(404, 'ไม่พบที่อยู่นี้');
  }
  // Browsers name the page that asks for a change, so another site cannot ask in someone's name
  const origin = URL.parse(request.headers.get('origin') ?? '');
  if (route.method !== 'GET' && origin?.host !== host) {
    throw new Refusal(403, 'รับคำสั่งจากหน้าเว็บของ EABYM เท่านั้น');
  }

  const user = await findUser(db, request);
  if (route.access !== 'anyone') {
    if (!user) throw new Refusal(401, 'หมดเวลาการเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่');
    if (route.access !== 'signed in') {
      if (user.mustChangePassword) throw new Refusal(403, 'กรุณาตั้งรหัสผ่านใหม่ก่อนใช้งาน');
      if (user.role !== route.access) throw new Refusal(403, 'บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้');
    }
  }
  const body = route.body ? route.body.parse(await readJson(request)) : null;
  return route.answer({ db, clock, request, headers, ids, body, user } as Call<never, never>);
}
