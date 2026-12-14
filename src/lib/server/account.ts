import 'server-only';
import { keepsAnAdmin } from '@/lib/admin';
import { newId, write } from './db';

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
    if (u.role === 'admin' && !keepsAnAdmin(db.users, u.id, { remove: true })) return 'lastadmin' as const;
    const email = u.email;
    db.users = db.users.filter((x) => x.id !== u.id);
    db.sessions = db.sessions.filter((s) => s.userId !== u.id); // web + mobil tüm oturumlar
    db.vehicles = db.vehicles.filter((v) => v.userId !== u.id);
    db.routes = db.routes.filter((r) => r.userId !== u.id);
    db.fleet = db.fleet.filter((f) => f.userId !== u.id);
    db.leads = db.leads.filter((l) => l.email !== email);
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
