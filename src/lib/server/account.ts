import 'server-only';
import { keepsAnAdmin } from '@/lib/admin';
import { newId, write, type DB } from './db';

/** Bir kullanıcıya bağlı kişisel verileri tüm koleksiyonlardan siler veya anonimleştirir (KVKK m.7). */
export function purgeUserData(db: DB, userId: string, email: string) {
  const ticketIds = new Set(db.tickets.filter((t) => t.userId === userId || t.email === email).map((t) => t.id));
  db.tickets = db.tickets.filter((t) => !ticketIds.has(t.id));
  for (const c of db.crm) if (c.ticketId && ticketIds.has(c.ticketId)) { c.contactName = 'Silinmiş kullanıcı'; delete c.email; delete c.phone; c.ticketId = undefined; }
  for (const a of db.announcements) { a.deliveredTo = a.deliveredTo.filter((x) => x !== userId); a.readBy = a.readBy.filter((x) => x !== userId); if (a.audience.type === 'users') a.audience.userIds = a.audience.userIds.filter((x) => x !== userId); }
  for (const d of Object.values(db.metrics)) d.active = d.active.filter((x) => x !== userId);
  for (const e of db.security) if (e.userId === userId) { delete e.userId; e.who = 'silinmiş kullanıcı'; }
}

export const DELETE_CONFIRM_TEXT = 'HESABIMI SİL';

/**
 * Kullanıcının hesabını ve kişisel verilerini kalıcı olarak siler (KVKK md. 7 / Google Play hesap silme şartı).
 * Web paneli ve mobil API aynı işlevi kullanır. Rezervasyonlar muhasebe bütünlüğü için anonimleştirilir;
 * denetim kaydına kişisel veri yazılmaz.
 */
export async function deleteUserAccount(userId: string): Promise<'deleted' | 'lastadmin' | 'notfound'> {
  return write((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (!u) return 'notfound' as const;
    // Yalnızca SON aktif yöneticinin kendini silmesi engellenir. Sitede hiç yönetici yokken (ör. kurulum öncesi)
    // sıradan kullanıcıların silme hakkı engellenmemelidir (KVKK m.7).
    if (u.founderAt && !u.disabledAt) return 'lastadmin' as const; // kurucu hesabı kendini silemez (önce devir gerekir)
    if (u.role === 'admin' && !keepsAnAdmin(db.users, u.id, { remove: true })) return 'lastadmin' as const;
    const email = u.email;
    db.users = db.users.filter((x) => x.id !== u.id);
    db.sessions = db.sessions.filter((s) => s.userId !== u.id); // web + mobil tüm oturumlar
    db.vehicles = db.vehicles.filter((v) => v.userId !== u.id);
    db.routes = db.routes.filter((r) => r.userId !== u.id);
    db.fleet = db.fleet.filter((f) => f.userId !== u.id);
    db.leads = db.leads.filter((l) => l.email !== email);
    purgeUserData(db, u.id, email);
    for (const r of db.reservations) if (r.userId === u.id) r.userId = null;
    // Yönetici işlem kayıtlarında silinen kişinin e-postası tutulmaz (gizlilik politikası §13)
    for (const a of db.audit) {
      if (a.target === email) a.target = 'silinmiş kullanıcı';
      if (a.actorEmail === email) a.actorEmail = 'silinmiş kullanıcı';
    }
    db.audit.push({ id: newId('aud'), at: new Date().toISOString(), actorId: 'silinen-kullanici', actorEmail: '—', action: 'self_deleted', target: 'Kullanıcı kendi hesabını sildi' });
    return 'deleted' as const;
  });
}
