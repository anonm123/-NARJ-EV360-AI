import 'server-only';
import crypto from 'node:crypto';

/**
 * Hassas alanlar için uygulama düzeyinde şifreleme (AES-256-GCM).
 * Anahtar: NARJ_DATA_KEY (en az 32 karakter, yalnızca sunucu ortam değişkeninde; depoya yazılmaz).
 * Anahtar tanımlı değilse değer düz saklanır ve sistem sayfası bunu uyarı olarak gösterir.
 */
const PREFIX = 'enc:v1:';
const keyOf = () => {
  const k = process.env.NARJ_DATA_KEY ?? '';
  return k.length >= 32 ? crypto.createHash('sha256').update(k).digest() : null;
};
export const encryptionConfigured = () => keyOf() !== null;

export function seal(plain: string | undefined): string | undefined {
  if (plain == null || plain === '') return plain;
  const key = keyOf();
  if (!key) return plain;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return PREFIX + Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}

export function open(value: string | undefined): string | undefined {
  if (!value?.startsWith(PREFIX)) return value;
  const key = keyOf();
  if (!key) return '[şifreli — NARJ_DATA_KEY tanımlı değil]';
  try {
    const buf = Buffer.from(value.slice(PREFIX.length), 'base64url');
    const d = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
  } catch {
    return '[şifre çözülemedi]';
  }
}
