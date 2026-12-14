import 'server-only';
import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { read, write } from './db';
import { sha256, toPublic, touchSession, type PublicUser } from './auth';
import { isFounder } from './founder';

/**
 * Mobil uygulama oturumları — Bearer belirteci.
 * - Belirteç yalnızca istemciye bir kez döner; sunucuda yalnızca SHA-256 özeti saklanır.
 * - `kind: 'mobile'` oturumlar çerez olarak kabul edilmez; web çerezleri de Bearer olarak kabul edilmez.
 * - Uygulama belirteci cihazın güvenli deposunda (Android Keystore / iOS Keychain) tutar.
 */
const MOBILE_SESSION_DAYS = 30;
const TOKEN_RE = /^nm_[A-Za-z0-9_-]{43}$/;

export async function issueMobileToken(userId: string, req?: Request) {
  const token = `nm_${crypto.randomBytes(32).toString('base64url')}`;
  const expiresAt = new Date(Date.now() + MOBILE_SESSION_DAYS * 864e5).toISOString();
  const { requestMeta, ipHashWith } = await import('./founder');
  const meta = await requestMeta(req);
  await write((db) => {
    const now = Date.now();
    db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
    db.sessions.push({ id: sha256(token), userId, expiresAt, createdAt: new Date().toISOString(), kind: 'mobile', ipHash: ipHashWith(db, meta.ip), agent: meta.agent, lastSeenAt: new Date().toISOString() });
    const u = db.users.find((x) => x.id === userId);
    if (u) u.lastLoginAt = new Date().toISOString();
  });
  (await import('./metrics')).trackActive(userId);
  return { token, expiresAt };
}

function bearer(req: Request) {
  const h = req.headers.get('authorization') ?? '';
  const m = /^Bearer (\S+)$/.exec(h);
  return m && TOKEN_RE.test(m[1]) ? m[1] : null;
}

export async function getBearerUser(req: Request): Promise<PublicUser | null> {
  const token = bearer(req);
  if (!token) return null;
  const id = sha256(token);
  const found = await read((db) => {
    const s = db.sessions.find((x) => x.id === id);
    if (!s || s.kind !== 'mobile' || new Date(s.expiresAt).getTime() < Date.now()) return null;
    const u = db.users.find((x) => x.id === s.userId);
    return u && !u.disabledAt ? { user: toPublic(u), lastSeenAt: s.lastSeenAt } : null;
  });
  if (!found) return null;
  await touchSession(id, found.user.id, found.lastSeenAt);
  return found.user;
}

export async function revokeBearer(req: Request) {
  const token = bearer(req);
  if (!token) return;
  const id = sha256(token);
  await write((db) => {
    db.sessions = db.sessions.filter((s) => s.id !== id);
  });
}

/**
 * Uygulamaya dönen kullanıcı bilgisi — en az veri. `founder` alanı YALNIZCA kurucu hesabın kendi
 * oturumuna eklenir; diğer kullanıcıların yanıtında bu alan hiç yoktur. Bu yalnızca uygulamada
 * kısayol göstermek içindir — asıl yetki kontrolü her istekte sunucuda (`requireFounder`) yapılır.
 */
export const mobileUser = (u: PublicUser) => ({
  name: u.name,
  email: u.email,
  role: u.role,
  company: u.company ?? null,
  createdAt: u.createdAt,
  ...(isFounder(u) ? { founder: true as const } : {}),
});

const NO_STORE = { 'Cache-Control': 'no-store' };
export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });
export const fail = (status: number, message: string, errors?: Record<string, string | undefined>) =>
  json({ ok: false, message, ...(errors ? { errors } : {}) }, status);

/** JSON gövdesini boyut sınırıyla okur (en fazla 8 KB). */
export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  if (!(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) return null;
  const text = await req.text();
  if (text.length > 8192) return null;
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
