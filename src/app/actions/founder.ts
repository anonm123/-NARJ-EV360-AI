'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { rateLimit } from '@/lib/server/auth';
import { normalizeConfig, diffConfig, FLAGS, VERSION_RE, ALERT_LABEL } from '@/lib/founder/config-core';
import { cleanText, TICKET_LIMITS } from '@/lib/founder/tickets-core';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/lib/founder/finance';
import { seal } from '@/lib/server/crypto-field';
import { newId, readSnapshot, saveRestorePoint, write, type AlertKind, type Announcement, type CrmCategory, type CrmStatus, type DB, type Role } from '@/lib/server/db';
import { currentSessionId, elevate, founderAudit, getConfig, isFounder, recordSecurity, requireFounder, sudoActive } from '@/lib/server/founder';
import { eligible, publishDue } from '@/lib/server/tickets';
import { purgeUserData } from '@/lib/server/account';
import type { FormState } from './auth';

const id = z.string().min(3).max(64);
const go = (path: string, m: string): never => redirect(`${path}${path.includes('?') ? '&' : '?'}m=${m}`);
async function sudoOr(path: string) {
  if (!(await sudoActive())) redirect(`/kurucu/dogrula?next=${encodeURIComponent(path)}`);
}
const safeNext = (s: string) => (s.startsWith('/kurucu') && !s.startsWith('//') ? s : '/kurucu');

/* ───────────── Yeniden doğrulama (kritik işlemler) ───────────── */
export async function elevateAction(_p: FormState, fd: FormData): Promise<FormState> {
  const me = await requireFounder();
  if (!me.mfaEnabledAt) return { message: 'Kritik işlemler için önce iki adımlı doğrulamayı etkinleştirin (Panel → Güvenlik).' };
  if (!(await rateLimit(`sudo:${me.id}`, 5, 10 * 60_000))) return { message: 'Çok fazla deneme. 10 dakika sonra tekrar deneyin.' };
  const ok = await elevate(me, String(fd.get('code') ?? '').replace(/\s/g, ''));
  if (!ok) return { errors: { code: 'Kod hatalı veya süresi geçmiş.' } };
  redirect(safeNext(String(fd.get('next') ?? '/kurucu')));
}

/* ───────────── Gelen kutusu ───────────── */
export async function founderReplyAction(_p: FormState, fd: FormData): Promise<FormState> {
  const me = await requireFounder();
  const tid = id.parse(fd.get('id'));
  const body = cleanText(fd.get('body'), TICKET_LIMITS.reply);
  const status = z.enum(['acik', 'beklemede', 'cozuldu']).catch('beklemede').parse(fd.get('status'));
  if (body.length < 2) return { message: 'Yanıt boş olamaz.' };
  const r = await write((db) => {
    const t = db.tickets.find((x) => x.id === tid);
    if (!t) return 'notfound';
    if (!t.userId) return 'anon';
    const now = new Date().toISOString();
    t.messages.push({ id: newId('msg'), from: 'founder', body, at: now });
    t.repliedAt = now;
    t.updatedAt = now;
    t.readAt ??= now;
    t.status = status;
    t.userUnread = true;
    founderAudit(db, me, 'ticket_reply', `#${t.no}`, `durum: ${status}`);
    return 'ok';
  });
  if (r === 'anon') return { message: 'Bu talep giriş yapılmadan gönderildi; yanıtı e-postayla verin (aşağıdaki bağlantı).' };
  if (r !== 'ok') return { message: 'Talep bulunamadı.' };
  revalidatePath(`/kurucu/gelen-kutusu/${tid}`);
  return { ok: true };
}

export async function ticketUpdateAction(fd: FormData) {
  const me = await requireFounder();
  const tid = id.parse(fd.get('id'));
  const status = z.enum(['acik', 'beklemede', 'cozuldu']).optional().catch(undefined).parse(fd.get('status') ?? undefined);
  const priority = z.enum(['dusuk', 'normal', 'yuksek', 'kritik']).optional().catch(undefined).parse(fd.get('priority') ?? undefined);
  const unread = fd.get('unread') === '1';
  await write((db) => {
    const t = db.tickets.find((x) => x.id === tid);
    if (!t) return;
    if (status) t.status = status;
    if (priority) t.priority = priority;
    if (unread) delete t.readAt;
    founderAudit(db, me, 'ticket_update', `#${t.no}`, [status && `durum: ${status}`, priority && `öncelik: ${priority}`, unread && 'okunmadı işaretlendi'].filter(Boolean).join(', '));
  });
  revalidatePath('/kurucu', 'layout');
  go(`/kurucu/gelen-kutusu/${tid}`, 'saved');
}

