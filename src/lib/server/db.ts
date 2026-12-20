import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { applyRetention } from '../retention';

/**
 * Basit veri deposu (geliştirme / demo ortamı için), iki arka uçla:
 *  - Dosya (varsayılan): `.data/narj-db.json`; Vercel'de proje klasörü salt okunur olduğundan `/tmp`.
 *    Vercel'de /tmp kalıcı değildir — kayıtlar sunucu örneği yenilenince silinebilir.
 *  - Upstash Redis (isteğe bağlı, kalıcı): `KV_REST_API_URL` + `KV_REST_API_TOKEN`
 *    (Vercel Storage entegrasyonunun adları) veya `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` tanımlıysa.
 * Üretimde aynı arayüzle PostgreSQL adaptörüne geçilmesi önerilir — bkz. docs/SECURITY.md.
 * Yazmalar süreç içi bir kuyrukla sıralanır; dosya yazımı atomiktir (tmp + rename).
 */

export type Role = 'driver' | 'fleet' | 'operator' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  company?: string;
  role: Role;
  passwordHash: string;
  createdAt: string;
  lastLoginAt?: string;
  disabledAt?: string; // yönetici tarafından askıya alındıysa
  /** İki adımlı doğrulama (TOTP). Gizli anahtar istemciye hiçbir zaman gönderilmez. */
  mfaSecret?: string;
  mfaEnabledAt?: string;
  mfaPendingSecret?: string; // kurulum sırasında, doğrulanana kadar
  mfaLastStep?: number; // aynı kodun tekrar kullanılmasını engeller
  /** Kurucu (Founder / Super Admin). Yalnızca kurulum mekanizmasıyla atanır; hiçbir ekrandan verilemez. */
  founderAt?: string;
  /** Sıra numarası (kullanıcı no). */
  seq?: number;
  /** Ticari ileti (kampanya duyurusu) izni — 6563 sayılı Kanun / İYS. Varsayılan: yok. */
  marketingConsentAt?: string;
  lastSeenAt?: string;
  /** Parola sıfırlama: kurucunun oluşturduğu tek kullanımlık bağlantının SHA-256 özeti ve bitiş zamanı. */
  resetHash?: string;
  resetExpiresAt?: string;
}

export interface Session {
  id: string; // sha256(token)
  userId: string;
  expiresAt: string;
  createdAt: string;
  /** 'mobile': uygulamanın Bearer belirteci (çerez olarak kabul edilmez). Yoksa web oturumu. */
  kind?: 'web' | 'mobile' | 'mfa-pending';
  /** Oturum meta verisi (en az veri): takma adlı IP özeti ve tarayıcı/uygulama ailesi. */
  ipHash?: string;
  agent?: string;
  lastSeenAt?: string;
  /** Kritik işlemler için yeniden doğrulama (TOTP) geçerlilik sonu. */
  elevatedUntil?: string;
}

export interface UserVehicle {
  id: string;
  userId: string;
  nickname: string;
  profileId: string;
  batteryKwh: number;
  consumptionKwhPer100: number;
  maxDcKw: number;
  plate?: string;
  createdAt: string;
}

export interface Reservation {
  id: string;
  userId: string | null;
  stationId: string;
  stationName: string;
  date: string;
  slot: string;
  durationMin: number;
  estimatedCost: number;
  status: 'confirmed' | 'cancelled';
  paymentRef: string; // demo referansı — gerçek ödeme yok
  createdAt: string;
}

export interface SavedRoute {
  id: string;
  userId: string;
  fromId: string;
  toId: string;
  label: string;
  distanceKm: number;
  totalMinutes: number;
  totalCost: number;
  stops: number;
  createdAt: string;
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  company?: string;
  interest: string;
  message?: string;
  consent: boolean;
  createdAt: string;
}

export interface FleetVehicle {
  id: string;
  userId: string;
  plate: string;
  driver: string;
  profileId: string;
  soc: number;
  status: 'yolda' | 'şarjda' | 'depoda';
  kmToday: number;
}

/** Yönetici işlemleri kaydı (kim, ne zaman, neyi değiştirdi). Parola/oturum gibi gizli değer içermez. */
export interface AuditEntry {
  id: string;
  at: string;
  actorId: string;
  actorEmail: string;
  action: 'role' | 'suspend' | 'activate' | 'sessions_revoked' | 'user_deleted' | 'lead_deleted' | 'export' | 'admin_setup' | 'self_deleted' | 'mfa_enabled' | 'mfa_disabled' | 'mfa_reset' | (string & {});
  target: string; // e-posta veya kayıt açıklaması
  detail?: string;
}

