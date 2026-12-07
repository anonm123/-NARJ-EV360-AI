import type { Announcement } from '@/lib/server/db';
export const ANN_KIND: Record<Announcement['kind'], string> = { genel: 'Genel duyuru', bakim: 'Bakım bildirimi', ozellik: 'Yeni özellik', kampanya: 'Kampanya (ticari ileti)' };
export const ANN_STATUS: Record<Announcement['status'], string> = { taslak: 'Taslak', zamanlandi: 'Zamanlandı', gonderildi: 'Gönderildi', iptal: 'İptal' };
export const ANN_TONE = { taslak: 'muted', zamanlandi: 'warn', gonderildi: 'ok', iptal: 'danger' } as const;
export function audienceLabel(a: Announcement['audience']) {
  if (a.type === 'all') return 'Tüm kullanıcılar';
  if (a.type === 'role') return ({ driver: 'Sürücüler', fleet: 'Filo hesapları', operator: 'Operatör hesapları', admin: 'Yöneticiler' } as const)[a.role];
  return `${a.userIds.length} seçili kullanıcı`;
}