export async function ticketDeleteAction(fd: FormData) {
  const me = await requireFounder();
  const tid = id.parse(fd.get('id'));
  await sudoOr(`/kurucu/gelen-kutusu/${tid}`);
  await write((db) => {
    const t = db.tickets.find((x) => x.id === tid);
    if (!t) return;
    db.tickets = db.tickets.filter((x) => x.id !== tid);
    founderAudit(db, me, 'ticket_deleted', `#${t.no}`);
  });
  revalidatePath('/kurucu', 'layout');
  go('/kurucu/gelen-kutusu', 'deleted');
}

/* ───────────── CRM ───────────── */
const CRM_CATS = ['operator', 'yatirimci', 'isortagi', 'tedarikci', 'kurumsal', 'basin', 'diger'] as const;
const CRM_STATUS = ['yeni', 'gorusuluyor', 'teklif', 'beklemede', 'kabul', 'ret'] as const;
const crmSchema = z.object({
  company: z.string().trim().min(2).max(120),
  contactName: z.string().trim().max(80).optional().default(''),
  email: z.string().trim().max(160).optional().default(''),
  phone: z.string().trim().max(30).regex(/^[0-9+()\s-]*$/).optional().default(''),
  category: z.enum(CRM_CATS),
  subject: z.string().trim().max(200).optional().default(''),
  offer: z.string().trim().max(2000).optional().default(''),
  status: z.enum(CRM_STATUS).default('yeni'),
  followUpAt: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/).optional().default(''),
  notes: z.string().max(4000).optional().default(''),
});

export async function crmCreateAction(_p: FormState, fd: FormData): Promise<FormState> {
  const me = await requireFounder();
  const parsed = crmSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { message: 'Firma adı ve kategori zorunlu; alanları kontrol edin.' };
  const d = parsed.data;
  const cid = newId('crm');
  await write((db) => {
    const now = new Date().toISOString();
    db.crm.push({ id: cid, company: d.company, contactName: d.contactName, email: d.email || undefined, phone: d.phone || undefined, category: d.category as CrmCategory, subject: d.subject, offer: d.offer || undefined, status: d.status as CrmStatus, notes: seal(cleanText(d.notes, 4000)) || undefined, followUpAt: d.followUpAt || undefined, history: [{ id: newId('h'), at: now, type: 'not', text: 'Kayıt oluşturuldu.' }], createdAt: now, updatedAt: now });
    founderAudit(db, me, 'crm_created', d.company);
  });
  redirect(`/kurucu/crm/${cid}?m=saved`);
}

export async function crmUpdateAction(fd: FormData) {
  const me = await requireFounder();
  const cid = id.parse(fd.get('id'));
  const parsed = crmSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) go(`/kurucu/crm/${cid}`, 'invalid');
  const d = parsed.data!;
  await write((db) => {
    const c = db.crm.find((x) => x.id === cid);
    if (!c) return;
    const now = new Date().toISOString();
    if (c.status !== d.status) c.history.push({ id: newId('h'), at: now, type: 'durum', text: `Durum: ${c.status} → ${d.status}` });
    Object.assign(c, { company: d.company, contactName: d.contactName, email: d.email || undefined, phone: d.phone || undefined, category: d.category, subject: d.subject, offer: d.offer || undefined, status: d.status, followUpAt: d.followUpAt || undefined, notes: seal(cleanText(d.notes, 4000)) || undefined, updatedAt: now });
    founderAudit(db, me, 'crm_updated', c.company, `durum: ${d.status}`);
  });
  revalidatePath('/kurucu/crm');
  go(`/kurucu/crm/${cid}`, 'saved');
}

