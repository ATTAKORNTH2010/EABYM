import { DrizzleQueryError } from 'drizzle-orm/errors';
import type { DatabaseError } from 'pg';
import { z } from 'zod';
import { th } from 'zod/locales';

z.config(th());

/** Stops a request. The message is shown to the person as it is. */
export class Refusal extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

/** For a customer, plan, package, broker or account that is not there, or not this person's */
export const choiceIsGone = () =>
  new Refusal(409, 'ข้อมูลที่เลือกถูกลบหรือเปลี่ยนไปแล้ว กรุณาโหลดหน้าใหม่แล้วลองอีกครั้ง');

/** Rules in the database that a correct request can still run into */
const DATABASE_REFUSALS: Record<string, string> = {
  users_email_unique: 'อีเมลนี้มีบัญชีอยู่แล้ว',
  sign_ups_email_unique: 'อีเมลนี้ส่งคำขอสมัครไว้แล้ว กรุณารอผู้ดูแลระบบ (Admin) อนุมัติ',
  trading_accounts_number_unique: 'เลขบัญชีเทรดนี้ลงทะเบียนกับโบรกเกอร์นี้อยู่แล้ว',
};

/** Not a database error itself: it lists the values sent, such as emails and password hashes */
export function logFailure(what: string, error: unknown): void {
  if (error instanceof DrizzleQueryError) {
    const { code, message } = error.cause as DatabaseError;
    console.error(`${what} failed:`, code, message, error.query);
  } else {
    console.error(`${what} failed:`, error);
  }
}

export function toRefusal(request: Request, error: unknown): Refusal {
  if (error instanceof Refusal) return error;
  if (error instanceof z.ZodError) {
    const { message, path } = error.issues[0];
    return new Refusal(400, path.length > 0 ? `${message} (${path.join('.')})` : message);
  }

  if (error instanceof DrizzleQueryError) {
    const { code, constraint = '' } = error.cause as DatabaseError;
    if (constraint in DATABASE_REFUSALS) return new Refusal(409, DATABASE_REFUSALS[constraint]);
    if (code === '23503') return choiceIsGone(); // points at a row that does not exist
  }
  logFailure(`${request.method} ${new URL(request.url).pathname}`, error);
  return new Refusal(500, 'ระบบขัดข้อง กรุณาลองใหม่อีกครั้ง');
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new Refusal(400, 'อ่านข้อมูลที่ส่งมาไม่ได้');
  }
}

export const text = (longest: number) => z.string().trim().min(1).max(longest);

/** A box that may stay empty, which is stored as nothing */
export const optionalText = (longest: number) =>
  z
    .string()
    .trim()
    .max(longest)
    .nullable()
    .transform((value) => value || null);
