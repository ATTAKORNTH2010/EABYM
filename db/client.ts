import { attachDatabasePool } from '@vercel/functions';
import { Pool } from 'pg';
import { connectionString, toDatabase } from './connect.js';

const pool = new Pool({ connectionString: connectionString('DATABASE_URL') });
// Closes idle connections before Vercel suspends the function
attachDatabasePool(pool);

/** For the functions in /api. Queries made for a customer go through asCustomer(). */
export const db = toDatabase(pool);
