import 'server-only';
import { apply, prune, type CountMap, type Increment } from '@/lib/founder/metrics-core';
import { newId, write, type DB, type ErrorLog } from './db';

/**
 * Sayaçlar bellekte biriktirilir ve en geç 20 saniyede bir tek yazmayla kaydedilir
 * (her istekte tüm veri deposunu yazmamak için). Süreç çökerse son birkaç saniyelik sayaç kaybolabilir.
 */
type Buf = { items: Increment[]; timer: ReturnType<typeof setTimeout> | null; errors: { where: string; message: string; level: ErrorLog['level']; at: string }[] };
const g = globalThis as unknown as { __narjMetrics?: Buf };
const buf: Buf = (g.__narjMetrics ??= { items: [], timer: null, errors: [] });
const FLUSH_MS = 20_000;
const MAX_BUFFER = 5000;

function schedule() {
  if (buf.timer || process.env.NARJ_METRICS_DISABLED === '1') return;
  buf.timer = setTimeout(() => void flushMetrics().catch(() => {}), FLUSH_MS);
  (buf.timer as { unref?: () => void }).unref?.();
}

function push(i: Increment) {
  if (buf.items.length >= MAX_BUFFER) return; // aşırı yük: sayaç düşürülür, uygulama yavaşlatılmaz
  buf.items.push(i);
  schedule();
}

export const trackApi = (key: string, ok: boolean, ms: number) => push({ kind: 'api', key, ok, ms, at: new Date() });
export const trackCount = (map: CountMap, key: string, n = 1) => push({ kind: 'count', map, key, n, at: new Date() });
export const trackProvider = (key: string, ok: boolean) => push({ kind: 'provider', key, ok, at: new Date() });
export const trackActive = (userId: string) => push({ kind: 'active', userId, at: new Date() });

/** Hata kaydı: mesajdaki e-posta, belirteç ve uzun sayılar maskelenir; aynı hata birleştirilir. */
export function logError(where: string, err: unknown, level: ErrorLog['level'] = 'hata') {
  const raw = err instanceof Error ? err.message : String(err);
  const message = raw.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[e-posta]').replace(/(nm_|Bearer\s+)[\w-]+/g, '$1[gizli]').replace(/\d{6,}/g, '[sayı]').slice(0, 300);
  if (buf.errors.length < 200) buf.errors.push({ where: where.slice(0, 80), message, level, at: new Date().toISOString() });
  schedule();
}

export function applyBuffered(db: DB, items: Increment[], errors: Buf['errors']) {
  for (const i of items) apply(db.metrics, i);
  prune(db.metrics);
  for (const e of errors) {
    const ex = db.errors.find((x) => x.where === e.where && x.message === e.message);
    if (ex) {
      ex.count++;
      ex.lastAt = e.at;
      if (e.level === 'kritik') ex.level = 'kritik';
    } else db.errors.push({ id: newId('err'), at: e.at, lastAt: e.at, where: e.where, message: e.message, count: 1, level: e.level });
  }
  const cut = Date.now() - 30 * 864e5;
  db.errors = db.errors.filter((x) => new Date(x.lastAt).getTime() > cut).slice(-500);
}

export async function flushMetrics() {
  if (buf.timer) clearTimeout(buf.timer);
  buf.timer = null;
  if (!buf.items.length && !buf.errors.length) return;
  const items = buf.items.splice(0);
  const errors = buf.errors.splice(0);
  const critical = errors.filter((e) => e.level === 'kritik');
  await write(async (db) => {
    applyBuffered(db, items, errors);
    if (critical.length) {
      const { pushAlert } = await import('./founder');
      pushAlert(db, 'kritik_hata', `Kritik hata: ${critical[0].where}`, critical[0].message, '/kurucu/sistem', 'kritik');
    }
  });
}

/** Route handler sarmalayıcı: süre ve sonuç (2xx/3xx = başarılı) sayılır; beklenmeyen hata kaydedilir. */
export async function measured(key: string, fn: () => Promise<Response>): Promise<Response> {
  const t = performance.now();
  try {
    const res = await fn();
    trackApi(key, res.status < 500, performance.now() - t); // 4xx kullanıcı girdisi; sunucu hatası sayılmaz
    return res;
  } catch (e) {
    trackApi(key, false, performance.now() - t);
    logError(key, e, 'hata');
    throw e;
  }
}
