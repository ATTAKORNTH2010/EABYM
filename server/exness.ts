/**
 * Reads a trading account from the Exness Trader API (https://www.exness-api.com). Every request is
 * a GET, so nothing in this file can open, change or close an order.
 */
import { createHash, createPrivateKey, createPublicKey, type KeyObject, sign } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import type { closedTrades, openPositions } from '../db/schema.js';
import { Refusal } from './http.js';

/** Tells which host serves an account. Everything else is asked of that host. */
const DISCOVERY = 'https://api.exness.com';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export interface Access {
  accountNumber: string;
  apiKeyId: string;
  signingKey: KeyObject;
}

/** For the requests of one task, which have to be done in time together */
export interface Connection {
  access: Access;
  host: string;
  signal: AbortSignal;
  /** Asks again after a while when Exness wants a pause, as nobody waits for the answer */
  isPatient: boolean;
}

type Row<Table extends typeof openPositions | typeof closedTrades> = Omit<
  Table['$inferInsert'],
  'id' | 'tradingAccountId'
>;

/** What Exness says about an account, ready for the database */
export interface Report {
  host: string;
  takenAt: Date;
  latencyMs: number;
  name: string | null;
  mode: 'real' | 'demo';
  account: {
    currency: string;
    accountType: string | null;
    leverage: string;
    balance: number;
    equity: number;
    marginUsed: number;
  };
  positions: Row<typeof openPositions>[];
  trades: Row<typeof closedTrades>[];
}

/**
 * Why Exness gave nothing to work with. The message is shown to the person.
 * key: it does not accept this key for this account, so asking again changes nothing.
 * host: nobody answered there, or something that is not the API did.
 * other: anything else, which may pass.
 */
export class ExnessRefusal extends Refusal {
  constructor(
    readonly reason: 'key' | 'host' | 'other',
    message: string
  ) {
    super(reason === 'host' ? 502 : 409, message);
  }
}

// ---------------------------------------------------------------- Signing

/** What comes before the 32 bytes of an Ed25519 key in the PKCS#8 form that Node reads */
const PKCS8_START = Buffer.from('302e020100300506032b657004220420', 'hex');

/** Takes the 128 characters that Exness shows once, or a key of one's own in a PEM file */
export function loadSigningKey(typed: string): KeyObject {
  const text = typed.replace(/[\s\p{Cf}]+/gu, ''); // Cf: characters that do not show
  const pem = /^-----BEGINPRIVATEKEY-----(.+)-----ENDPRIVATEKEY-----$/.exec(text);
  const own = pem && readKey(Buffer.from(pem[1], 'base64'));
  if (own) return own.key;

  // The last 64 characters are the public half of the first 64. So the key can be told from
  // anything copied along with it, and a slip in copying shows.
  const runs = text.match(/[0-9a-f]{128,}/gi) ?? [];
  for (const run of runs) {
    for (let start = 0; start + 128 <= run.length; start++) {
      const raw = Buffer.from(run.slice(start, start + 128), 'hex');
      const found = readKey(Buffer.concat([PKCS8_START, raw.subarray(0, 32)]));
      if (found?.publicHalf.equals(raw.subarray(32))) return found.key;
    }
  }
  throw new Refusal(
    400,
    pem || runs.length > 0
      ? 'Private key ไม่ถูกต้อง อาจคัดลอกผิดบางตัว กรุณาคัดลอกใหม่'
      : `Private key ต้องเป็นตัวเลข 0–9 กับตัวอักษร a–f รวม 128 ตัว ที่กรอกมายาว ${text.length} ตัว กรุณาคัดลอกใหม่`
  );
}

/** Nothing if it is not an Ed25519 key */
function readKey(der: Buffer) {
  try {
    const key = createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
    if (key.asymmetricKeyType !== 'ed25519') return null;
    const publicHalf = createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32);
    return { key, publicHalf };
  } catch {
    return null;
  }
}

function signedHeaders({ apiKeyId, signingKey }: Access, path: string): Record<string, string> {
  const timestamp = Date.now();
  const data = Buffer.from(
    JSON.stringify({
      api_key: apiKeyId,
      idempotency_key: '',
      timestamp,
      sign_version: 1,
      method: 'GET',
      path,
      body_hash: createHash('sha256').update('').digest('base64url'),
    })
  );
  return {
    'User-Agent': 'account-reader/1.0',
    'EXN-API-KEY': apiKeyId,
    'EXN-IDEMPOTENCY-KEY': '',
    'EXN-TIMESTAMP': String(timestamp),
    'EXN-SIGN-VERSION': '1',
    'EXN-DATA': data.toString('base64url'),
    'EXN-SIGN': sign(null, data, signingKey).toString('base64url'),
  };
}

