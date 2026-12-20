import { existsSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Client, Pool } from 'pg';

export type Database = NodePgDatabase;
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * DATABASE_URL goes through Neon's connection pool and is for the functions in /api.
 * DATABASE_URL_UNPOOLED is a direct connection, for migrations and other scripts.
 */
export function connectionString(name: 'DATABASE_URL' | 'DATABASE_URL_UNPOOLED'): string {
  if (!process.env[name] && existsSync('.env.local')) process.loadEnvFile('.env.local');
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. On your machine, run: npx vercel env pull .env.local`);
  const url = new URL(value);
  // Neon's "require" is checked as strictly today, but pg is about to relax it
  url.searchParams.set('sslmode', 'verify-full');
  return url.toString();
}

export function toDatabase(client: Client | Pool): Database {
  return drizzle({ client, casing: 'snake_case' });
}

/**
 * Runs queries as one customer. The rules in migrations/0002_customer_access.sql then limit them to
 * that customer's rows, so a forgotten "where" cannot show or change somebody else's data.
 */
export function asCustomer<T>(
  db: Database,
  customerId: string,
  run: (tx: Transaction) => Promise<T>
): Promise<T> {
  return db.transaction(async (tx) => {
    // Both settings end with the transaction, so the pooled connection goes back clean
    await tx.execute(
      sql`select set_config('role', 'eabym_customer', true), set_config('app.customer_id', ${customerId}, true)`
    );
    return run(tx);
  });
}
