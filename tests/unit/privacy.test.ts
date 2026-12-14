import { describe, expect, it } from 'vitest';
import { PRIVACY, controllerInfo } from '@/lib/legal/privacy';
import { applyRetention, LEAD_RETENTION_DAYS } from '@/lib/retention';

describe('gizlilik politikası içeriği', () => {
  it('Türkçe ve İngilizce sürümler aynı bölüm yapısına sahip', () => {
    expect(PRIVACY.tr.length).toBe(PRIVACY.en.length);
    PRIVACY.tr.forEach((s, i) => {
      expect(s.blocks.length).toBe(PRIVACY.en[i].blocks.length);
      expect(s.title.split('.')[0]).toBe(PRIVACY.en[i].title.split('.')[0]); // bölüm numaraları eşleşir
    });
    for (const lang of ['tr', 'en'] as const) expect(new Set(PRIVACY[lang].map((s) => s.id)).size).toBe(PRIVACY[lang].length);
  });
  it('Google Play için zorunlu konular her iki dilde de var', () => {
    const tr = JSON.stringify(PRIVACY.tr).toLocaleLowerCase('tr');
    const en = JSON.stringify(PRIVACY.en).toLowerCase();
    for (const k of ['konum', 'cihaz', 'ödeme', 'saklama', 'silme', 'güvenlik', 'üçüncü taraf', 'çocuk']) expect(tr).toContain(k);
    for (const k of ['location', 'device', 'payment', 'retention', 'delet', 'security', 'third-party', 'children']) expect(en).toContain(k);
  });
  it('veri sorumlusu bilgileri ortam değişkenlerinden okunur, yoksa güvenli varsayılan', () => {
    expect(controllerInfo({}).email).toBeNull();
    expect(controllerInfo({}).name).toMatch(/NARJ/);
    const c = controllerInfo({ NARJ_CONTROLLER_NAME: ' Örnek Unvan ', NARJ_CONTACT_EMAIL: 'iletisim@example.com', NARJ_CONTROLLER_ADDRESS: '' });
    expect(c).toEqual({ name: 'Örnek Unvan', address: null, email: 'iletisim@example.com' });
  });
});

describe('saklama süreleri', () => {
  it('24 aydan eski erken erişim kayıtları ve süresi dolan oturumlar silinir', () => {
    const now = Date.parse('2026-12-14T00:00:00Z');
    const day = 864e5;
    const db = {
      leads: [{ createdAt: new Date(now - (LEAD_RETENTION_DAYS + 1) * day).toISOString() }, { createdAt: new Date(now - 10 * day).toISOString() }],
      sessions: [{ expiresAt: new Date(now - 1000).toISOString() }, { expiresAt: new Date(now + day).toISOString() }],
    };
    applyRetention(db, now);
    expect(db.leads).toHaveLength(1);
    expect(db.sessions).toHaveLength(1);
  });
});