export async function crmHistoryAction(fd: FormData) {
  await requireFounder();
  const cid = id.parse(fd.get('id'));
  const type = z.enum(['gorusme', 'eposta', 'not']).catch('not').parse(fd.get('type'));
  const text = cleanText(fd.get('text'), 2000);
  if (text.length < 2) go(`/kurucu/crm/${cid}`, 'invalid');
  await write((db) => {
    const c = db.crm.find((x) => x.id === cid);
    if (!c) return;
    c.history.push({ id: newId('h'), at: new Date().toISOString(), type, text });
    c.updatedAt = new Date().toISOString();
  });
  go(`/kurucu/crm/${cid}`, 'saved');
}

export async function crmDeleteAction(fd: FormData) {
  const me = await requireFounder();
  const cid = id.parse(fd.get('id'));
  await sudoOr(`/kurucu/crm/${cid}`);
  await write((db) => {
    const c = db.crm.find((x) => x.id === cid);
    if (!c) return;
    db.crm = db.crm.filter((x) => x.id !== cid);
    founderAudit(db, me, 'crm_deleted', c.company);
  });
  go('/kurucu/crm', 'deleted');
}

/** Erken erişim kaydını CRM'e aktarır (yatırımcı/operatör/filo ilgisi). */
export async function leadToCrmAction(fd: FormData) {
  const me = await requireFounder();
  const lid = id.parse(fd.get('id'));
  const cid = newId('crm');
  const ok = await write((db) => {
    const l = db.leads.find((x) => x.id === lid);
    if (!l) return false;
    const now = new Date().toISOString();
    const cat: CrmCategory = l.interest === 'yatirimci' ? 'yatirimci' : l.interest === 'operator' ? 'operator' : l.interest === 'filo' ? 'kurumsal' : l.interest === 'basin' ? 'basin' : 'diger';
    db.crm.push({ id: cid, company: l.company || l.name, contactName: l.name, email: l.email, category: cat, subject: l.message?.slice(0, 200) || 'Erken erişim başvurusu', status: 'yeni', history: [{ id: newId('h'), at: now, type: 'not', text: 'Erken erişim listesinden aktarıldı.' }], createdAt: now, updatedAt: now });
    founderAudit(db, me, 'crm_created', l.company || l.name, 'erken erişimden');
    return true;
  });
  if (!ok) go('/kurucu/crm?tab=erken', 'notfound');
  redirect(`/kurucu/crm/${cid}?m=saved`);
}

/* ───────────── Duyurular ───────────── */
const annSchema = z.object({
  kind: z.enum(['genel', 'bakim', 'ozellik', 'kampanya']),
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(5).max(2000),
  audience: z.enum(['all', 'driver', 'fleet', 'operator', 'users']),
  userIds: z.string().max(4000).optional().default(''),
  scheduledAt: z.string().max(30).optional().default(''),
});

export async function announcementDraftAction(_p: FormState, fd: FormData): Promise<FormState> {
  const me = await requireFounder();
  const parsed = annSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { message: 'Başlık (≥3) ve metin (≥5 karakter) zorunlu.' };
  const d = parsed.data;
  const aid = newId('ann');
  const res = await write((db) => {
    let audience: Announcement['audience'];
    if (d.audience === 'all') audience = { type: 'all' };
    else if (d.audience === 'users') {
      const wanted = d.userIds.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
      const ids = db.users.filter((u) => wanted.includes(u.email) || wanted.includes(String(u.seq ?? '')) || wanted.includes(u.id)).map((u) => u.id);
      if (!ids.length) return 'nousers';
      audience = { type: 'users', userIds: ids };
    } else audience = { type: 'role', role: d.audience as Role };
    // datetime-local saat dilimi içermez → Türkiye saati (UTC+3, yaz saati yok) olarak yorumlanır
    const when = d.scheduledAt ? new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(d.scheduledAt) ? `${d.scheduledAt}:00+03:00` : d.scheduledAt) : null;
    db.announcements.push({ id: aid, kind: d.kind, title: cleanText(d.title, 120), body: cleanText(d.body, 2000), audience, commercial: d.kind === 'kampanya', status: 'taslak', scheduledAt: when && !Number.isNaN(when.getTime()) ? when.toISOString() : undefined, deliveredTo: [], readBy: [], createdAt: new Date().toISOString(), createdBy: me.email });
    return 'ok';
  });
  if (res === 'nousers') return { message: 'Listedeki e-posta / kullanıcı numaralarıyla eşleşen kullanıcı yok.' };
  redirect(`/kurucu/duyurular/${aid}`);
}

