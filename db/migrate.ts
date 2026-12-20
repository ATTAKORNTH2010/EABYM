/**
 * Brings this environment's database up to date. Every Vercel build runs it, after the app is built.
 * By hand, for the Preview database: npm run db:migrate
 */
import { fileURLToPath } from 'node:url';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client, escapeIdentifier, escapeLiteral } from 'pg';
import { connectionString, toDatabase } from './connect.js';
import journal from './migrations/meta/_journal.json' with { type: 'json' };

/** Stored as the database's comment, so a script can tell real data from sample data */
export type DatabaseLabel = 'production' | 'preview';

const migrationsFolder = fileURLToPath(new URL('./migrations', import.meta.url));

export async function readLabel(client: Client) {
  const { rows } = await client.query<{ name: string; label: DatabaseLabel | null }>(
    `select datname as name, shobj_description(oid, 'pg_database') as label
     from pg_database where datname = current_database()`
  );
  return rows[0];
}

export async function migrateDatabase(client: Client, label: DatabaseLabel): Promise<void> {
  // Two builds can run at once; the second waits here, then finds nothing left to do
  await client.query(`select pg_advisory_lock(hashtext('eabym migrations'))`);
  try {
    const current = await readLabel(client);
    if (current.label && current.label !== label) {
      throw new Error(`This is the ${current.label} database, but the build is for ${label}.`);
    }
    await migrate(toDatabase(client), { migrationsFolder });

    // migrate() says nothing about a file that changed after it ran, or that is older than the last
    // one that ran. Stop the build then: the new version would run on tables it does not expect.
    const { rows } = await client.query<{ hash: string }>(
      'select hash from drizzle.__drizzle_migrations'
    );
    const files = readMigrationFiles({ migrationsFolder });
    const skipped = journal.entries.filter(
      (_, i) => !rows.some(({ hash }) => hash === files[i].hash)
    );
    if (skipped.length > 0) {
      const names = skipped.map(({ tag }) => tag).join(', ');
      throw new Error(`Skipped ${names}. docs/database.md says what to do ("migration ถูกข้าม").`);
    }

    await client.query(
      `comment on database ${escapeIdentifier(current.name)} is ${escapeLiteral(label)}`
    );
  } finally {
    await client.query(`select pg_advisory_unlock(hashtext('eabym migrations'))`);
  }
}

if (import.meta.main) {
  const label = process.env.VERCEL_ENV === 'production' ? 'production' : 'preview';
  const client = new Client({ connectionString: connectionString('DATABASE_URL_UNPOOLED') });
  await client.connect();
  try {
    await migrateDatabase(client, label);
    console.log(`The ${label} database is up to date (${journal.entries.length} migrations).`);
  } finally {
    await client.end();
  }
}
