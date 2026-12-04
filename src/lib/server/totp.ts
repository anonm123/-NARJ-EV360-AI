import 'server-only';
import crypto from 'node:crypto';

/**
 * TOTP (RFC 6238) — Google Authenticator, Microsoft Authenticator, Aegis vb. ile uyumlu.
 * SHA-1, 6 hane, 30 sn. Saat kayması için ±1 adım kabul edilir; aynı adım tekrar kullanılamaz (replay).
 */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP = 30;

export function base32Encode(buf: Buffer) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const b of buf) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string) {
  const clean = s.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const c of clean) {
    value = (value << 5) | ALPHABET.indexOf(c);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export const newTotpSecret = () => base32Encode(crypto.randomBytes(20));

export function totpAt(secret: string, step: number) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', base32Decode(secret)).update(msg).digest();
  const off = h[h.length - 1] & 15;
  const n = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(n % 1_000_000).padStart(6, '0');
}

/** Doğruysa kullanılan zaman adımını döndürür (replay koruması için saklanır); değilse null. */
export function verifyTotp(secret: string, code: string, lastStep = -1, now = Date.now()): number | null {
  const c = code.replace(/\s/g, '');
  if (!/^\d{6}$/.test(c)) return null;
  const cur = Math.floor(now / 1000 / STEP);
  for (const step of [cur - 1, cur, cur + 1]) {
    if (step <= lastStep) continue;
    const exp = totpAt(secret, step);
    if (crypto.timingSafeEqual(Buffer.from(exp), Buffer.from(c))) return step;
  }
  return null;
}

export function otpauthUri(secret: string, email: string) {
  const label = encodeURIComponent(`NARJ:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=NARJ&algorithm=SHA1&digits=6&period=${STEP}`;
}