/* ───────────── Kurucu merkezi (Founder Control Center) koleksiyonları ───────────── */

export type TicketCategory = 'kurucu' | 'oneri' | 'hata' | 'sikayet' | 'bilgi' | 'destek' | 'ozellik' | 'isbirligi' | 'yatirimci' | 'operator';
export interface TicketMessage { id: string; from: 'user' | 'founder'; body: string; at: string }
export interface Ticket {
  id: string;
  no: number;
  userId: string | null;
  /** Giriş yapmadan gönderilen taleplerde iletişim bilgisi (yanıt e-postayla verilir). */
  name?: string;
  email?: string;
  company?: string;
  category: TicketCategory;
  subject: string;
  priority: 'dusuk' | 'normal' | 'yuksek' | 'kritik';
  status: 'acik' | 'beklemede' | 'cozuldu';
  messages: TicketMessage[];
  readAt?: string; // kurucu okudu
  repliedAt?: string;
  userUnread?: boolean; // kullanıcının okumadığı kurucu yanıtı var
  source: 'web' | 'mobil';
  crmId?: string;
  /** “Şifremi unuttum” talebi: parolası sıfırlanacak hesabın kimliği (yalnızca kurucu görür). */
  resetFor?: string;
  createdAt: string;
  updatedAt: string;
}

