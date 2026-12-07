import 'server-only';
import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { normalizeConfig } from '@/lib/founder/config-core';
import { getCurrentUser, SESSION_COOKIE, sha256, type PublicUser } from './auth';
import { newId, read, write, type AlertKind, type AppConfig, type DB, type FounderAlert, type SecurityEvent, type User } from './db';
import { demoAdminEnabled } from './seed';
import { verifyTotp } from './totp';

/* ───────────── Kimlik, maskeleme, takma ad ───────────── */

export const maskEmail = (e?: string) => (e ? e.replace(/^(.).*(@.*)$/, '$1•••$2') : undefined);

/** Tarayıcı / uygulama ailesi — tam kullanıcı aracısı saklanmaz. */
export function agentLabel(ua: string | null | undefined): string {
  const s = ua ?? '';
  const os = /Android/i.test(s) ? 'Android' : /iPhone|iPad|iOS/i.test(s) ? 'iOS' : /Windows/i.test(s) ? 'Windows' : /Mac OS X|Macintosh/i.test(s) ? 'macOS' : /Linux/i.test(s) ? 'Linux' : 'Bilinmeyen';
  const app = /NARJ|okhttp|Expo/i.test(s) ? 'NARJ uygulaması' : /Edg\//.test(s) ? 'Edge' : /Firefox\//.test(s) ? 'Firefox' : /Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : 'Tarayıcı';
  return `${app} · ${os}`;
}

export async function clientIp() {
  const h = await headers();
  return (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || 'local';
}

/** IP adresinin takma adı: sunucuya özel rastgele tuzla HMAC (IP'nin kendisi saklanmaz). */
export function ipHashWith(db: DB, ip: string) {
  db.secrets.ipSalt ??= crypto.randomBytes(24).toString('base64url');
  return crypto.createHmac('sha256', db.secrets.ipSalt).update(ip).digest('base64url').slice(0, 16);
}

export async function requestMeta(req?: Request) {
  const h = req ? req.headers : await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || 'local';
  return { ip, agent: agentLabel(h.get('user-agent')) };
}

/* ───────────── Kurucu (Founder / Super Admin) ───────────── */

/**
 * Kurucu yalnızca `founderAt` alanı olan hesaptır. Bu alan hiçbir formdan değiştirilemez; yalnızca
 * kurulum kodu (+ isteğe bağlı NARJ_FOUNDER_EMAIL eşleşmesi) ile ve sistemde başka kurucu YOKKEN atanır.
 * Test/CI ortamında belgelerdeki demo yönetici kurucu sayılır (üretimde kapalı).
 */
export function isFounder(u: Pick<User, 'founderAt' | 'email' | 'role' | 'disabledAt'> | Pick<PublicUser, 'founderAt' | 'email' | 'role' | 'disabledAt'>) {
  if (u.disabledAt || u.role !== 'admin') return false;
  if (u.founderAt) return true;
  return u.email === 'admin@narj.dev' && demoAdminEnabled();
}

export async function currentSessionId(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? sha256(token) : null;
}

/**
 * Kurucu sayfaları ve işlemleri için sunucu tarafı kontrol. Kurucu olmayan herkes 404 görür
 * (adresin varlığı bile doğrulanmaz) ve deneme güvenlik kaydına yazılır.
 */
export async function requireFounder(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user || !isFounder(user)) {
    if (user) {
      const meta = await requestMeta();
      await write((db) => recordSecurity(db, { type: 'founder_denied', who: maskEmail(user.email), userId: user.id, ipHash: ipHashWith(db, meta.ip), agent: meta.agent }));
    }
    notFound();
  }
  if (!user.mfaEnabledAt && !(user.email === 'admin@narj.dev' && demoAdminEnabled())) redirect('/panel/guvenlik?zorunlu=1');
  return user;
}

/** Kritik işlemler: son 10 dakika içinde doğrulayıcı koduyla yeniden doğrulama gerekir. */
export const SUDO_MS = 10 * 60_000;
export async function sudoActive(): Promise<boolean> {
  const sid = await currentSessionId();
  if (!sid) return false;
  return read((db) => {
    const s = db.sessions.find((x) => x.id === sid);
    return !!s?.elevatedUntil && new Date(s.elevatedUntil).getTime() > Date.now();
  });
}
export async function requireSudo(next: string) {
  const user = await requireFounder();
  if (!(await sudoActive())) redirect(`/kurucu/dogrula?next=${encodeURIComponent(next)}`);
  return user;
}

/** Yeniden doğrulama: yalnızca doğrulayıcı uygulama kodu (TOTP) kabul edilir; iki adımlı doğrulaması olmayan hesap kritik işlem yapamaz. */
export async function elevate(user: PublicUser, code: string): Promise<boolean> {
  const sid = await currentSessionId();
  const meta = await requestMeta();
  return write((db) => {
    const u = db.users.find((x) => x.id === user.id);
    const s = db.sessions.find((x) => x.id === sid);
    if (!u || !s) return false;
    let ok = false;
    if (u.mfaSecret) {
      const step = verifyTotp(u.mfaSecret, code, u.mfaLastStep ?? -1);
      if (step !== null) {
        u.mfaLastStep = step;
        ok = true;
      }
    }
    recordSecurity(db, { type: ok ? 'sudo_ok' : 'sudo_failed', who: maskEmail(u.email), userId: u.id, ipHash: ipHashWith(db, meta.ip), agent: meta.agent });
    if (ok) s.elevatedUntil = new Date(Date.now() + SUDO_MS).toISOString();
    else {
      const recent = db.security.filter((e) => e.type === 'sudo_failed' && e.userId === u.id && Date.now() - new Date(e.at).getTime() < 15 * 60_000).length;
      if (recent >= 3) pushAlert(db, 'supheli_giris', 'Kurucu yeniden doğrulamasında tekrarlanan hatalı kod', `${recent} hatalı deneme (15 dk)`, '/kurucu/guvenlik', 'kritik');
    }
    return ok;
  });
}

