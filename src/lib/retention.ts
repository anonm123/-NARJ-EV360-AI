/**
 * Saklama süreleri (gizlilik politikası Bölüm 11 ile birebir). Saf fonksiyon; her veri yazımında çağrılır,
 * böylece ayrı bir zamanlanmış işe gerek kalmadan süresi dolan kayıtlar silinir.
 */
export const LEAD_RETENTION_DAYS = 730; // erken erişim / iletişim formu: en fazla 24 ay

type Dated = { createdAt: string };
type Expiring = { expiresAt: string };

export function applyRetention<T extends { leads: Dated[]; sessions: Expiring[] }>(db: T, now = Date.now()): T {
  const leadCut = now - LEAD_RETENTION_DAYS * 864e5;
  db.leads = db.leads.filter((l) => new Date(l.createdAt).getTime() > leadCut);
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
  return db;
}
