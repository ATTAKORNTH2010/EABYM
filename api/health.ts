import { sql } from 'drizzle-orm';
import { db } from '../db/client.js';

/** Says whether this deployment reaches its database, and which one it is. */
export async function GET(): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const { rows } = await db.execute<{ database: string; migrations: number }>(sql`
      select
        (select shobj_description(oid, 'pg_database') from pg_database where datname = current_database()) as database,
        (select count(*)::int from drizzle.__drizzle_migrations) as migrations`);
    return Response.json({ ok: true, deployment: process.env.VERCEL_ENV, ...rows[0] }, { headers });
  } catch (error) {
    console.error('Health check failed:', error);
    return Response.json({ ok: false }, { status: 503, headers });
  }
}
