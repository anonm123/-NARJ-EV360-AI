/** Kullanıcı iletişim talepleri: kategoriler, öncelik kuralları, metin temizleme (saf işlevler). */
import type { CrmCategory, Ticket, TicketCategory } from '@/lib/server/db';

export const TICKET_CATEGORIES: { id: TicketCategory; label: string; hint: string; crm?: CrmCategory }[] = [
  { id: 'kurucu', label: 'Kurucuya ulaş', hint: 'Doğrudan kurucuya iletilir.' },
  { id: 'oneri', label: 'Öneri gönder', hint: 'Uygulamayı nasıl daha iyi yapabiliriz?' },
  { id: 'hata', label: 'Hata bildir', hint: 'Ne yaptınız, ne oldu, ne bekliyordunuz?' },
  { id: 'sikayet', label: 'Şikâyet oluştur', hint: 'Yaşadığınız sorunu anlatın.' },
  { id: 'bilgi', label: 'Bilgi talep et', hint: 'Merak ettiğiniz konuyu yazın.' },
  { id: 'destek', label: 'Destek talebi', hint: 'Hesap, uygulama veya kullanım desteği.' },
  { id: 'ozellik', label: 'Yeni özellik öner', hint: 'Hangi özelliğe ihtiyacınız var?' },
  { id: 'isbirligi', label: 'İş birliği başvurusu', hint: 'Şirketiniz ve teklifiniz.', crm: 'isortagi' },
  { id: 'yatirimci', label: 'Yatırımcı iletişimi', hint: 'Fon/kurum adı ve ilgi alanınız.', crm: 'yatirimci' },
  { id: 'operator', label: 'Operatör başvurusu', hint: 'Şarj ağınız ve entegrasyon talebiniz.', crm: 'operator' },
];
export const CATEGORY_LABEL = Object.fromEntries(TICKET_CATEGORIES.map((c) => [c.id, c.label])) as Record<TicketCategory, string>;
export const isCategory = (v: unknown): v is TicketCategory => TICKET_CATEGORIES.some((c) => c.id === v);

export const PRIORITY_LABEL: Record<Ticket['priority'], string> = { dusuk: 'Düşük', normal: 'Normal', yuksek: 'Yüksek', kritik: 'Kritik' };
export const STATUS_LABEL: Record<Ticket['status'], string> = { acik: 'Açık', beklemede: 'Beklemede', cozuldu: 'Çözüldü' };

const CRITICAL = /(çöktü|çöküyor|çökme|coktu|cokuyor|kilitlen|açılmıyor|acilmiyor|giriş yapamıyorum|giris yapamiyorum|hesabım çalın|hesabim calin|güvenlik açığı|guvenlik acigi|veri sızıntı|veri sizinti|izinsiz|dolandırıc|dolandiric|para çekil|ücret kesil|ucret kesil)/i;
const HIGH = /(hata|çalışmıyor|calismiyor|yanlış|yanlis|bozuk|donuyor|silinmiyor|şikayet|şikâyet|sikayet)/i;

/** Otomatik öncelik: kategori + anahtar kelime. Kurucu panelden değiştirebilir. */
export function priorityFor(category: TicketCategory, text: string): Ticket['priority'] {
  if (CRITICAL.test(text)) return 'kritik';
  if (category === 'hata' || category === 'sikayet') return HIGH.test(text) ? 'yuksek' : 'normal';
  if (category === 'yatirimci' || category === 'operator' || category === 'isbirligi' || category === 'kurucu') return 'yuksek';
  if (category === 'oneri' || category === 'ozellik' || category === 'bilgi') return 'dusuk';
  return 'normal';
}

/** Düz metin: kontrol karakterleri temizlenir, satır sonları korunur, uzunluk sınırlanır. HTML olarak hiçbir yerde işlenmez. */
export function cleanText(s: unknown, max: number): string {
  if (typeof s !== 'string') return '';
  return s.normalize('NFKC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, max);
}

export const TICKET_LIMITS = { subject: 120, body: 4000, reply: 4000, maxMessages: 100 } as const;

/** Talep sıralaması: önce okunmamış, sonra öncelik, sonra en yeni. */
const PRI = { kritik: 0, yuksek: 1, normal: 2, dusuk: 3 } as const;
export function sortInbox<T extends Pick<Ticket, 'readAt' | 'priority' | 'updatedAt' | 'status'>>(list: T[]): T[] {
  return [...list].sort((a, b) => Number(a.status === 'cozuldu') - Number(b.status === 'cozuldu') || Number(!!a.readAt) - Number(!!b.readAt) || PRI[a.priority] - PRI[b.priority] || b.updatedAt.localeCompare(a.updatedAt));
}

export function filterTickets<T extends Ticket>(list: T[], f: { q?: string; status?: string; category?: string; priority?: string; unread?: string }): T[] {
  const q = (f.q ?? '').trim().toLocaleLowerCase('tr');
  return list.filter((t) => {
    if (f.status && f.status !== 'all' && t.status !== f.status) return false;
    if (f.category && f.category !== 'all' && t.category !== f.category) return false;
    if (f.priority && f.priority !== 'all' && t.priority !== f.priority) return false;
    if (f.unread === '1' && t.readAt) return false;
    if (q && ![t.subject, t.name ?? '', t.email ?? '', t.company ?? '', `#${t.no}`, ...t.messages.map((m) => m.body)].some((x) => x.toLocaleLowerCase('tr').includes(q))) return false;
    return true;
  });
}