export type CrmCategory = 'operator' | 'yatirimci' | 'isortagi' | 'tedarikci' | 'kurumsal' | 'basin' | 'diger';
export type CrmStatus = 'yeni' | 'gorusuluyor' | 'teklif' | 'beklemede' | 'kabul' | 'ret';
export interface CrmRecord {
  id: string;
  company: string;
  contactName: string;
  email?: string;
  phone?: string;
  category: CrmCategory;
  subject: string;
  offer?: string;
  status: CrmStatus;
  /** Kurucuya özel notlar — şifreli saklanabilir (NARJ_DATA_KEY). */
  notes?: string;
  followUpAt?: string;
  history: { id: string; at: string; type: 'gorusme' | 'eposta' | 'not' | 'durum'; text: string }[];
  ticketId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Announcement {
  id: string;
  kind: 'genel' | 'bakim' | 'ozellik' | 'kampanya';
  title: string;
  body: string;
  audience: { type: 'all' } | { type: 'role'; role: Role } | { type: 'users'; userIds: string[] };
  /** Kampanya duyurusu: yalnızca ticari ileti izni veren kullanıcılara gider. */
  commercial: boolean;
  status: 'taslak' | 'zamanlandi' | 'gonderildi' | 'iptal';
  scheduledAt?: string;
  sentAt?: string;
  /** Teslim edilen ve okuyan kullanıcı kimlikleri (istatistik için; kişi başına bir kez). */
  deliveredTo: string[];
  readBy: string[];
  createdAt: string;
  createdBy: string;
}

export type AlertKind = 'yeni_kullanici' | 'yeni_mesaj' | 'yatirimci' | 'operator' | 'isbirligi' | 'kritik_hata' | 'supheli_giris' | 'kesinti' | 'api_sorunu' | 'odeme_hatasi' | 'olagan_disi';
export interface FounderAlert { id: string; kind: AlertKind; title: string; detail?: string; href?: string; at: string; readAt?: string; severity: 'bilgi' | 'uyari' | 'kritik' }

export interface SecurityEvent {
  id: string;
  at: string;
  type: 'login_ok' | 'login_failed' | 'mfa_failed' | 'mfa_ok' | 'locked' | 'suspicious' | 'founder_denied' | 'sudo_ok' | 'sudo_failed' | 'session_revoked' | 'password_reset';
  /** Maskeli e-posta (ör. a•••@x.com) — tam e-posta saklanmaz. */
  who?: string;
  userId?: string;
  ipHash?: string;
  agent?: string;
  detail?: string;
}

export interface ErrorLog { id: string; at: string; where: string; message: string; count: number; lastAt: string; level: 'hata' | 'kritik' }

/** Günlük, anonim ve toplulaştırılmış sayaçlar. Kişiye bağlanabilecek kimlik İÇERMEZ (active: yalnızca iç kullanıcı no ile DAU için, 35 gün). */
export interface DayMetrics {
  api: Record<string, { ok: number; err: number; ms: number }>;
  hours: number[];
  events: Record<string, number>;
  searches: Record<string, number>;
  zero: Record<string, number>;
  stations: Record<string, number>;
  cities: Record<string, number>;
  operators: Record<string, number>;
  filters: Record<string, number>;
  screens: Record<string, number>;
  versions: Record<string, number>;
  providers: Record<string, { ok: number; err: number }>;
  active: string[];
}

export interface AppConfig {
  version: number;
  maintenance: { on: boolean; message: string };
  /** Özellik bayrakları: false → özellik kapalı (uygulama ve web bunu okur). */
  flags: Record<string, boolean>;
  minAppVersion: string;
  alertPrefs: Record<AlertKind, boolean>;
  updatedAt: string;
  updatedBy: string;
}

export interface LedgerEntry { id: string; type: 'gelir' | 'gider'; category: string; amountTry: number; date: string; note?: string; createdAt: string }

export interface DB {
  users: User[];
  sessions: Session[];
  vehicles: UserVehicle[];
  reservations: Reservation[];
  routes: SavedRoute[];
  leads: Lead[];
  fleet: FleetVehicle[];
  audit: AuditEntry[];
  tickets: Ticket[];
  crm: CrmRecord[];
  announcements: Announcement[];
  alerts: FounderAlert[];
  security: SecurityEvent[];
  errors: ErrorLog[];
  metrics: Record<string, DayMetrics>;
  config: AppConfig | null;
  configHistory: AppConfig[];
  ledger: LedgerEntry[];
  /** Sunucu tarafı rastgele tuz (IP takma adı için). İstemciye gönderilmez. */
  secrets: { ipSalt?: string };
  counters: { userSeq: number; ticketSeq: number };
}

const DATA_DIR = process.env.NARJ_DATA_DIR || (process.env.VERCEL ? '/tmp/narj-data' : path.join(process.cwd(), '.data'));
const FILE = path.join(DATA_DIR, 'narj-db.json');

const REDIS_URL = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const REDIS_KEY = process.env.NARJ_REDIS_KEY || 'narj:db';
export const STORAGE_BACKEND: 'redis' | 'file' = REDIS_URL && REDIS_TOKEN ? 'redis' : 'file';

export const COLLECTIONS = ['users', 'sessions', 'vehicles', 'reservations', 'routes', 'leads', 'fleet', 'audit', 'tickets', 'crm', 'announcements', 'alerts', 'security', 'errors', 'metrics', 'config', 'configHistory', 'ledger', 'secrets', 'counters'] as const;
export const empty = (): DB => ({
  users: [], sessions: [], vehicles: [], reservations: [], routes: [], leads: [], fleet: [], audit: [],
  tickets: [], crm: [], announcements: [], alerts: [], security: [], errors: [], metrics: {}, config: null, configHistory: [], ledger: [], secrets: {}, counters: { userSeq: 0, ticketSeq: 0 },
});

/**
 * Next.js sunucu kodunu birden fazla paket (route / action / route handler) içinde yükleyebilir;
 * modül düzeyindeki değişkenler bu nedenle kopyalanabilir. Kuyruk ve önbellek globalThis üzerinde
 * tek örnek olarak tutulur ve her okumada dosyanın mtime değeri kontrol edilir.
 */
type Store = { queue: Promise<unknown>; cache: DB | null; mtimeMs: number };
const g = globalThis as unknown as { __narjStore?: Store };
const store: Store = (g.__narjStore ??= { queue: Promise.resolve(), cache: null, mtimeMs: -1 });

/* ───────────── Upstash Redis REST (bağımlılıksız, fetch ile) ───────────── */
async function redis(command: string[], body?: string): Promise<unknown> {
  const url = `${REDIS_URL}/${command.map(encodeURIComponent).join('/')}`;
  const res = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
    body,
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Redis isteği başarısız: HTTP ${res.status}`);
  const json = (await res.json()) as { result?: unknown; error?: string };
  if (json.error) throw new Error(`Redis hatası: ${json.error}`);
  return json.result;
}

/**
 * Her koleksiyon ayrı anahtarda tutulur (`narj:db:users` …): bir yazma yalnızca değişen koleksiyonları gönderir,
 * böylece istek boyutu küçük kalır (Upstash ücretsiz planı: istek başına ≤ 1 MB). Eski tek anahtarlı kayıt
 * (`narj:db`) ilk okumada otomatik taşınır ve yedek olarak korunur.
 */
const ckey = (c: string) => `${REDIS_KEY}:${c}`;
const lastJson = new Map<string, string>();

async function pipeline(cmds: string[][]) {
  const res = await fetch(`${REDIS_URL}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds), cache: 'no-store' });
  if (!res.ok) throw new Error(`Redis isteği başarısız: HTTP ${res.status}`);
  const out = (await res.json()) as { result?: unknown; error?: string }[];
  const bad = out.find((x) => x.error);
  if (bad) throw new Error(`Redis hatası: ${bad.error}`);
  return out.map((x) => x.result);
}

