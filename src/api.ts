/** Calls the server in /server. The shapes it answers with are in src/types/api.ts. */

/** A request that did not go through. The message is in Thai and can be shown as it is. */
export class ApiError extends Error {
  constructor(
    /** 0 if the server could not be reached */
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

let last: Promise<unknown> = Promise.resolve();

/** One request at a time, so that an older answer never replaces a newer one on the screen */
export function callApi<Answer>(method: string, address: string, body?: unknown): Promise<Answer> {
  const answer = last.then(() => send(method, address, body)) as Promise<Answer>;
  last = answer.catch(() => undefined);
  return answer;
}

async function send(method: string, address: string, body: unknown): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`/api/${address}`, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new ApiError(0, 'เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง');
  }
  // Vercel answers by itself, in another form, when the server crashes
  const answer = await response.json().catch(() => null);
  if (response.ok && answer) return answer;
  const message = typeof answer?.error === 'string' ? answer.error : null;
  throw new ApiError(response.status, message ?? 'ระบบขัดข้อง กรุณาลองใหม่อีกครั้ง');
}
