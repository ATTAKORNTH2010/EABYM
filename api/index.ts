import { db } from '../db/client.js';
import { createApi } from '../server/app.js';

/** vercel.json sends every address under /api here, except files in this folder such as health.ts */
export default { fetch: createApi(db) };
