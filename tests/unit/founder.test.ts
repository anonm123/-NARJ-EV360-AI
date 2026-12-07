import { describe, expect, it } from 'vitest';
import { apply, cleanKey, emptyDay, growthPct, lastDays, prune, summarize, topN, trDay, uniqueActive } from '@/lib/founder/metrics-core';
import { cleanText, filterTickets, isCategory, priorityFor, sortInbox } from '@/lib/founder/tickets-core';
import { compareVersions, defaultConfig, diffConfig, normalizeConfig, publicConfig } from '@/lib/founder/config-core';
import { ledgerTotals, REVENUE_STREAMS } from '@/lib/founder/finance';
import { analyze, clusterSimilar, topTerms } from '@/lib/founder/insights';
import type { DayMetrics, Ticket } from '@/lib/server/db';

const T = (o: Partial<Ticket>): Ticket => ({ id: 'tkt_' + Math.random(), no: 1, userId: 'u1', category: 'destek', subject: 's', priority: 'normal', status: 'acik', messages: [{ id: 'm', from: 'user', body: 'gövde', at: '2026-12-01T10:00:00Z' }], source: 'web', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', ...o });

describe('metrics-core: anonim sayaçlar', () => {
  it('kişisel veri benzeri anahtarları atar', () => {
    expect(cleanKey('ali@ornek.com')).toBeNull();
    expect(cleanKey('05321234567')).toBeNull();
    expect(cleanKey('34 ABC 123')).toBeNull();
    expect(cleanKey('  Ankara   DC  ')).toBe('ankara dc');
    expect(cleanKey('<script>')).toBe('script');
  });
  it('istek, aktif kullanıcı ve sayaçları günlere işler', () => {
    const m: Record<string, DayMetrics> = {};
    const at = new Date('2026-12-07T09:00:00Z');
    apply(m, { kind: 'api', key: 'stations', ok: true, ms: 120, at });
    apply(m, { kind: 'api', key: 'stations', ok: false, ms: 80, at });
    apply(m, { kind: 'count', map: 'searches', key: 'Harita', at });
    apply(m, { kind: 'count', map: 'searches', key: 'a@b.co', at });
    apply(m, { kind: 'active', userId: 'u1', at });
    apply(m, { kind: 'active', userId: 'u1', at });
    const day = trDay(at);
    const s = summarize(m, [day]);
    expect(s.requests).toBe(2);
    expect(s.errors).toBe(1);
    expect(s.searches).toEqual({ harita: 1 });
    expect(uniqueActive(m, [day])).toBe(1);
    expect(m[day].hours[12]).toBe(1 * 2); // 09:00 UTC = 12:00 TR
  });
  it('eski günleri siler, büyüme oranında sıfıra bölmez', () => {
    const m: Record<string, DayMetrics> = { '2020-01-01': emptyDay() };
    prune(m, new Date('2026-12-07T00:00:00Z'));
    expect(m['2020-01-01']).toBeUndefined();
    expect(growthPct(5, 0)).toBeNull();
    expect(growthPct(15, 10)).toBe(50);
    expect(lastDays(7, new Date('2026-12-07T12:00:00Z'))).toHaveLength(7);
    expect(topN({ a: 1, b: 3 }, 1)).toEqual([{ key: 'b', count: 3 }]);
  });
});

describe('tickets-core', () => {
  it('kategori doğrulama ve otomatik öncelik', () => {
    expect(isCategory('yatirimci')).toBe(true);
    expect(isCategory('admin')).toBe(false);
    expect(priorityFor('hata', 'Uygulama çöktü')).toBe('kritik');
    expect(priorityFor('oneri', 'çok güzel olur')).toBe('dusuk');
    expect(priorityFor('sikayet', 'harita çalışmıyor')).toBe('yuksek');
    expect(priorityFor('yatirimci', 'görüşme talebi')).toBe('yuksek');
  });
  it('metni temizler ve sınırlar', () => {
    expect(cleanText('a\u0000b\r\nc', 10)).toBe('ab\nc');
    expect(cleanText(42, 10)).toBe('');
    expect(cleanText('x'.repeat(50), 5)).toBe('xxxxx');
  });
  it('gelen kutusu: okunmamış ve kritik önce, çözülenler sonda', () => {
    const list = [T({ id: 'a', readAt: 'x', priority: 'kritik' }), T({ id: 'b', priority: 'dusuk' }), T({ id: 'c', status: 'cozuldu', priority: 'kritik' }), T({ id: 'd', priority: 'kritik' })];
    expect(sortInbox(list).map((t) => t.id)).toEqual(['d', 'b', 'a', 'c']);
    expect(filterTickets(list, { unread: '1' }).map((t) => t.id)).toEqual(['b', 'c', 'd']);
    expect(filterTickets([T({ no: 42 })], { q: '#42' })).toHaveLength(1);
  });
});

describe('config-core', () => {
  it('eksik alanları tamamlar, farkları listeler, iç bilgiyi dışarı vermez', () => {
    const d = defaultConfig();
    const n = normalizeConfig({ ...d, flags: { registration: false } } as never);
    expect(n.flags.registration).toBe(false);
    expect(n.flags.tickets).toBe(true);
    expect(diffConfig(d, { ...d, maintenance: { on: true, message: d.maintenance.message } })).toEqual(['Bakım modu: kapalı → açık']);
    const pub = publicConfig(d) as Record<string, unknown>;
    expect(pub.alertPrefs).toBeUndefined();
    expect(pub.updatedBy).toBeUndefined();
    expect(compareVersions('0.10.0', '0.9.9')).toBeGreaterThan(0);
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
  });
});

describe('finans', () => {
  it('hiçbir gelir modeli aktif gösterilmez; toplamlar yalnızca girilen kayıtlardan', () => {
    expect(REVENUE_STREAMS.every((s) => s.status !== ('aktif' as string))).toBe(true);
    const t = ledgerTotals([
      { id: '1', type: 'gider', category: 'Alan adı', amountTry: 100.5, date: '2026-12-01', createdAt: '' },
      { id: '2', type: 'gelir', category: 'Diğer', amountTry: 50, date: '2026-12-02', createdAt: '' },
      { id: '3', type: 'gelir', category: 'Diğer', amountTry: 999, date: '2025-01-01', createdAt: '' },
    ], '2026-12-01', '2026-12-31');
    expect(t).toMatchObject({ income: 50, expense: 100.5, net: -50.5, count: 2 });
  });
});

describe('Founder AI (kural tabanlı)', () => {
  it('kelime ve benzer şikâyet kümeleri', () => {
    expect(topTerms(['şarj istasyonu bulunamadı', 'istasyonu haritada yok'], 1)[0].term).toBe('istasyonu');
    const c = clusterSimilar([{ id: '1', text: 'harita yüklenmiyor ankara' }, { id: '2', text: 'harita yüklenmiyor izmir' }, { id: '3', text: 'ödeme sorusu' }]);
    expect(c[0].count).toBe(2);
  });
  it('kalıcı depo yoksa kritik öneri; her önerinin dayanağı var', () => {
    const out = analyze({ now: new Date(), tickets: [], users: [], errors: [], crm: [], zeroSearches: [], providerErrors: [], ledgerCount: 0, storagePersistent: false, analyticsEvents: 0 });
    expect(out[0]).toMatchObject({ id: 'storage', severity: 'kritik' });
    expect(out.every((i) => i.evidence.length > 0 && i.suggestion.length > 0)).toBe(true);
  });
});