// ---------------------------------------------------------------- Asking

function refusalOf(status: number, code: number | undefined, account: string): ExnessRefusal {
  switch (code) {
    case 1000:
      return new ExnessRefusal(
        'key',
        'Exness ไม่รับ API Key นี้ อาจคัดลอกไม่ครบ ถูกลบ หรือหมดอายุ (รหัส 1000)'
      );
    case 1001:
      return new ExnessRefusal(
        'key',
        'Private key ไม่ใช่คู่ของ API Key นี้ กรุณาคัดลอกใหม่ทั้งสองค่า (รหัส 1001)'
      );
    case 1002:
      return new ExnessRefusal(
        'key',
        `API Key นี้เปิดดูบัญชี #${account} ไม่ได้ กรุณาสร้างกุญแจใหม่โดยเลือก Trading แบบ Read-only เลือกบัญชีนี้ และไม่จำกัด IP ถ้าไม่มีบัญชีนี้ให้เลือก แปลว่าไม่ได้อยู่บนแพลตฟอร์ม Exness (รหัส 1002)`
      );
    case 2000:
    case 2001:
      return new ExnessRefusal(
        'key',
        `Exness ไม่พบบัญชี #${account} หรือบัญชีถูกปิดแล้ว (รหัส ${code})`
      );
  }
  if (status === 429) {
    return new ExnessRefusal('other', 'Exness ให้เว้นช่วงก่อน กรุณารอสักครู่แล้วลองใหม่');
  }
  if (code === undefined || status >= 500) {
    return new ExnessRefusal('host', `Exness ยังไม่ให้ข้อมูลในขณะนี้ กรุณาลองใหม่ (HTTP ${status})`);
  }
  return new ExnessRefusal('other', `Exness ไม่ให้ข้อมูลส่วนหนึ่ง กรุณาลองใหม่ (รหัส ${code})`);
}

const ErrorAnswer = z.object({ code: z.number() });

