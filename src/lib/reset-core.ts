import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** Parola sıfırlama bağlantısının geçerlilik süresi (2 saat). */
export const RESET_TTL_MS = 2 * 60 * 60_000;
/** Aynı hesap için yeni “şifremi unuttum” talebi en erken 24 saatte bir gelen kutusuna düşer. */
export const RESET_REQUEST_COOLDOWN_MS = 24 * 60 * 60_000;

export const hashResetToken = (t: string) => createHash('sha256').update(t).digest('hex');

export function newResetToken(now = Date.now()) {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashResetToken(token), expiresAt: new Date(now + RESET_TTL_MS).toISOString() };
}

/** Bağlantı biçimi: 43 karakter base64url. */
export const isTokenShape = (t: unknown): t is string => typeof t === 'string' && /^[A-Za-z0-9_-]{43}$/.test(t);

export function resetMatches(u: { resetHash?: string; resetExpiresAt?: string }, token: string, now = Date.now()) {
  if (!u.resetHash || !u.resetExpiresAt || !isTokenShape(token)) return false;
  if (new Date(u.resetExpiresAt).getTime() <= now) return false;
  const a = Buffer.from(hashResetToken(token), 'hex');
  const b = Buffer.from(u.resetHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