async function loadRedis(): Promise<DB> {
  // Birden fazla sunucu örneği aynı veriyi paylaştığı için her işlemde taze okunur.
  const values = (await redis(['mget', ...COLLECTIONS.map(ckey)])) as (string | null)[];
  const db = empty() as unknown as Record<string, unknown>;
  let any = false;
  COLLECTIONS.forEach((c, i) => {
    const v = values[i];
    if (v != null) {
      any = true;
      db[c] = JSON.parse(v);
      lastJson.set(c, v);
    } else lastJson.delete(c);
  });
  if (!any) {
    const legacy = (await redis(['get', REDIS_KEY])) as string | null;
    if (legacy) Object.assign(db, JSON.parse(legacy) as Partial<DB>);
  }
  store.cache = db as unknown as DB;
  return store.cache;
}

async function persistRedis(db: DB) {
  const cmds: string[][] = [];
  const changed: [string, string][] = [];
  for (const c of COLLECTIONS) {
    const v = JSON.stringify((db as unknown as Record<string, unknown>)[c] ?? null);
    if (lastJson.get(c) !== v) {
      cmds.push(['set', ckey(c), v]);
      changed.push([c, v]);
    }
  }
  if (!cmds.length) return;
  await pipeline(cmds);
  for (const [c, v] of changed) lastJson.set(c, v);
}

