/**
 * Encrypts what EABYM has to be able to read back, such as the private half of a broker's API key.
 * The key is in Vercel only (BROKER_SECRETS_KEY), a different one for Production and for Preview.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { brokerConnections } from '../db/schema.js';
import { Refusal } from './http.js';

/** Goes up when the key is replaced, so that old rows can be told apart */
const KEY_VERSION = 1;

type Row = typeof brokerConnections.$inferSelect;
export type Sealed = Pick<
  Row,
  'passwordCiphertext' | 'passwordIv' | 'passwordTag' | 'passwordKeyVersion'
>;

function secretsKey(): Buffer {
  const key = Buffer.from(process.env.BROKER_SECRETS_KEY ?? '', 'base64');
  if (key.length !== 32) {
    console.error('BROKER_SECRETS_KEY is missing or is not 32 bytes: see docs/database.md');
    throw new Refusal(503, 'ระบบยังไม่ได้ตั้งกุญแจเข้ารหัส จึงยังเก็บ API Key ไม่ได้ กรุณาแจ้งผู้ดูแลระบบ');
  }
  return key;
}

/** Stops here if the key is missing, before anything is asked of the broker */
export function checkSecretsKey(): void {
  secretsKey();
}

/** Only opens again for the same account, so a copy in another account's row is of no use */
export function seal(secret: string, accountId: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secretsKey(), iv).setAAD(Buffer.from(accountId));
  return {
    passwordCiphertext: Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]),
    passwordIv: iv,
    passwordTag: cipher.getAuthTag(),
    passwordKeyVersion: KEY_VERSION,
  } satisfies Sealed;
}

/** Nothing if it was sealed with another key: then the person has to enter it again */
export function unseal(sealed: Sealed, accountId: string): string | null {
  const { passwordCiphertext, passwordIv, passwordTag, passwordKeyVersion } = sealed;
  if (!passwordCiphertext || !passwordIv || !passwordTag) return null;
  if (passwordKeyVersion !== KEY_VERSION) return null;
  const decipher = createDecipheriv('aes-256-gcm', secretsKey(), passwordIv)
    .setAAD(Buffer.from(accountId))
    .setAuthTag(passwordTag);
  try {
    return Buffer.concat([decipher.update(passwordCiphertext), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
