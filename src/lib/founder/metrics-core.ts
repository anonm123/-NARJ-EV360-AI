/**
 * Anonim, toplulaştırılmış kullanım sayaçları (saf işlevler — birim testleri bunları kullanır).
 * Kişi bazlı hareket geçmişi tutulmaz; yalnızca gün bazında sayılar. `active` alanı yalnızca
 * günlük/haftalık/aylık tekil kullanıcı sayısı için iç kullanıcı kimliklerini 35 gün tutar.
 */
import type { DayMetrics } from '@/lib/server/db';

export const METRIC_RETENTION_DAYS = 90;
export const ACTIVE_RETENTION_DAYS = 35;
export const MAP_CAP = 300;

export const emptyDay = (): DayMetrics => ({ api: {}, hours: Array(24).fill(0), events: {}, searches: {}, zero: {}, stations: {}, cities: {}, operators: {}, filters: {}, screens: {}, versions: {}, providers: {}, active: [] });

/** Türkiye saatiyle gün anahtarı (YYYY-MM-DD) ve saat (0–23). */
export function trDay(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
export function trHour(d = new Date()) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hour12: false }).format(d)) % 24;
}

export type CountMap = 'events' | 'searches' | 'zero' | 'stations' | 'cities' | 'operators' | 'filters' | 'screens' | 'versions';
export type Increment =
  | { kind: 'api'; key: string; ok: boolean; ms: number; at: Date }
  | { kind: 'count'; map: CountMap; key: string; n?: number; at: Date }
  | { kind: 'provider'; key: string; ok: boolean; at: Date }
  | { kind: 'active'; userId: string; at: Date };

/** Etiketleri güvenli tutar: kısa, tek satır, kontrol karakteri ve e-posta/telefon benzeri içerik yok. */
export function cleanKey(s: string, max = 40): string | null {
  const t = s.normalize('NFKC').replace(/[\u0000-\u001f<>"'`]/g, '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr').slice(0, max);
  if (!t) return null;
  if (/@|\d{7,}|\b\d{2}\s?[a-zçğıöşü]{1,3}\s?\d{2,4}\b/i.test(t)) return null; // e-posta, telefon/TCKN, plaka → saklanmaz
  return t;
}

function bump(map: Record<string, number>, key: string, n = 1) {
  map[key] = (map[key] ?? 0) + n;
  const keys = Object.keys(map);
  if (keys.length > MAP_CAP) {
    // en az kullanılan anahtarları at
    keys.sort((a, b) => map[a] - map[b]).slice(0, keys.length - MAP_CAP).forEach((k) => delete map[k]);
  }
}

export function apply(metrics: Record<string, DayMetrics>, inc: Increment) {
  const day = trDay(inc.at);
  const m = (metrics[day] ??= emptyDay());
  switch (inc.kind) {
    case 'api': {
      const a = (m.api[inc.key] ??= { ok: 0, err: 0, ms: 0 });
      if (inc.ok) a.ok++;
      else a.err++;
      a.ms += Math.max(0, Math.round(inc.ms));
      m.hours[trHour(inc.at)]++;
      break;
    }
    case 'count': {
      const k = cleanKey(inc.key);
      if (k) bump((m[inc.map] ??= {}), k, inc.n ?? 1);
      break;
    }
    case 'provider': {
      const p = (m.providers[inc.key] ??= { ok: 0, err: 0 });
      if (inc.ok) p.ok++;
      else p.err++;
      break;
    }
    case 'active':
      if (!m.active.includes(inc.userId)) m.active.push(inc.userId);
      break;
  }
}

/** Saklama süresi dolan günleri siler; 35 günden eski günlerin tekil kullanıcı listelerini boşaltır. */
export function prune(metrics: Record<string, DayMetrics>, now = new Date()) {
  const cutoff = trDay(new Date(now.getTime() - METRIC_RETENTION_DAYS * 864e5));
  const activeCut = trDay(new Date(now.getTime() - ACTIVE_RETENTION_DAYS * 864e5));
  for (const d of Object.keys(metrics)) {
    if (d < cutoff) delete metrics[d];
    else if (d < activeCut && metrics[d].active.length) metrics[d].active = [];
  }
}

export const lastDays = (n: number, now = new Date()) => Array.from({ length: n }, (_, i) => trDay(new Date(now.getTime() - (n - 1 - i) * 864e5)));

export function sumMaps(maps: Record<string, number>[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of maps) for (const [k, v] of Object.entries(m ?? {})) out[k] = (out[k] ?? 0) + v;
  return out;
}
export const topN = (m: Record<string, number>, n = 10) => Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr')).slice(0, n).map(([key, count]) => ({ key, count }));

export function uniqueActive(metrics: Record<string, DayMetrics>, days: string[]) {
  const s = new Set<string>();
  for (const d of days) for (const u of metrics[d]?.active ?? []) s.add(u);
  return s.size;
}

/** Bir dönem için toplu özet. */
export function summarize(metrics: Record<string, DayMetrics>, days: string[]) {
  const ms = days.map((d) => metrics[d]).filter(Boolean) as DayMetrics[];
  const api: Record<string, { ok: number; err: number; ms: number }> = {};
  const providers: Record<string, { ok: number; err: number }> = {};
  const hours = Array(24).fill(0) as number[];
  for (const m of ms) {
    for (const [k, v] of Object.entries(m.api)) {
      const a = (api[k] ??= { ok: 0, err: 0, ms: 0 });
      a.ok += v.ok;
      a.err += v.err;
      a.ms += v.ms;
    }
    for (const [k, v] of Object.entries(m.providers)) {
      const p = (providers[k] ??= { ok: 0, err: 0 });
      p.ok += v.ok;
      p.err += v.err;
    }
    m.hours.forEach((h, i) => (hours[i] += h));
  }
  const pick = (k: CountMap) => sumMaps(ms.map((m) => m[k] ?? {}));
  const requests = Object.values(api).reduce((a, v) => a + v.ok + v.err, 0);
  const errors = Object.values(api).reduce((a, v) => a + v.err, 0);
  return {
    api, providers, hours, requests, errors,
    events: pick('events'), searches: pick('searches'), zero: pick('zero'), stations: pick('stations'), cities: pick('cities'), operators: pick('operators'), filters: pick('filters'), screens: pick('screens'), versions: pick('versions'),
    series: days.map((d) => ({ day: d, requests: Object.values(metrics[d]?.api ?? {}).reduce((a, v) => a + v.ok + v.err, 0), active: metrics[d]?.active.length ?? 0 })),
  };
}

/** Büyüme oranı (%): önceki döneme göre; önceki dönem 0 ise null (sonsuz büyüme gösterilmez). */
export const growthPct = (current: number, previous: number) => (previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null);
