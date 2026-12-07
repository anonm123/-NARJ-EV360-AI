import 'server-only';
import { cleanText, isCategory, priorityFor, TICKET_CATEGORIES, TICKET_LIMITS, CATEGORY_LABEL } from '@/lib/founder/tickets-core';
import type { PublicUser } from './auth';
import { newId, write, type Announcement, type DB, type Ticket, type TicketCategory, type User } from './db';
import { maskEmail, pushAlert } from './founder';

export interface TicketInput {
  category?: unknown;
  subject?: unknown;
  body?: unknown;
  name?: unknown;
  email?: unknown;
  company?: unknown;
  consent?: unknown;
}
export type TicketResult = { ok: true; no: number; id: string } | { ok: false; errors: Record<string, string>; message?: string };

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;

/** Kullanıcı (veya giriş yapmamış ziyaretçi) talebi. İş birliği/yatırımcı/operatör başvuruları CRM'e otomatik eklenir. */
export async function createTicket(user: PublicUser | null, input: TicketInput, source: Ticket['source']): Promise<TicketResult> {
  const errors: Record<string, string> = {};
  const category = input.category;
  if (!isCategory(category)) errors.category = 'Bir konu seçin.';
  const subject = cleanText(input.subject, TICKET_LIMITS.subject);
  const body = cleanText(input.body, TICKET_LIMITS.body);
  if (subject.length < 3) errors.subject = 'Başlık en az 3 karakter olmalı.';
  if (body.length < 10) errors.body = 'Mesaj en az 10 karakter olmalı.';
  let name = '', email = '', company = '';
  if (!user) {
    name = cleanText(input.name, 80);
    email = cleanText(input.email, 160).toLowerCase();
    if (name.length < 2) errors.name = 'Adınızı yazın.';
    if (!EMAIL_RE.test(email)) errors.email = 'Geçerli bir e-posta adresi girin (yanıt bu adrese verilir).';
    if (input.consent !== true && input.consent !== 'on') errors.consent = 'KVKK aydınlatma metnini onaylamalısınız.';
  }
  company = cleanText(input.company, 120);
  const meta = TICKET_CATEGORIES.find((c) => c.id === category);
  if (meta?.crm && company.length < 2) errors.company = 'Şirket / kurum adını yazın.';
  if (Object.keys(errors).length) return { ok: false, errors };
  const cat = category as TicketCategory;

  return write((db) => {
    // Aynı kişiden 24 saatte en fazla 10 talep (kötüye kullanım sınırı)
    const since = Date.now() - 864e5;
    const mine = db.tickets.filter((t) => (user ? t.userId === user.id : t.email === email) && new Date(t.createdAt).getTime() > since).length;
    if (mine >= 10) return { ok: false as const, errors: {}, message: 'Bugün çok sayıda talep gönderdiniz. Lütfen mevcut talebinize yanıt bekleyin.' };
    db.counters.ticketSeq = Math.max(db.counters.ticketSeq, db.tickets.length) + 1;
    const now = new Date().toISOString();
    const t: Ticket = {
      id: newId('tkt'),
      no: db.counters.ticketSeq,
      userId: user?.id ?? null,
      ...(user ? {} : { name, email }),
      company: company || user?.company || undefined,
      category: cat,
      subject,
      priority: priorityFor(cat, `${subject} ${body}`),
      status: 'acik',
      messages: [{ id: newId('msg'), from: 'user', body, at: now }],
      source,
      createdAt: now,
      updatedAt: now,
    };
    if (meta?.crm) {
      const crmId = newId('crm');
      db.crm.push({
        id: crmId,
        company: t.company ?? '—',
        contactName: user?.name ?? name,
        email: user?.email ?? email,
        category: meta.crm,
        subject,
        status: 'yeni',
        history: [{ id: newId('h'), at: now, type: 'not', text: `${CATEGORY_LABEL[cat]} formu ile başvurdu (talep #${t.no}).` }],
        ticketId: t.id,
        createdAt: now,
        updatedAt: now,
      });
      t.crmId = crmId;
    }
    db.tickets.push(t);
    const kind = cat === 'yatirimci' ? 'yatirimci' : cat === 'operator' ? 'operator' : cat === 'isbirligi' ? 'isbirligi' : 'yeni_mesaj';
    pushAlert(db, kind, `#${t.no} ${CATEGORY_LABEL[cat]}: ${subject.slice(0, 60)}`, `${user ? user.name : name} · ${maskEmail(user?.email ?? email)}`, `/kurucu/gelen-kutusu/${t.id}`, t.priority === 'kritik' ? 'kritik' : t.priority === 'yuksek' ? 'uyari' : 'bilgi');
    return { ok: true as const, no: t.no, id: t.id };
  });
}

