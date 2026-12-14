import { describe, expect, it } from 'vitest';
import { safeNextPath } from '@/lib/safe-next';

describe('safeNextPath (giriş sonrası yönlendirme)', () => {
  it('panel ve kurucu adreslerine izin verir', () => {
    expect(safeNextPath('/panel')).toBe('/panel');
    expect(safeNextPath('/panel/mesajlar')).toBe('/panel/mesajlar');
    expect(safeNextPath('/kurucu')).toBe('/kurucu');
    expect(safeNextPath('/kurucu/gelen-kutusu?durum=acik')).toBe('/kurucu/gelen-kutusu?durum=acik');
  });
  it('dış adreslere ve benzer adlara izin vermez', () => {
    for (const bad of ['//evil.com', 'https://evil.com/kurucu', '/kurucux', '/panelx', '/\\evil.com', '/kurucu\\..', '', null, undefined, 42]) {
      expect(safeNextPath(bad)).toBe('/panel');
    }
  });
});
