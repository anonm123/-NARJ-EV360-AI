import { describe, expect, it } from 'vitest';
import { hashResetToken, isTokenShape, newResetToken, resetMatches, RESET_TTL_MS } from '@/lib/reset-core';

describe('parola sıfırlama belirteci', () => {
  it('rastgele, 43 karakter, yalnızca özeti saklanır', () => {
    const a = newResetToken();
    const b = newResetToken();
    expect(a.token).not.toBe(b.token);
    expect(isTokenShape(a.token)).toBe(true);
    expect(a.hash).toBe(hashResetToken(a.token));
    expect(a.hash).not.toContain(a.token);
  });
  it('doğru belirteç ve süre içinde eşleşir', () => {
    const now = Date.now();
    const r = newResetToken(now);
    expect(resetMatches({ resetHash: r.hash, resetExpiresAt: r.expiresAt }, r.token, now + 1000)).toBe(true);
  });
  it('süresi dolunca, yanlış belirteçte veya alan yoksa reddeder', () => {
    const now = Date.now();
    const r = newResetToken(now);
    const u = { resetHash: r.hash, resetExpiresAt: r.expiresAt };
    expect(resetMatches(u, r.token, now + RESET_TTL_MS + 1)).toBe(false);
    expect(resetMatches(u, newResetToken().token, now)).toBe(false);
    expect(resetMatches({}, r.token, now)).toBe(false);
    expect(resetMatches(u, 'kisa', now)).toBe(false);
    expect(resetMatches(u, `${r.token}x`, now)).toBe(false);
  });
});