/** Önizleme sonrası onay: herkese veya kampanya duyurusu göndermek kritik işlemdir (yeniden doğrulama). */
export async function announcementSendAction(fd: FormData) {
  const me = await requireFounder();
  const aid = id.parse(fd.get('id'));
  if (fd.get('confirm') !== 'GÖNDER') go(`/kurucu/duyurular/${aid}`, 'confirm');
  const a0 = await write((db) => db.announcements.find((x) => x.id === aid) ?? null);
  if (!a0 || a0.status !== 'taslak') go('/kurucu/duyurular', 'notfound');
  if (a0!.audience.type === 'all' || a0!.commercial) await sudoOr(`/kurucu/duyurular/${aid}`);
  await write((db) => {
    const a = db.announcements.find((x) => x.id === aid);
    if (!a || a.status !== 'taslak') return;
    if (a.scheduledAt && new Date(a.scheduledAt).getTime() > Date.now()) a.status = 'zamanlandi';
    else {
      a.status = 'gonderildi';
      a.sentAt = new Date().toISOString();
      a.deliveredTo = db.users.filter((u) => eligible(u, a)).map((u) => u.id);
    }
    founderAudit(db, me, 'announcement_sent', a.title, `${a.status} · hedef: ${a.audience.type}${a.commercial ? ' · ticari' : ''}`);
  });
  revalidatePath('/kurucu/duyurular');
  go('/kurucu/duyurular', 'sent');
}

export async function announcementCancelAction(fd: FormData) {
  const me = await requireFounder();
  const aid = id.parse(fd.get('id'));
  await write((db) => {
    const a = db.announcements.find((x) => x.id === aid);
    if (!a || a.status === 'gonderildi') return;
    a.status = 'iptal';
    founderAudit(db, me, 'announcement_cancelled', a.title);
  });
  go('/kurucu/duyurular', 'saved');
}

/* ───────────── Uyarılar ───────────── */
export async function alertsReadAction(fd: FormData) {
  await requireFounder();
  const one = fd.get('id');
  await write((db) => {
    const now = new Date().toISOString();
    for (const a of db.alerts) if (!a.readAt && (!one || a.id === one)) a.readAt = now;
  });
  revalidatePath('/kurucu', 'layout');
  go('/kurucu/uyarilar', 'saved');
}

/* ───────────── Finans (elle girilen gerçek kayıtlar) ───────────── */
export async function ledgerAddAction(_p: FormState, fd: FormData): Promise<FormState> {
  const me = await requireFounder();
  const s = z.object({ type: z.enum(['gelir', 'gider']), category: z.string().max(80), amountTry: z.coerce.number().positive().max(1e9), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), note: z.string().max(300).optional().default('') }).safeParse(Object.fromEntries(fd));
  if (!s.success) return { message: 'Tür, kategori, tutar (> 0) ve tarih zorunlu.' };
  const allowed = s.data.type === 'gelir' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!allowed.includes(s.data.category)) return { message: 'Geçersiz kategori.' };
  await write((db) => {
    db.ledger.push({ id: newId('led'), ...s.data, amountTry: Math.round(s.data.amountTry * 100) / 100, note: cleanText(s.data.note, 300) || undefined, createdAt: new Date().toISOString() });
    founderAudit(db, me, 'ledger_add', `${s.data.type} · ${s.data.category}`, `${s.data.amountTry} TL`);
  });
  revalidatePath('/kurucu/finans');
  return { ok: true, message: 'Kayıt eklendi.' };
}