/* ───────────── Duyurular: hedef kitle ve zamanlanmış yayın ───────────── */

export function eligible(u: Pick<User, 'id' | 'role' | 'disabledAt' | 'marketingConsentAt'>, a: Announcement) {
  if (u.disabledAt) return false;
  if (a.commercial && !u.marketingConsentAt) return false; // ticari ileti izni olmayana kampanya gitmez
  if (a.audience.type === 'all') return true;
  if (a.audience.type === 'role') return u.role === a.audience.role;
  return a.audience.userIds.includes(u.id);
}

/** Zamanı gelen duyuruları yayınlar (zamanlayıcı yerine okuma sırasında; ek servis gerektirmez). */
export function publishDue(db: DB, now = Date.now()) {
  let n = 0;
  for (const a of db.announcements) {
    if (a.status === 'zamanlandi' && a.scheduledAt && new Date(a.scheduledAt).getTime() <= now) {
      a.status = 'gonderildi';
      a.sentAt = new Date(now).toISOString();
      a.deliveredTo = db.users.filter((u) => eligible(u, a)).map((u) => u.id);
      n++;
    }
  }
  return n;
}

/* ───────────── Kullanıcının uygulama içi gelen kutusu ───────────── */

export function inboxFor(db: DB, userId: string) {
  const tickets = db.tickets
    .filter((t) => t.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((t) => ({ id: t.id, no: t.no, category: t.category, categoryLabel: CATEGORY_LABEL[t.category], subject: t.subject, status: t.status, unread: !!t.userUnread, updatedAt: t.updatedAt, createdAt: t.createdAt, messages: t.messages.map((m) => ({ id: m.id, from: m.from, body: m.body, at: m.at })) }));
  const announcements = db.announcements
    .filter((a) => a.status === 'gonderildi' && a.deliveredTo.includes(userId))
    .sort((a, b) => (b.sentAt ?? '').localeCompare(a.sentAt ?? ''))
    .slice(0, 50)
    .map((a) => ({ id: a.id, kind: a.kind, title: a.title, body: a.body, sentAt: a.sentAt, read: a.readBy.includes(userId) }));
  const unread = tickets.filter((t) => t.unread).length + announcements.filter((a) => !a.read).length;
  return { tickets, announcements, unread };
}

export async function getInbox(userId: string) {
  return write((db) => {
    publishDue(db);
    return inboxFor(db, userId);
  });
}

export async function userReply(user: PublicUser, ticketId: string, bodyRaw: unknown): Promise<{ ok: boolean; message?: string }> {
  const body = cleanText(bodyRaw, TICKET_LIMITS.reply);
  if (body.length < 2) return { ok: false, message: 'Mesaj boş olamaz.' };
  return write((db) => {
    const t = db.tickets.find((x) => x.id === ticketId && x.userId === user.id);
    if (!t) return { ok: false, message: 'Talep bulunamadı.' };
    if (t.messages.length >= TICKET_LIMITS.maxMessages) return { ok: false, message: 'Bu talepte mesaj sınırına ulaşıldı. Lütfen yeni talep oluşturun.' };
    const now = new Date().toISOString();
    t.messages.push({ id: newId('msg'), from: 'user', body, at: now });
    t.updatedAt = now;
    delete t.readAt; // kurucu için yeniden okunmamış
    if (t.status === 'cozuldu') t.status = 'acik';
    pushAlert(db, 'yeni_mesaj', `#${t.no} yeni yanıt: ${t.subject.slice(0, 60)}`, user.name, `/kurucu/gelen-kutusu/${t.id}`);
    return { ok: true };
  });
}

export async function markInboxRead(userId: string, ids: { tickets?: unknown; announcements?: unknown }) {
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 200) : []);
  const tk = list(ids.tickets), an = list(ids.announcements);
  await write((db) => {
    for (const t of db.tickets) if (t.userId === userId && tk.includes(t.id)) t.userUnread = false;
    for (const a of db.announcements) if (an.includes(a.id) && a.deliveredTo.includes(userId) && !a.readBy.includes(userId)) a.readBy.push(userId);
  });
}

export async function setMarketingConsent(userId: string, on: boolean) {
  await write((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (!u) return;
    if (on) u.marketingConsentAt ??= new Date().toISOString();
    else delete u.marketingConsentAt;
  });
}
