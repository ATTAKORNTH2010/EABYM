import { randomBytes, randomInt, scrypt, type ScryptOptions, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify<string, Buffer, number, ScryptOptions, Buffer>(scrypt);

/** log2(N), r and p. OWASP's scrypt setting; each attempt takes about 128 MB of memory. */
const COST = { ln: 17, r: 8, p: 1 };

function run(password: string, salt: Buffer, { ln, r, p }: typeof COST, length: number) {
  const N = 2 ** ln;
  // The same Thai text can be typed as different characters, so bring both to one form
  return derive(password.normalize('NFKC'), salt, length, { N, r, p, maxmem: 256 * N * r });
}

/** One-way. The cost is stored with the hash, so it can be raised later without breaking old ones. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await run(password, salt, COST, 32);
  const cost = `ln=${COST.ln},r=${COST.r},p=${COST.p}`;
  return `$scrypt$${cost}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/.exec(stored);
  if (!parts) throw new Error('Unknown password hash format');
  const [ln, r, p] = parts.slice(1, 4).map(Number);
  const [salt, expected] = parts.slice(4).map((text) => Buffer.from(text, 'base64'));
  return timingSafeEqual(await run(password, salt, { ln, r, p }, expected.length), expected);
}

/** Takes as long as a real check, so the time to answer does not tell which accounts exist */
export async function verifyNobody(password: string): Promise<void> {
  await run(password, Buffer.alloc(16), COST, 32);
}

/** Easy to read out and to type: no letters or digits that look alike. About 59 bits. */
export function temporaryPassword(): string {
  const characters = 'abcdefghjkmnpqrstuvwxyz23456789';
  const four = () => Array.from({ length: 4 }, () => characters[randomInt(characters.length)]);
  return [four(), four(), four()].map((group) => group.join('')).join('-');
}
