/**
 * AES-256-GCM Secret Vault for API Keys & Storage Credentials.
 * Keys are encrypted at rest in DB (`enc:v1:<iv>:<tag>:<ciphertext>`)
 * and decrypted ONLY in memory at call time. Never logged or exposed to frontend.
 */
import crypto from 'crypto';

const ENC_PREFIX = 'enc:v1:';

function deriveVaultKey(): Buffer {
  const secretSource =
    process.env.EDUBRIDGE_VAULT_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.JWT_SECRET ||
    process.env.DATABASE_URL ||
    process.env.MYSQL_PASSWORD ||
    'edubridge-default-vault-key-change-in-prod';
  return crypto.createHash('sha256').update(String(secretSource)).digest();
}

export function encryptSecret(plaintext: string | null | undefined): string | null {
  const clean = String(plaintext || '').trim();
  if (!clean) return null;
  if (clean.startsWith(ENC_PREFIX)) return clean; // already encrypted
  const key = deriveVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptSecret(stored: string | null | undefined): string {
  const raw = String(stored || '').trim();
  if (!raw) return '';
  if (!raw.startsWith(ENC_PREFIX)) return raw;
  try {
    const parts = raw.slice(ENC_PREFIX.length).split(':');
    if (parts.length !== 3) return '';
    const iv = Buffer.from(parts[0], 'base64');
    const tag = Buffer.from(parts[1], 'base64');
    const ciphertext = Buffer.from(parts[2], 'base64');
    const key = deriveVaultKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function maskSecret(stored: string | null | undefined): string {
  return stored && String(stored).trim().length > 0 ? '••••••••' : '';
}
