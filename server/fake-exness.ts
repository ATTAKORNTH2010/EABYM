/** Stands in for the Exness Trader API in the tests. It checks every request the way Exness does. */
import { createHash, createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import type { Bar } from './strategy/chart.js';

const DISCOVERY = 'https://api.exness.com';
const HOST = 'https://account-host.exness.test';
const HEADERS = [
  'exn-api-key',
  'exn-idempotency-key',
  'exn-timestamp',
  'exn-sign-version',
  'exn-data',
  'exn-sign',
];

export interface FakeDeal {
  deal_id: string;
  type: string;
  create_time: string;
  [field: string]: unknown;
}

export interface FakeAccount {
  details: object;
  /** Of the snapshot */
  state: { orders?: object[]; positions?: object[]; account_state: object };
  deals: FakeDeal[];
  /** Why an order was carried out, by the order's id */
  reasons: Record<string, string>;
  symbols: Record<string, FakeSymbol>;
}

export interface FakeSymbol {
  /** The latest prices */
  bid: number;
  ask: number;
  conditions: object;
  /** By timeframe, from old to new. Without them, a bar at the latest prices. */
  bars?: Map<string, Bar[]>;
  /** Of the bars, if it is not the one of the latest prices */
  usualSpread?: number;
}

/** A pair as Exness hands it out: the private half ends with the public one */
export function newKeyPair(apiKeyId: string) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const last32 = (key: Buffer) => key.subarray(-32).toString('hex');
  const seed = last32(privateKey.export({ format: 'der', type: 'pkcs8' }));
  const publicHalf = last32(publicKey.export({ format: 'der', type: 'spki' }));
  return {
    apiKeyId,
    privateKey: seed + publicHalf,
    pem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
    spki: publicKey.export({ format: 'der', type: 'spki' }),
  };
}
export type FakeKey = ReturnType<typeof newKeyPair>;

export class FakeExness {
  accounts = new Map<string, FakeAccount>();
  /** Which accounts a key opens */
  keys = new Map<string, { spki: Buffer; accounts: string[] }>();
  /** The address of every request, without the host */
  asked: string[] = [];
  /** Answers instead of the API while it is set */
  outage: (() => Response) | null = null;
  historyDays = { history_age_days: 30, history_range_days: 7 };
  pageSize = 2;

  allow({ apiKeyId, spki }: FakeKey, ...accounts: string[]) {
    this.keys.set(apiKeyId, { spki, accounts });
  }