/** The account's number goes in place of {account}. The log keeps the address without it. */
export async function get<Shape extends z.ZodType>(
  at: Connection,
  address: string,
  query: Record<string, string>,
  shape: Shape
): Promise<z.output<Shape>> {
  const { access, host, signal } = at;
  const url = new URL(
    host.replace(/\/$/, '') + address.replace('{account}', access.accountNumber)
  );
  url.search = new URLSearchParams(query).toString();

  let status: number;
  let body: unknown;
  try {
    const response = await fetch(url, {
      headers: signedHeaders(access, url.pathname + url.search),
      redirect: 'manual', // The signed headers are for this host only
      signal,
    });
    status = response.status;
    const text = await response.text();
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  } catch (error) {
    const { name, cause } = error as Error & { cause?: { code?: string } };
    console.error(`Exness ${address}: ${name} ${cause?.code ?? ''}`);
    throw new ExnessRefusal('host', 'ติดต่อ Exness ไม่ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
  }

  if (status !== 200) {
    const code = ErrorAnswer.safeParse(body).data?.code;
    console.error(`Exness ${address}: HTTP ${status}, code ${code ?? 'none'}`);
    if (status === 429 && at.isPatient) {
      await sleep(3_000);
      return get(at, address, query, shape); // Until the time of the connection is up
    }
    throw refusalOf(status, code, access.accountNumber);
  }
  const read = shape.safeParse(body);
  if (!read.success) {
    const where = read.error.issues.map((issue) => `${issue.path.join('.')} ${issue.code}`);
    console.error(`Exness ${address}: not as documented:`, where.slice(0, 5).join(', '));
    throw new ExnessRefusal('other', 'Exness ส่งข้อมูลมาในรูปแบบที่ EABYM ยังไม่รู้จัก');
  }
  return read.data;
}

/** For what the screens can do without: nothing if Exness does not give it */
const ifGiven = <T>(answer: Promise<T>): Promise<T | null> =>
  answer.catch((error) => {
    if (error instanceof ExnessRefusal) return null;
    throw error;
  });

// ---------------------------------------------------------------- What it answers

const decimal = z
  .string()
  .regex(/^[+-]?\d+(\.\d+)?$/)
  .transform(Number);
const moment = z.iso.datetime({ offset: true }).transform((text) => new Date(text));
const direction = z.enum(['buy', 'sell']);

const AccessPoint = z.object({ access_point: z.url({ protocol: /^https$/ }) });

const Details = z.object({
  account_type: z.string().nullish(),
  account_name: z.string().nullish(),
  is_demo: z.boolean(),
  settings: z.object({ currency: z.string().regex(/^[A-Z]{3}$/), leverage: z.string() }),
});

const Position = z.object({
  position_id: z.string(),
  direction,
  instrument: z.string(),
  volume: decimal,
  open_price: decimal.nullish(),
  create_time: moment,
  commission: decimal.nullish(),
  swap: decimal.nullish(),
});
const Snapshot = z.object({
  orders: z
    .array(
      z.object({
        order_type: z.string(),
        position_id: z.string().nullish(),
        stop_loss_price: decimal.nullish(),
        take_profit_price: decimal.nullish(),
      })
    )
    .nullish(),
  positions: z.array(Position).nullish(),
  account_state: z.object({ balance: decimal, equity: decimal, used_margin: decimal }),
});

const Limits = z.object({
  limits: z.object({
    rest: z.object({
      methods: z.array(
        z.object({
          api_operation_id: z.string(),
          limits: z
            .object({
              history_age_days: z.number().nullish(),
              history_range_days: z.number().nullish(),
            })
            .nullish(),
        })
      ),
    }),
  }),
});

const pageOf = <Item extends z.ZodType>(item: Item) =>
  z.object({ items: z.array(item), next_cursor: z.string().nullish() });

const Deal = z.object({
  deal_id: z.string(),
  order_id: z.string().nullish(),
  position_id: z.string().nullish(),
  type: z.string(),
  direction: direction.nullish(),
  instrument: z.string().nullish(),
  volume: decimal.nullish(),
  price: decimal.nullish(),
  profit: z.object({ amount: decimal.nullish() }).nullish(),
  create_time: moment,
  commission: decimal.nullish(),
});
const DealItem = z.object({ deal: Deal });
const OrderItem = z.object({
  order: z.object({ order_id: z.string(), reason: z.string().nullish() }),
});

const Conditions = z.object({
  contract_size: decimal,
  base_currency: z.string().nullish(),
  quote_currency: z.string().nullish(),
  point_digits: z.int().nullish(),
  volume_min: decimal.nullish(),
  volume_max: decimal.nullish(),
  volume_step: decimal.nullish(),
  trade_mode: z.string().nullish(),
  commission_settings: z
    .object({
      commission_type: z.string().nullish(),
      commission_value: z.object({ amount: decimal, currency: z.string() }).nullish(),
    })
    .nullish(),
});
const Prices = z.object({ open: z.number(), high: z.number(), low: z.number(), close: z.number() });
const Candles = z.object({
  candles: z.array(z.object({ time: moment, bid: Prices, ask: Prices, volume: z.number() })),
});

type Position = z.output<typeof Position>;
type Snapshot = z.output<typeof Snapshot>;
export type Candle = z.output<typeof Candles>['candles'][number];
type Deal = z.output<typeof Deal>;

// ---------------------------------------------------------------- Reading an account

/**
 * Without a host it is looked up first, which Exness wants done rarely: keep the one that comes
 * back. The time, in milliseconds, is for everything that is asked through the connection.
 */
export async function connectionTo(
  access: Access,
  knownHost: string | null,
  time: number,
  isPatient = false
): Promise<Connection> {
  const at = { access, host: DISCOVERY, signal: AbortSignal.timeout(time), isPatient };
  if (knownHost) return { ...at, host: knownHost };
  const query = { account_id: access.accountNumber };
  const { access_point: host } = await get(at, '/v1/trading/access-point', query, AccessPoint);
  return { ...at, host };
}

export const snapshotOf = (at: Connection): Promise<Snapshot> =>
  get(at, '/v1/trading/accounts/{account}/snapshot', {}, Snapshot);

/**
 * Asks for everything the screens show. "since" is where the history starts; without it, as far
 * back as Exness goes.
 */
export async function readAccount(
  access: Access,
  knownHost: string | null,
  since: Date | null
): Promise<Report> {
  // The page itself gives up after 30 seconds. After the first time there is less to read, and
  // whatever else the person does waits for the answer.
  const at = await connectionTo(access, knownHost, since ? 10_000 : 20_000);

  const takenAt = new Date();
  const [details, snapshot, limits] = await Promise.all([
    get(at, '/v1/configuration/accounts/{account}/account', {}, Details),
    timed(snapshotOf(at)),
    ifGiven(get(at, '/v1/configuration/accounts/{account}/limits', {}, Limits)),
  ]);
  const { balance, equity, used_margin: marginUsed } = snapshot.answer.account_state;
  const { currency, leverage } = details.settings;

  /** Exness keeps about a month, and answers for a limited number of days at once */
  const periodOf = (operation: string) => {
    const methods = limits?.limits.rest.methods ?? [];
    const own = methods.find((method) => method.api_operation_id === operation)?.limits;
    // An hour less, or the start is too old by the time the request arrives
    const oldest = takenAt.getTime() - (own?.history_age_days ?? 30) * DAY + HOUR;
    return {
      from: Math.max(oldest, since?.getTime() ?? 0),
      to: takenAt.getTime(),
      step: (own?.history_range_days ?? 30) * DAY,
    };
  };
  const items = await history(at, 'deals', {}, periodOf('getDealsHistory'), DealItem);
  const deals = [...new Map(items.map(({ deal }) => [deal.deal_id, deal])).values()];
  const [orders, positions] = await Promise.all([
    deals.some((deal) => deal.type === 'close')
      ? ifGiven(
          history(at, 'orders', { order_state: 'filled' }, periodOf('getOrdersHistory'), OrderItem)
        )
      : null,
    openOrders(at, snapshot.answer, currency),
  ]);
  const reasons = new Map(orders?.map(({ order }) => [order.order_id, order.reason]));

  return {
    host: at.host,
    takenAt,
    latencyMs: snapshot.took,
    name: details.account_name || null,
    mode: details.is_demo ? 'demo' : 'real',
    account: {
      currency,
      accountType: details.account_type || null,
      leverage,
      balance,
      equity,
      marginUsed,
    },
    positions,
    trades: tradesIn(deals, reasons, new Set(positions.map(({ ticket }) => ticket))),
  };
}

async function timed<T>(request: Promise<T>): Promise<{ answer: T; took: number }> {
  const start = performance.now();
  const answer = await request;
  return { answer, took: Math.round(performance.now() - start) };
}

/** Every page, from old to new */
async function history<Item extends z.ZodType>(
  at: Connection,
  kind: 'deals' | 'orders',
  filter: Record<string, string>,
  { from, to, step }: { from: number; to: number; step: number },
  item: Item
): Promise<z.output<Item>[]> {
  const items: z.output<Item>[] = [];
  const limit = '200';
  for (let start = from; start < to; start += step) {
    let query: Record<string, string> = {
      ...filter,
      from: new Date(start).toISOString(),
      to: new Date(Math.min(start + step, to)).toISOString(),
      limit,
    };
    for (;;) {
      const page = await get(at, `/v1/history/accounts/{account}/${kind}`, query, pageOf(item));
      items.push(...page.items);
      if (!page.next_cursor) break;
      query = { cursor: page.next_cursor, limit }; // It stands for the period and the filter
    }
  }
  return items;
}

// ---------------------------------------------------------------- Open orders

/**
 * Exness reports the profit of the account, not of each order. With one order open that is the same
 * thing. With more, each one is worked out from the latest price, so it is close but not exact.
 */
async function openOrders(
  at: Connection,
  { positions, orders, account_state: { balance, equity } }: Snapshot,
  currency: string
): Promise<Row<typeof openPositions>[]> {
  const open = positions ?? [];
  const symbols = open.length > 1 ? [...new Set(open.map(({ instrument }) => instrument))] : [];
  const quotes = new Map(
    await Promise.all(
      symbols.map(async (symbol) => [symbol, await ifGiven(quoteOf(at, symbol))] as const)
    )
  );

  return open.map((position) => {
    // The limits on a loss and a profit are an order of their own
    const limits = orders?.filter(
      (order) => order.order_type === 'sltp' && order.position_id === position.position_id
    );
    const quote = quotes.get(position.instrument);
    const price = position.direction === 'buy' ? quote?.bid : quote?.ask;
    const worth = quote && price ? profitAt(position, price, quote, currency) : null;
    return {
      ticket: position.position_id,
      symbol: position.instrument,
      side: sideOf(position.direction),
      lot: position.volume,
      openPrice: position.open_price,
      currentPrice: price,
      stopLoss: limits?.find((order) => order.stop_loss_price)?.stop_loss_price,
      takeProfit: limits?.find((order) => order.take_profit_price)?.take_profit_price,
      swap: position.swap ?? 0,
      commission: cost(position.commission),
      profit: open.length === 1 ? equity - balance : worth,
      openedAt: position.create_time,
    };
  });
}

/** The bars that opened last, up to a moment and from old to new. The last one may still be open. */
export async function candlesOf(
  at: Connection,
  instrument: string,
  timeframe: string,
  until: number,
  count: number
): Promise<Candle[]> {
  const { candles } = await get(
    at,
    '/v1/market-data/accounts/{account}/candles',
    {
      instrument,
      timeframe,
      price_type: 'both',
      from: new Date(until).toISOString(),
      count: String(-count),
    },
    Candles
  );
  return candles;
}

/** The latest prices of an instrument */
export async function priceOf(at: Connection, symbol: string) {
  const last = (await candlesOf(at, symbol, 'M1', Date.now(), 1)).at(-1);
  if (!last) throw new ExnessRefusal('other', 'Exness ยังไม่มีราคาล่าสุด');
  return { bid: last.bid.close, ask: last.ask.close };
}

/** The same, with the terms it is traded on */
export async function quoteOf(at: Connection, symbol: string) {
  const [conditions, price] = await Promise.all([
    get(
      at,
      `/v1/configuration/accounts/{account}/instruments/${encodeURIComponent(symbol)}/conditions`,
      {},
      Conditions
    ),
    priceOf(at, symbol),
  ]);
  return { ...price, ...conditions };
}

/** Nothing if it takes the rate of a third currency, such as EURGBP in an account in USD */
function profitAt(
  position: Position,
  price: number,
  { contract_size, base_currency, quote_currency }: z.output<typeof Conditions>,
  currency: string
): number | null {
  if (!position.open_price) return null;
  const gain =
    position.direction === 'buy' ? price - position.open_price : position.open_price - price;
  const profit = gain * position.volume * contract_size;
  if (quote_currency === currency) return profit;
  return base_currency === currency ? profit / price : null;
}

// ---------------------------------------------------------------- Closed orders

const CLOSE_REASONS: Record<string, Row<typeof closedTrades>['closeReason']> = {
  sl: 'SL',
  tp: 'TP',
  so: 'Stop Out',
};

const sideOf = (side: 'buy' | 'sell') => (side === 'buy' ? 'BUY' : 'SELL');
/** A commission is money paid, whichever sign it comes with */
const cost = (commission: number | null | undefined) => -Math.abs(commission ?? 0);
const total = (deals: Deal[], value: (deal: Deal) => number) =>
  deals.reduce((sum, deal) => sum + value(deal), 0);

/**
 * One row for each time an order was closed, in whole or in part. Exness books the commission at
 * both ends, and the swap day by day as deals of their own: a closing gets its share of the opening
 * commission, and the swap since the closing before it. Fees and dividends count as swap.
 */
function tradesIn(
  deals: Deal[],
  reasons: Map<string, string | null | undefined>,
  stillOpen: Set<string>
): Row<typeof closedTrades>[] {
  const byTicket = new Map<string, Deal[]>();
  for (const deal of deals) {
    if (!deal.position_id) continue; // A deposit or a withdrawal
    byTicket.set(deal.position_id, [...(byTicket.get(deal.position_id) ?? []), deal]);
  }

  const trades: Row<typeof closedTrades>[] = [];
  for (const [ticket, own] of byTicket) {
    const openings = own.filter(({ type }) => type === 'open');
    const openedLot = total(openings, ({ volume }) => volume ?? 0);
    const openCommission = total(openings, ({ commission }) => cost(commission));
    const openPrice =
      openedLot > 0
        ? total(openings, ({ price, volume }) => (price ?? 0) * (volume ?? 0)) / openedLot
        : null;

    let swap = 0;
    let last: Row<typeof closedTrades> | undefined;
    for (const deal of own) {
      if (deal.type !== 'open' && deal.type !== 'close') swap += deal.profit?.amount ?? 0;
      if (deal.type !== 'close' || !deal.instrument || !deal.direction) continue;
      const lot = deal.volume ?? 0;
      last = {
        dealId: deal.deal_id,
        ticket,
        symbol: deal.instrument,
        // Closing an order is a deal the other way
        side: sideOf(openings[0]?.direction ?? (deal.direction === 'buy' ? 'sell' : 'buy')),
        lot,
        openPrice,
        closePrice: deal.price,
        profit: deal.profit?.amount ?? 0,
        swap,
        commission:
          cost(deal.commission) + (openedLot > 0 ? (openCommission * lot) / openedLot : 0),
        openedAt: openings[0]?.create_time,
        closedAt: deal.create_time,
        closeReason: CLOSE_REASONS[reasons.get(deal.order_id ?? '') ?? ''] ?? 'Manual',
      };
      trades.push(last);
      swap = 0;
    }
    if (last && !stillOpen.has(ticket)) last.swap = (last.swap ?? 0) + swap;
  }
  return trades;
}