/* ───────────── Güvenlik olayları ve uyarılar ───────────── */

export function recordSecurity(db: DB, e: Omit<SecurityEvent, 'id' | 'at'>) {
  db.security.push({ id: newId('sec'), at: new Date().toISOString(), ...e });
  const cut = Date.now() - 90 * 864e5; // 90 gün saklama
  if (db.security.length > 5000 || new Date(db.security[0].at).getTime() < cut) db.security = db.security.filter((x) => new Date(x.at).getTime() > cut).slice(-5000);
}

export const getConfig = (db: DB): AppConfig => normalizeConfig(db.config);

export function pushAlert(db: DB, kind: AlertKind, title: string, detail?: string, href?: string, severity: FounderAlert['severity'] = 'bilgi') {
  if (getConfig(db).alertPrefs[kind] === false) return;
  // Aynı başlıklı okunmamış uyarı 10 dk içinde tekrar oluşturulmaz (uyarı yağmurunu önler)
  const dup = db.alerts.find((a) => !a.readAt && a.kind === kind && a.title === title && Date.now() - new Date(a.at).getTime() < 10 * 60_000);
  if (dup) return;
  db.alerts.push({ id: newId('alr'), kind, title: title.slice(0, 160), detail: detail?.slice(0, 300), href, at: new Date().toISOString(), severity });
  const cut = Date.now() - 180 * 864e5;
  db.alerts = db.alerts.filter((a) => new Date(a.at).getTime() > cut).slice(-1000);
}

/** Giriş sonuçlarını kaydeder; şüpheli durumlarda kurucuya uyarı üretir. */
export async function recordLogin(opts: { email: string; userId?: string; ok: boolean; stage: 'password' | 'mfa'; req?: Request }) {
  const meta = await requestMeta(opts.req);
  await write((db) => {
    const ipHash = ipHashWith(db, meta.ip);
    const who = maskEmail(opts.email);
    const u = opts.userId ? db.users.find((x) => x.id === opts.userId) : undefined;
    const type: SecurityEvent['type'] = opts.ok ? (opts.stage === 'mfa' ? 'mfa_ok' : 'login_ok') : opts.stage === 'mfa' ? 'mfa_failed' : 'login_failed';
    const privileged = !!u && u.role === 'admin';
    const knownIp = privileged && db.security.some((e) => e.userId === u!.id && (e.type === 'login_ok' || e.type === 'mfa_ok') && e.ipHash === ipHash);
    recordSecurity(db, { type, who, userId: opts.userId, ipHash, agent: meta.agent });
    const windowMs = 15 * 60_000;
    const fails = db.security.filter((e) => (e.type === 'login_failed' || e.type === 'mfa_failed') && e.who === who && Date.now() - new Date(e.at).getTime() < windowMs).length;
    if (!opts.ok && fails === 5) {
      recordSecurity(db, { type: 'suspicious', who, userId: opts.userId, ipHash, agent: meta.agent, detail: '15 dakikada 5 başarısız deneme' });
      pushAlert(db, 'supheli_giris', `Tekrarlanan başarısız giriş: ${who}`, `15 dakikada ${fails} başarısız deneme · ${meta.agent}`, '/kurucu/guvenlik', privileged ? 'kritik' : 'uyari');
    }
    if (opts.ok && privileged && !knownIp && db.security.some((e) => e.userId === u!.id && (e.type === 'login_ok' || e.type === 'mfa_ok'))) {
      recordSecurity(db, { type: 'suspicious', who, userId: opts.userId, ipHash, agent: meta.agent, detail: 'Yönetici hesabına yeni bir ağdan giriş' });
      pushAlert(db, 'supheli_giris', 'Yönetici hesabına yeni bir ağdan giriş yapıldı', `${who} · ${meta.agent}. Siz değilseniz Güvenlik bölümünden tüm oturumları kapatın.`, '/kurucu/guvenlik', 'kritik');
    }
    // Olağan dışı hareket: aynı ağdan 1 saatte 10+ yeni kayıt (kayıt olayı ayrıca işlenir)
  });
}

/** Kurucu işlemlerini denetim kaydına yazar (gizli değer içermez). */
export function founderAudit(db: DB, actor: PublicUser, action: string, target: string, detail?: string) {
  db.audit.push({ id: newId('aud'), at: new Date().toISOString(), actorId: actor.id, actorEmail: actor.email, action, target: target.slice(0, 160), detail: detail?.slice(0, 300) });
  if (db.audit.length > 5000) db.audit.splice(0, db.audit.length - 5000);
}

/** Erken erişim kaydı uyarısı: yatırımcı/operatör ilgisi ayrı kategoride. */
export function leadAlert(db: DB, name: string, interest: string, company?: string) {
  const kind: AlertKind = interest === 'yatirimci' ? 'yatirimci' : interest === 'operator' ? 'operator' : 'yeni_kullanici';
  pushAlert(db, kind, `Erken erişim: ${name.slice(0, 40)}${company ? ` (${company.slice(0, 40)})` : ''}`, `İlgi: ${interest}`, '/kurucu/crm?tab=erken');
}
