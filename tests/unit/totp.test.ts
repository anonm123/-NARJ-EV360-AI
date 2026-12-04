import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const { base32Decode, base32Encode, totpAt, verifyTotp, otpauthUri } = await import('@/lib/server/totp');

// RFC 6238 Ek B test vektörleri (SHA-1, anahtar "12345678901234567890"); 8 hanenin son 6 hanesi.
const SECRET = base32Encode(Buffer.from('12345678901234567890'));
describe('TOTP (RFC 6238)', () => {
  it('base32 gidiş-dönüş', () => expect(base32Decode(SECRET).toString()).toBe('12345678901234567890'));
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1111111111, '050471'],
    [1234567890, '005924'],
    [2000000000, '279037'],
  ])('t=%i → %s', (t, code) => expect(totpAt(SECRET, Math.floor(t / 30))).toBe(code));
  it('±1 adım kabul, daha uzağı ret', () => {
    const now = 1234567890_000;
    const step = Math.floor(now / 30000);
    expect(verifyTotp(SECRET, totpAt(SECRET, step - 1), -1, now)).toBe(step - 1);
    expect(verifyTotp(SECRET, totpAt(SECRET, step + 1), -1, now)).toBe(step + 1);
    expect(verifyTotp(SECRET, totpAt(SECRET, step + 2), -1, now)).toBeNull();
  });
  it('kullanılmış adım tekrar kabul edilmez', () => {
    const now = 1234567890_000;
    const step = Math.floor(now / 30000);
    expect(verifyTotp(SECRET, totpAt(SECRET, step), step, now)).toBeNull();
  });
  it('biçimsiz kod reddedilir', () => {
    expect(verifyTotp(SECRET, '12345')).toBeNull();
    expect(verifyTotp(SECRET, 'abcdef')).toBeNull();
  });
  it('otpauth URI', () => expect(otpauthUri('ABC', 'a@b.co')).toBe('otpauth://totp/NARJ%3Aa%40b.co?secret=ABC&issuer=NARJ&algorithm=SHA1&digits=6&period=30'));
});
