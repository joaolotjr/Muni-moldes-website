import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from 'crypto';

/**
 * Cifra o segredo do 2FA antes de gravar no banco (AES-256-GCM). A chave vem
 * de TOTP_ENCRYPTION_KEY: 32 bytes em base64 (gerar com `openssl rand -base64 32`).
 * Um vazamento só do banco não permite gerar códigos.
 */
const VERSION = 'v1';

export function parseKey(raw: string | undefined): Buffer | null {
  if (!raw?.trim()) return null;
  const key = Buffer.from(raw.trim(), 'base64');
  if (key.length !== 32) {
    throw new Error(
      'TOTP_ENCRYPTION_KEY deve ter 32 bytes em base64. Gere com: openssl rand -base64 32',
    );
  }
  return key;
}

export function encryptSecret(plain: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString('base64'),
    tag.toString('base64'),
    data.toString('base64'),
  ].join(':');
}

export function decryptSecret(stored: string, key: Buffer): string {
  const [version, iv, tag, data] = stored.split(':');
  if (version !== VERSION || !iv || !tag || !data) {
    throw new Error('Segredo do 2FA em formato desconhecido.');
  }
  const decipher = createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(data, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

/**
 * Resumo de um código de recuperação. HMAC com a mesma chave: rápido de
 * conferir, mas sem a chave não dá para testar códigos contra o banco.
 */
export function hashRecoveryCode(code: string, key: Buffer): string {
  return createHmac('sha256', key)
    .update(normalizeRecoveryCode(code))
    .digest('hex');
}

/** Ignora espaços, hífens e maiúsculas/minúsculas ao digitar. */
export function normalizeRecoveryCode(code: string): string {
  return code.replace(/[\s-]/g, '').toUpperCase();
}