export async function ledgerDeleteAction(fd: FormData) {
  const me = await requireFounder();
  const lid = id.parse(fd.get('id'));
  await sudoOr('/kurucu/finans');
  await write((db) => {
    const e = db.ledger.find((x) => x.id === lid);
    if (!e) return;
    db.ledger = db.ledger.filter((x) => x.id !== lid);
    founderAudit(db, me, 'ledger_delete', `${e.type} · ${e.category}`, `${e.amountTry} TL`);
  });
  go('/kurucu/finans', 'deleted');
}

/* ───────────── Sistem yapılandırması (sürümlü, geri alınabilir) ───────────── */
function commitConfig(db: DB, me: { email: string }, next: ReturnType<typeof normalizeConfig>) {
  const prev = getConfig(db);
  const changes = diffConfig(prev, next);
  if (!changes.length) return changes;
  db.configHistory.push(prev);
  if (db.configHistory.length > 50) db.configHistory.splice(0, db.configHistory.length - 50);
  db.config = { ...next, version: prev.version + 1, updatedAt: new Date().toISOString(), updatedBy: me.email };
  return changes;
}

export async function configSaveAction(fd: FormData) {
  const me = await requireFounder();
  await sudoOr('/kurucu/sistem');
  const minV = String(fd.get('minAppVersion') ?? '').trim();
  if (!VERSION_RE.test(minV)) go('/kurucu/sistem', 'invalid');
  await write((db) => {
    const cur = getConfig(db);
    const next = normalizeConfig({
      ...cur,
      maintenance: { on: fd.get('maintenance') === 'on', message: cleanText(fd.get('maintenanceMessage'), 300) || cur.maintenance.message },
      flags: Object.fromEntries(FLAGS.map((f) => [f.key, fd.get(`flag_${f.key}`) === 'on'])),
      minAppVersion: minV,
    });
    const changes = commitConfig(db, me, next);
    if (changes.length) founderAudit(db, me, 'config_changed', `sürüm ${getConfig(db).version}`, changes.join(' · '));
  });
  revalidatePath('/kurucu/sistem');
  go('/kurucu/sistem', 'saved');
}

export async function alertPrefsAction(fd: FormData) {
  const me = await requireFounder();
  await write((db) => {
    const cur = getConfig(db);
    const next = normalizeConfig({ ...cur, alertPrefs: Object.fromEntries(Object.keys(ALERT_LABEL).map((k) => [k, fd.get(`al_${k}`) === 'on'])) as Record<AlertKind, boolean> });
    const changes = commitConfig(db, me, next);
    if (changes.length) founderAudit(db, me, 'alert_prefs', 'uyarı tercihleri', changes.join(' · '));
  });
  go('/kurucu/uyarilar', 'saved');
}

export async function configRollbackAction(fd: FormData) {
  const me = await requireFounder();
  await sudoOr('/kurucu/sistem');
  const v = Number(fd.get('version'));
  await write((db) => {
    const target = db.configHistory.find((c) => c.version === v);
    if (!target) return;
    const changes = commitConfig(db, me, normalizeConfig(target));
    founderAudit(db, me, 'config_rollback', `sürüm ${v}'e geri dönüldü`, changes.join(' · '));
  });
  go('/kurucu/sistem', 'reverted');
}

/** Günlük anlık görüntüden geri yükleme. Mevcut oturumlar, kurucu hesabı ve sunucu tuzu korunur; önceki durum yeni bir anlık görüntü olarak saklanır. */
export async function restoreSnapshotAction(fd: FormData) {
  const me = await requireFounder();
  await sudoOr('/kurucu/sistem#yedek');
  const day = String(fd.get('day') ?? '');
  if (fd.get('confirm') !== `GERİ YÜKLE ${day}`) go('/kurucu/sistem#yedek', 'confirm');
  const snap = await readSnapshot(day);
  if (!snap) go('/kurucu/sistem', 'notfound');
  await write(async (db) => {
    await saveRestorePoint(db); // mevcut durum “geri-alma” yuvasına saklanır
    const keep = { sessions: db.sessions, secrets: db.secrets, security: db.security, audit: db.audit };
    const founder = db.users.find((u) => u.id === me.id);
    Object.assign(db, snap, keep);
    if (founder && !db.users.some((u) => u.id === founder.id)) db.users.push(founder);
    founderAudit(db, me, 'snapshot_restored', day);
  });
  go('/kurucu/sistem', 'restored');
}