/* ───────────── Dosya ───────────── */
async function loadFile(): Promise<DB> {
  let mtimeMs = 0;
  try {
    mtimeMs = (await fs.stat(FILE)).mtimeMs;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
  if (store.cache && store.mtimeMs === mtimeMs) return store.cache;
  if (mtimeMs === 0) {
    store.cache = empty();
  } else {
    const raw = await fs.readFile(FILE, 'utf8');
    store.cache = { ...empty(), ...(JSON.parse(raw) as Partial<DB>) };
  }
  store.mtimeMs = mtimeMs;
  return store.cache;
}

async function persistFile(db: DB) {
  await fs.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
  const tmp = `${FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
  await fs.rename(tmp, FILE);
  store.mtimeMs = (await fs.stat(FILE)).mtimeMs;
}

const load = () => (STORAGE_BACKEND === 'redis' ? loadRedis() : loadFile());
const persist = async (db: DB) => {
  await snapshotIfDue(db);
  return STORAGE_BACKEND === 'redis' ? persistRedis(db) : persistFile(db);
};

/* ───────────── Otomatik günlük anlık görüntü (yedek) ─────────────
 * Günün ilk yazmasından ÖNCE mevcut durum saklanır; en fazla 7 gün tutulur.
 * Dosya: .data/snapshots/narj-YYYY-MM-DD.json · Redis: narj:db:snap:YYYY-MM-DD (7 gün TTL).
 */
const SNAP_KEEP = 7;
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
const gsnap = globalThis as unknown as { __narjSnapDay?: string };
async function snapshotIfDue(db: DB) {
  const day = dayKey();
  if (gsnap.__narjSnapDay === day) return;
  try {
    if (STORAGE_BACKEND === 'redis') {
      const exists = (await redis(['exists', `${REDIS_KEY}:snap:${day}`])) as number;
      if (!exists) await redis(['set', `${REDIS_KEY}:snap:${day}`, 'EX', String(SNAP_KEEP * 86400)], JSON.stringify(db));
    } else {
      const dir = path.join(DATA_DIR, 'snapshots');
      await fs.mkdir(dir, { recursive: true, mode: 0o700 });
      const f = path.join(dir, `narj-${day}.json`);
      try {
        await fs.access(f);
      } catch {
        await fs.writeFile(f, JSON.stringify(db), { mode: 0o600 });
        const all = (await fs.readdir(dir)).filter((x) => /^narj-\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort();
        for (const old of all.slice(0, Math.max(0, all.length - SNAP_KEEP))) await fs.rm(path.join(dir, old)).catch(() => {});
      }
    }
    gsnap.__narjSnapDay = day;
  } catch {
    /* yedek alınamazsa yazma engellenmez; sistem sayfasında durum gösterilir */
  }
}

/** Geri yüklemeden hemen önceki durum (tek yuva, 7 gün). Geri yükleme de geri alınabilir. */
export const RESTORE_POINT = 'geri-alma';
export async function saveRestorePoint(db: DB) {
  if (STORAGE_BACKEND === 'redis') {
    await redis(['set', `${REDIS_KEY}:snap:${RESTORE_POINT}`, 'EX', String(SNAP_KEEP * 86400)], JSON.stringify(db));
    return;
  }
  const dir = path.join(DATA_DIR, 'snapshots');
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  await fs.writeFile(path.join(dir, `narj-${RESTORE_POINT}.json`), JSON.stringify(db), { mode: 0o600 });
}

export interface SnapshotInfo { day: string; bytes: number }
export async function listSnapshots(): Promise<SnapshotInfo[]> {
  if (STORAGE_BACKEND === 'redis') {
    const out: SnapshotInfo[] = [];
    const rp = (await redis(['strlen', `${REDIS_KEY}:snap:${RESTORE_POINT}`])) as number;
    if (rp) out.push({ day: RESTORE_POINT, bytes: rp });
    for (let i = 0; i < SNAP_KEEP; i++) {
      const day = dayKey(new Date(Date.now() - i * 864e5));
      const n = (await redis(['strlen', `${REDIS_KEY}:snap:${day}`])) as number;
      if (n) out.push({ day, bytes: n });
    }
    return out;
  }
  const dir = path.join(DATA_DIR, 'snapshots');
  try {
    const files = (await fs.readdir(dir)).filter((x) => /^narj-(\d{4}-\d{2}-\d{2}|geri-alma)\.json$/.test(x)).sort().reverse();
    return Promise.all(files.map(async (f) => ({ day: f.slice(5, -5), bytes: (await fs.stat(path.join(dir, f))).size })));
  } catch {
    return [];
  }
}

export async function readSnapshot(day: string): Promise<DB | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) && day !== RESTORE_POINT) return null;
  const raw = STORAGE_BACKEND === 'redis'
    ? ((await redis(['get', `${REDIS_KEY}:snap:${day}`])) as string | null)
    : await fs.readFile(path.join(DATA_DIR, 'snapshots', `narj-${day}.json`), 'utf8').catch(() => null);
  return raw ? { ...empty(), ...(JSON.parse(raw) as Partial<DB>) } : null;
}

/** Veri deposunun yaklaşık boyutu (bayt) ve koleksiyon kayıt sayıları — sistem sayfası için. */
export async function storageStats() {
  return read((db) => {
    const sizes = Object.fromEntries(COLLECTIONS.map((c) => [c, JSON.stringify((db as unknown as Record<string, unknown>)[c] ?? null).length]));
    const total = Object.values(sizes).reduce((a, b) => a + b, 0);
    return { backend: STORAGE_BACKEND, total, sizes };
  });
}

/** Eski kayıtlarda bulunmayan koleksiyonları tamamlar. */
function fill(db: DB): DB {
  const e = empty() as unknown as Record<string, unknown>;
  const d = db as unknown as Record<string, unknown>;
  for (const c of COLLECTIONS) if (d[c] === undefined) d[c] = e[c];
  return db;
}

/** Salt okuma */
export async function read<T>(fn: (db: DB) => T): Promise<T> {
  await store.queue;
  return fn(fill(await load()));
}

/** Sıralı yazma işlemi */
export function write<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const run = store.queue.then(async () => {
    const db = fill(await load());
    const result = await fn(db);
    applyRetention(db); // saklama süreleri (gizlilik politikası §11)
    await persist(db);
    return result;
  });
  store.queue = run.catch(() => undefined);
  return run;
}

export const newId = (prefix: string) => `${prefix}_${crypto.randomBytes(9).toString('base64url')}`;
