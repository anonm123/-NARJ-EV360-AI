import 'server-only';
import { lastDays, summarize, topN, uniqueActive, growthPct } from '@/lib/founder/metrics-core';
import { flushMetrics } from './metrics';
import { read, write, STORAGE_BACKEND, type DB } from './db';
import { getConfig, requireFounder } from './founder';
import { publishDue } from './tickets';

/**
 * Kurucu panelinin okuduğu tüm sayılar GERÇEK kayıtlardan hesaplanır; veri yoksa 0 veya "veri yok" gösterilir.
 * Next.js düzen (layout) ve sayfayı paralel çizebildiği için yetki kontrolü burada da yapılır.
 */
export async function loadDb<T>(fn: (db: DB) => T): Promise<T> {
  await requireFounder();
  await flushMetrics().catch(() => {});
  const now = Date.now();
  const due = await read((db) => db.announcements.some((a) => a.status === 'zamanlandi' && a.scheduledAt && new Date(a.scheduledAt).getTime() <= now));
  if (due) await write((db) => void publishDue(db)); // zamanı gelen duyurular kalıcı olarak yayınlanır
  return read(fn);
}

export function dashboard(db: DB, now = new Date()) {
  const t = now.getTime();
  const day = 864e5;
  const users = db.users;
  const created = (n: number, from = 0) => users.filter((u) => { const a = t - new Date(u.createdAt).getTime(); return a >= from * day && a < n * day; }).length;
  const d1 = lastDays(1, now), d7 = lastDays(7, now), d30 = lastDays(30, now), prev30 = lastDays(60, now).slice(0, 30);
  const activeNow = new Set(db.sessions.filter((s) => s.kind !== 'mfa-pending' && s.lastSeenAt && t - new Date(s.lastSeenAt).getTime() < 5 * 60_000).map((s) => s.userId)).size;
  const s7 = summarize(db.metrics, d7);
  const s30 = summarize(db.metrics, d30);
  const s1 = summarize(db.metrics, d1);
  // Ortalama oturum etkinlik süresi: oturum açılışından son etkinliğe (5 dk çözünürlük). Kullanım süresinin alt sınır tahminidir.
  const spans = db.sessions.filter((s) => s.lastSeenAt && s.kind !== 'mfa-pending').map((s) => (new Date(s.lastSeenAt!).getTime() - new Date(s.createdAt).getTime()) / 60_000).filter((m) => m >= 0 && m < 7 * 24 * 60);
  const avgSpanMin = spans.length ? Math.round(spans.reduce((a, b) => a + b, 0) / spans.length) : null;
  const openTickets = db.tickets.filter((x) => x.status !== 'cozuldu');
  const providers24 = Object.entries(s1.providers).map(([k, v]) => ({ key: k, ...v }));
  return {
    users: { total: users.length, active: users.filter((u) => !u.disabledAt).length, suspended: users.filter((u) => u.disabledAt).length, new1: created(1), new7: created(7), new30: created(30), prev30: created(60, 30), growth30: growthPct(created(30), created(60, 30)) },
    active: { now: activeNow, dau: uniqueActive(db.metrics, d1), wau: uniqueActive(db.metrics, d7), mau: uniqueActive(db.metrics, d30), mauPrev: uniqueActive(db.metrics, prev30) },
    avgSpanMin,
    s1, s7, s30,
    features: topN({ ...s30.events, ...Object.fromEntries(Object.entries(s30.api).map(([k, v]) => [`API · ${k}`, v.ok + v.err])) }, 8),
    stations: topN(s30.stations, 8),
    cities: topN(s30.cities, 8),
    operators: topN(s30.operators, 8),
    ops: { ok: s7.requests - s7.errors, err: s7.errors },
    tickets: { open: openTickets.length, unread: db.tickets.filter((x) => !x.readAt).length, critical: openTickets.filter((x) => x.priority === 'kritik').length },
    leads: db.leads.length,
    errors24: db.errors.filter((e) => t - new Date(e.lastAt).getTime() < day).reduce((a, e) => a + e.count, 0),
    alertsUnread: db.alerts.filter((a) => !a.readAt).length,
    providers24,
    storage: STORAGE_BACKEND,
    config: getConfig(db),
    regSeries: lastDays(30, now).map((d) => ({ day: d, kayit: users.filter((u) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(u.createdAt)) === d).length, aktif: db.metrics[d]?.active.length ?? 0, istek: s30.series.find((x) => x.day === d)?.requests ?? 0 })),
  };
}