/* ───────────── Kullanıcı ve oturum yönetimi ───────────── */
export async function userStatusAction(fd: FormData) {
  const me = await requireFounder();
  const uid = id.parse(fd.get('id'));
  const op = z.enum(['suspend', 'activate']).parse(fd.get('op'));
  const back = `/kurucu/kullanicilar/${uid}`;
  const r = await write((db) => {
    const u = db.users.find((x) => x.id === uid);
    if (!u) return 'notfound';
    if (isFounder(u) || u.id === me.id) return 'founder';
    if (op === 'suspend') {
      u.disabledAt = new Date().toISOString();
      db.sessions = db.sessions.filter((s) => s.userId !== uid);
    } else delete u.disabledAt;
    founderAudit(db, me, op, `kullanıcı #${u.seq ?? '—'}`, cleanText(fd.get('reason'), 200) || undefined);
    return 'saved';
  });
  revalidatePath('/kurucu/kullanicilar');
  go(back, r);
}

export async function userDeleteAction(fd: FormData) {
  const me = await requireFounder();
  const uid = id.parse(fd.get('id'));
  const back = `/kurucu/kullanicilar/${uid}`;
  await sudoOr(back);
  const r = await write((db) => {
    const u = db.users.find((x) => x.id === uid);
    if (!u) return 'notfound';
    if (isFounder(u) || u.id === me.id) return 'founder';
    if (String(fd.get('confirm') ?? '').trim().toLowerCase() !== u.email) return 'confirm';
    db.users = db.users.filter((x) => x.id !== uid);
    db.sessions = db.sessions.filter((s) => s.userId !== uid);
    db.vehicles = db.vehicles.filter((v) => v.userId !== uid);
    db.routes = db.routes.filter((x) => x.userId !== uid);
    db.fleet = db.fleet.filter((f) => f.userId !== uid);
    db.leads = db.leads.filter((l) => l.email !== u.email);
    purgeUserData(db, uid, u.email);
    for (const x of db.reservations) if (x.userId === uid) x.userId = null;
    founderAudit(db, me, 'user_deleted', `kullanıcı #${u.seq ?? '—'}`, 'KVKK silme');
    return 'deleted';
  });
  if (r === 'deleted') go('/kurucu/kullanicilar', 'deleted');
  go(back, r);
}

/** Oturum sonlandırma: tek oturum (kendi veya bir kullanıcının) ya da kurucunun diğer tüm oturumları. */
export async function sessionRevokeAction(fd: FormData) {
  const me = await requireFounder();
  const back = String(fd.get('back') ?? '/kurucu/guvenlik');
  const sid = String(fd.get('sid') ?? '');
  const mine = await currentSessionId();
  const r = await write((db) => {
    if (sid === 'others') {
      const n = db.sessions.filter((s) => s.userId === me.id && s.id !== mine).length;
      db.sessions = db.sessions.filter((s) => !(s.userId === me.id && s.id !== mine));
      recordSecurity(db, { type: 'session_revoked', userId: me.id, detail: `kurucunun diğer ${n} oturumu kapatıldı` });
      founderAudit(db, me, 'sessions_revoked', 'kendi diğer oturumları', `${n} oturum`);
      return 'ok';
    }
    if (sid === mine) return 'self';
    const s = db.sessions.find((x) => x.id === sid);
    if (!s) return 'notfound';
    db.sessions = db.sessions.filter((x) => x.id !== sid);
    const u = db.users.find((x) => x.id === s.userId);
    recordSecurity(db, { type: 'session_revoked', userId: s.userId, detail: s.agent });
    founderAudit(db, me, 'session_revoked', u ? `kullanıcı #${u.seq ?? '—'}` : 'oturum', s.agent);
    return 'ok';
  });
  revalidatePath('/kurucu', 'layout');
  go(safeNext(back), r);
}

/** Zamanı gelmiş duyuruları elle yayınla (sayfa yenilemesi de yapar). */
export async function publishDueAction() {
  await requireFounder();
  await write((db) => void publishDue(db));
  go('/kurucu/duyurular', 'ok');
}
