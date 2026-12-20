import 'server-only';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { read, write, newId, type Role, type User } from './db';
import { demoAdminEnabled, seedDemoData } from './seed';

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, keylen: number, opts: crypto.ScryptOptions) => Promise<Buffer>;
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const SESSION_COOKIE = 'narj_session';
const SESSION_DAYS = 7;

export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password.normalize('NFKC'), salt, 64, SCRYPT);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [alg, saltB64, keyB64] = stored.split('$');
  if (alg !== 'scrypt' || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, 'base64');
  const key = await scrypt(password.normalize('NFKC'), Buffer.from(saltB64, 'base64'), expected.length, SCRYPT);
  return crypto.timingSafeEqual(key, expected);
}

export const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

export async function createSession(userId: string) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  const { requestMeta, ipHashWith } = await import('./founder');
  const meta = await requestMeta();
  await write((db) => {
    // süresi dolmuş oturumları temizle
    const now = Date.now();
    db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
    db.sessions.push({ id: sha256(token), userId, expiresAt: expires.toISOString(), createdAt: new Date().toISOString(), ipHash: ipHashWith(db, meta.ip), agent: meta.agent, lastSeenAt: new Date().toISOString() });
    const u = db.users.find((x) => x.id === userId);
    if (u) u.lastLoginAt = new Date().toISOString();
  });
  (await import('./metrics')).trackActive(userId); // giriş = o günün aktif kullanıcısı
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires,
  });
}

/* ---------------- iki adımlı giriş: parola doğrulandı, kod bekleniyor ---------------- */
export const MFA_COOKIE = 'narj_mfa';
const MFA_PENDING_MS = 5 * 60_000;

export async function createMfaPending(userId: string) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + MFA_PENDING_MS);
  await write((db) => {
    const now = Date.now();
    db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now && !(s.kind === 'mfa-pending' && s.userId === userId));
    db.sessions.push({ id: sha256(token), userId, expiresAt: expires.toISOString(), createdAt: new Date().toISOString(), kind: 'mfa-pending' });
  });
  (await cookies()).set(MFA_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', expires });
}

/** Bekleyen iki adımlı girişin kullanıcı kimliği (yoksa/süresi dolduysa null). */
export async function readMfaPending(): Promise<{ id: string; userId: string } | null> {
  const token = (await cookies()).get(MFA_COOKIE)?.value;
  if (!token) return null;
  const id = sha256(token);
  return read((db) => {
    const s = db.sessions.find((x) => x.id === id && x.kind === 'mfa-pending');
    return s && new Date(s.expiresAt).getTime() > Date.now() ? { id: s.id, userId: s.userId } : null;
  });
}

export async function clearMfaPending(id?: string) {
  if (id) await write((db) => void (db.sessions = db.sessions.filter((s) => s.id !== id)));
  (await cookies()).delete(MFA_COOKIE);
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const id = sha256(token);
    await write((db) => {
      db.sessions = db.sessions.filter((s) => s.id !== id);
    });
  }
  jar.delete(SESSION_COOKIE);
}

export type PublicUser = Omit<User, 'passwordHash' | 'mfaSecret' | 'mfaPendingSecret' | 'mfaLastStep' | 'resetHash' | 'resetExpiresAt'>;
export const toPublic = ({ passwordHash: _ph, mfaSecret: _ms, mfaPendingSecret: _mp, mfaLastStep: _ml, resetHash: _rh, resetExpiresAt: _re, ...u }: User): PublicUser => u;

export async function getCurrentUser(): Promise<PublicUser | null> {
  await seedDemoData();
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const id = sha256(token);
  const found = await read((db) => {
    const s = db.sessions.find((x) => x.id === id);
    if (!s || (s.kind && s.kind !== 'web') || new Date(s.expiresAt).getTime() < Date.now()) return null;
    const u = db.users.find((x) => x.id === s.userId);
    return u && !u.disabledAt ? { user: toPublic(u), lastSeenAt: s.lastSeenAt } : null; // askıya alınan hesap oturumu geçersiz
  });
  if (!found) return null;
  await touchSession(id, found.user.id, found.lastSeenAt);
  return found.user;
}

