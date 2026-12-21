import assert from 'node:assert/strict';
import { Client } from 'pg';
import { connectionString } from './connect.js';
import { migrateDatabase, readLabel } from './migrate.js';
import { seed } from './seed.js';

export interface TestDatabase {
  name: string;
  url: string;
  client: Client;
  drop(): Promise<void>;
}

/** An extra database next to the Preview one, with the tables and the sample data. Drop it after. */
export async function createTestDatabase(): Promise<TestDatabase> {
  const name = `eabym_test_${Date.now()}_${process.pid}`;
  const url = new URL(connectionString('DATABASE_URL_UNPOOLED'));
  const server = new Client({ connectionString: url.toString() });
  await server.connect();
  assert.notEqual((await readLabel(server)).label, 'production');
  await server.query(`create database ${name}`);

  url.pathname = `/${name}`;
  const client = new Client({ connectionString: url.toString() });
  const drop = async () => {
    await client.end();
    await server.query(`drop database if exists ${name} with (force)`);
    await server.end();
  };
  try {
    await client.connect();
    await migrateDatabase(client, 'preview');
    await seed(client);
  } catch (error) {
    await drop();
    throw error;
  }
  return { name, url: url.toString(), client, drop };
}
