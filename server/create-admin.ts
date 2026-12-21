/**
 * Adds an Admin, or gives an Admin who forgot their password a new temporary one. The website has
 * no way to do either, so nobody becomes an Admin through a browser.
 *
 * Production, in a folder linked to the Vercel project: npm run admin:create
 * The database in .env.local (Preview): npm run admin:create -- --preview
 */
import { execSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseEnv } from 'node:util';
import { eq, sql } from 'drizzle-orm';
import { Client } from 'pg';
import { z } from 'zod';
import { connectionString, type Database, toDatabase } from '../db/connect.js';
import { readLabel } from '../db/migrate.js';
import { hashPassword, temporaryPassword } from '../db/password.js';
import { notificationSettings, users } from '../db/schema.js';
import { shortName } from './customers.js';
import { text } from './http.js';
import { resetPassword } from './sign-in.js';

export async function createAdmin(
  db: Database,
  email: string,
  fullName: string
): Promise<{ memberCode: string; temporary: string }> {
  const temporary = temporaryPassword();
  const passwordHash = await hashPassword(temporary);
  const memberCode = await db.transaction(async (tx) => {
    const admins = await tx.$count(users, eq(users.role, 'admin'));
    const [created] = await tx
      .insert(users)
      .values({
        memberCode: `ADMIN-${String(admins + 1).padStart(3, '0')}`,
        role: 'admin',
        email,
        fullName,
        displayName: shortName(fullName),
        passwordHash,
      })
      .returning({ id: users.id, memberCode: users.memberCode });
    await tx.insert(notificationSettings).values({ userId: created.id });
    return created.memberCode;
  });
  return { memberCode, temporary };
}

/** Vercel keeps the address of the Production database. It passes through a file that is deleted. */
function productionAddress(): string {
  const folder = mkdtempSync(join(tmpdir(), 'eabym-'));
  try {
    const file = join(folder, 'production.env');
    execSync(`npx vercel env pull "${file}" --environment=production --yes`, { stdio: 'inherit' });
    return parseEnv(readFileSync(file, 'utf8')).DATABASE_URL_UNPOOLED ?? '';
  } finally {
    rmSync(folder, { recursive: true });
  }
}

async function main(): Promise<void> {
  const wanted = process.argv.includes('--preview') ? 'preview' : 'production';
  if (wanted === 'production') process.env.DATABASE_URL_UNPOOLED = productionAddress();

  const client = new Client({ connectionString: connectionString('DATABASE_URL_UNPOOLED') });
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const ask = async (question: string, rule: z.ZodType<string>): Promise<string> => {
    const answer = rule.safeParse((await prompt.question(question)).trim());
    if (answer.success) return answer.data;
    console.log(answer.error.issues[0].message);
    return ask(question, rule);
  };

  await client.connect();
  try {
    const { label } = await readLabel(client);
    if (label !== wanted) throw new Error(`This is the ${label} database, not the ${wanted} one.`);
    console.log(`\nฐานข้อมูล ${label}`);

    const db = toDatabase(client);
    let email = await ask('อีเมลของ Admin: ', z.email().max(254));
    const [found] = await db
      .select({
        id: users.id,
        role: users.role,
        memberCode: users.memberCode,
        email: users.email,
        fullName: users.fullName,
      })
      .from(users)
      .where(sql`lower(${users.email}) = lower(${email})`);

    let memberCode: string;
    let temporary: string;
    if (!found) {
      const fullName = await ask('ชื่อ-นามสกุล: ', text(120));
      ({ memberCode, temporary } = await createAdmin(db, email, fullName));
    } else if (found.role === 'admin') {
      ({ memberCode, email } = found);
      const answer = await prompt.question(
        `${memberCode} ${found.fullName} มีบัญชีอยู่แล้ว พิมพ์ y เพื่อตั้งรหัสชั่วคราวใหม่ (รหัสเดิมจะใช้ไม่ได้ทันที): `
      );
      if (answer.trim().toLowerCase() !== 'y') return;
      temporary = await resetPassword(db, found.id);
    } else {
      console.log('อีเมลนี้เป็นของลูกค้า กรุณาใช้อีเมลอื่น');
      return;
    }

    console.log(`
บัญชี Admin: ${memberCode} หรือ ${email}
รหัสชั่วคราว: ${temporary}

รหัสนี้แสดงครั้งเดียว ใช้เข้าสู่ระบบที่หน้าเว็บ แล้วระบบจะให้ตั้งรหัสผ่านของคุณเองทันที`);
  } finally {
    prompt.close();
    await client.end();
  }
}

if (import.meta.main) await main();