/**
 * Etkinlik zamanı (anlık aktif kullanıcı ve günlük/haftalık/aylık tekil kullanıcı sayısı için).
 * Yazma yükünü azaltmak için oturum başına en fazla 5 dakikada bir güncellenir.
 */
const TOUCH_MS = 5 * 60_000;
export async function touchSession(sessionId: string, userId: string, lastSeenAt?: string) {
  if (lastSeenAt && Date.now() - new Date(lastSeenAt).getTime() < TOUCH_MS) return;
  const now = new Date().toISOString();
  const { trackActive } = await import('./metrics');
  trackActive(userId);
  await write((db) => {
    const s = db.sessions.find((x) => x.id === sessionId);
    if (s) s.lastSeenAt = now;
    const u = db.users.find((x) => x.id === userId);
    if (u) u.lastSeenAt = now;
  }).catch(() => {});
}

/**
 * Yönetici hesapları iki adımlı doğrulama (TOTP) olmadan yönetim işlevlerini kullanamaz.
 * İstisna: yalnızca test/demo ortamında açılabilen demo yönetici (üretimde NARJ_SEED_DEMO_ADMIN kapalı).
 */
export function adminNeedsMfa(user: Pick<PublicUser, 'role' | 'email' | 'mfaEnabledAt'>) {
  if (user.role !== 'admin' || user.mfaEnabledAt) return false;
  return !(user.email === 'admin@narj.dev' && demoAdminEnabled());
}

export async function requireUser(roles?: Role[]): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/giris');
  if (roles && !roles.includes(user.role)) redirect('/panel?yetki=yok');
  if (roles?.includes('admin') && adminNeedsMfa(user)) redirect('/panel/guvenlik?zorunlu=1');
  return user;
}

export async function findUserByEmail(email: string) {
  const e = email.trim().toLowerCase();
  return read((db) => db.users.find((u) => u.email === e) ?? null);
}

export async function createUser(data: { email: string; name: string; password: string; role: Role; company?: string }) {
  const passwordHash = await hashPassword(data.password);
  const email = data.email.trim().toLowerCase();
  const { pushAlert, ipHashWith, requestMeta, maskEmail } = await import('./founder');
  const meta = await requestMeta().catch(() => ({ ip: 'local', agent: '' }));
  return write((db) => {
    if (db.users.some((u) => u.email === email)) throw new Error('EMAIL_TAKEN');
    const ipHash = ipHashWith(db, meta.ip);
    pushAlert(db, 'yeni_kullanici', `Yeni kayıt: ${data.name.trim().slice(0, 40)}`, `${maskEmail(email)} · ${data.role}`, '/kurucu/kullanicilar');
    // Olağan dışı hareket: aynı ağdan 1 saatte 10'dan fazla kayıt
    const hour = Date.now() - 3600_000;
    const burst = db.security.filter((e) => e.type === 'login_ok' && e.detail === 'kayıt' && e.ipHash === ipHash && new Date(e.at).getTime() > hour).length;
    if (burst >= 10) pushAlert(db, 'olagan_disi', 'Aynı ağdan kısa sürede çok sayıda kayıt', `${burst + 1} kayıt / 1 saat — bot olabilir`, '/kurucu/guvenlik', 'uyari');
    db.security.push({ id: newId('sec'), at: new Date().toISOString(), type: 'login_ok', who: maskEmail(email), ipHash, agent: meta.agent, detail: 'kayıt' });
    db.counters.userSeq = Math.max(db.counters.userSeq, db.users.length) + 1;
    const user: User = { id: newId('usr'), seq: db.counters.userSeq, email, name: data.name.trim(), role: data.role, company: data.company?.trim() || undefined, passwordHash, createdAt: new Date().toISOString() };
    db.users.push(user);
    return toPublic(user);
  });
}

/* ---------------- basit hız sınırlayıcı (süreç içi) ---------------- */
const gb = globalThis as unknown as { __narjBuckets?: Map<string, { count: number; reset: number }> };
const buckets = (gb.__narjBuckets ??= new Map());
export async function rateLimit(key: string, max: number, windowMs: number) {
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || 'local';
  const k = `${key}:${ip}`;
  const now = Date.now();
  const b = buckets.get(k);
  if (!b || b.reset < now) {
    buckets.set(k, { count: 1, reset: now + windowMs });
    return true;
  }
  b.count++;
  return b.count <= max;
}