  /** In place of the global fetch */
  fetch = async (input: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input));
    const path = url.pathname + url.search;
    this.asked.push(path);
    if (init.signal?.aborted) throw init.signal.reason;
    if (this.outage) return this.outage();
    if ((init.method ?? 'GET') !== 'GET') throw new Error(`EABYM only reads: ${init.method} ${path}`);
    if (init.redirect !== 'manual') throw new Error('A redirect would carry the signature along');

    const headers = new Headers(init.headers);
    const missing = [...HEADERS, 'user-agent'].filter((name) => !headers.has(name));
    if (missing.length > 0) throw new Error(`Missing headers: ${missing.join(', ')}`);
    const key = this.keys.get(headers.get('exn-api-key')!);
    if (!key) return refuse(401, 1000, 'AUTH_INVALID_API_KEY');
    const data = Buffer.from(headers.get('exn-data')!, 'base64url');
    const expected = JSON.stringify({
      api_key: headers.get('exn-api-key'),
      idempotency_key: headers.get('exn-idempotency-key'),
      timestamp: Number(headers.get('exn-timestamp')),
      sign_version: 1,
      method: 'GET',
      path,
      body_hash: createHash('sha256').digest('base64url'),
    });
    const publicKey = createPublicKey({ key: key.spki, format: 'der', type: 'spki' });
    const signature = Buffer.from(headers.get('exn-sign')!, 'base64url');
    const isFresh = Math.abs(Date.now() - Number(headers.get('exn-timestamp'))) < 5_000;
    if (!isFresh || data.toString() !== expected || !verify(null, data, publicKey, signature)) {
      return refuse(401, 1001, 'AUTH_INVALID_SIGNATURE');
    }

    if (url.pathname === '/v1/trading/access-point') {
      if (url.origin !== DISCOVERY) return refuse(404, 3000, 'REQUEST_NOT_FOUND');
      const id = url.searchParams.get('account_id')!;
      if (!key.accounts.includes(id)) return refuse(403, 1002, 'AUTH_PERMISSION_DENIED');
      return Response.json({ access_point: HOST, account_id: id });
    }
    const [, id, what] = /^\/v1\/[a-z-]+\/accounts\/(\d+)\/(.+)$/.exec(url.pathname) ?? [];
    const account = this.accounts.get(id);
    if (url.origin !== HOST || !account) return refuse(404, 2000, 'ACCOUNT_NOT_FOUND');
    if (!key.accounts.includes(id)) return refuse(403, 1002, 'AUTH_PERMISSION_DENIED');
    return this.answer(account, what, url.searchParams);
  };

  private answer(account: FakeAccount, what: string, query: URLSearchParams): Response {
    if (what === 'account') return Response.json(account.details);
    if (what === 'snapshot') return Response.json(account.state);
    if (what === 'limits') {
      const methods = ['getDealsHistory', 'getOrdersHistory'].map((api_operation_id) => ({
        api_operation_id,
        limits: this.historyDays,
      }));
      return Response.json({ limits: { rest: { methods } } });
    }
    if (what === 'deals') {
      return this.page(
        query,
        account.deals.map((deal) => ({ event_time: deal.create_time, deal }))
      );
    }
    if (what === 'orders') {
      const filled = account.deals.filter(({ order_id }) => order_id);
      return this.page(
        query,
        filled.map(({ order_id, create_time }) => ({
          event_time: create_time,
          order: {
            order_id,
            order_type: 'market',
            state: 'filled',
            create_time,
            reason: account.reasons[String(order_id)] ?? 'undefined',
          },
        }))
      );
    }
    if (what === 'instruments') return Response.json({ instruments: Object.keys(account.symbols) });
    const symbol = account.symbols[query.get('instrument') ?? what.split('/')[1]];
    if (!symbol) return refuse(404, 4000, 'MARKET_INSTRUMENT_NOT_FOUND');
    if (what.endsWith('/conditions')) return Response.json(symbol.conditions);
    if (what === 'candles') return this.candles(symbol, query);
    return refuse(404, 3000, 'REQUEST_NOT_FOUND');
  }

  /** A negative count goes back from a moment, with the bar that is still open at the end */
  private candles(symbol: FakeSymbol, query: URLSearchParams): Response {
    const { bid, ask, bars, usualSpread = ask - bid } = symbol;
    const [from, count] = [Date.parse(query.get('from')!), Number(query.get('count'))];
    if (query.get('price_type') !== 'both' || !(count < 0 && count >= -1000)) {
      return refuse(400, 3001, 'REQUEST_INVALID_PARAMETERS');
    }
    const now = { time: from, open: bid, high: bid, low: bid, close: bid, volume: 1 };
    const own = bars?.get(query.get('timeframe')!);
    const spread = own ? usualSpread : ask - bid;
    return Response.json({
      candles: (own ?? [now])
        .filter(({ time }) => time <= from)
        .slice(count)
        .map(({ time, volume, ...prices }) => ({
          time: new Date(time).toISOString().replace('.000Z', '+00:00'),
          bid: prices,
          ask: Object.fromEntries(
            Object.entries(prices).map(([name, price]) => [name, price + spread])
          ),
          volume,
        })),
    });
  }

  /** The cursor is made up here, as it is opaque to whoever reads it */
  private page(query: URLSearchParams, all: { event_time: string }[]): Response {
    const cursor = query.get('cursor');
    if (cursor && query.has('from')) return refuse(400, 3001, 'REQUEST_INVALID_PARAMETERS');
    const [from, to, start] = cursor
      ? (JSON.parse(cursor) as [string, string, number])
      : ([query.get('from')!, query.get('to')!, 0] as const);
    const { history_age_days: age, history_range_days: range } = this.historyDays;
    const day = 86_400_000;
    if (
      Date.parse(from) < Date.now() - age * day ||
      Date.parse(to) - Date.parse(from) > range * day ||
      Date.parse(to) <= Date.parse(from)
    ) {
      return refuse(400, 3007, 'REQUEST_INVALID_TIME_RANGE');
    }
    const inPeriod = all.filter(
      ({ event_time }) =>
        Date.parse(event_time) >= Date.parse(from) && Date.parse(event_time) < Date.parse(to)
    );
    const end = start + this.pageSize;
    const isMore = end < inPeriod.length;
    return Response.json({
      items: inPeriod.slice(start, end),
      has_more: isMore,
      ...(isMore && { next_cursor: JSON.stringify([from, to, end]) }),
    });
  }
}

function refuse(status: number, code: number, error_message: string): Response {
  return Response.json({ code, error_message }, { status });
}
