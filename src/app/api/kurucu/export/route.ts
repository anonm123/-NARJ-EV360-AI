import { NextResponse, type NextRequest } from 'next/server';
import { adminNeedsMfa, getCurrentUser } from '@/lib/server/auth';
import { founderAudit, isFounder } from '@/lib/server/founder';
import { write } from '@/lib/server/db';
import { toCsv } from '@/lib/admin';
import { CATEGORY_LABEL, PRIORITY_LABEL, STATUS_LABEL } from '@/lib/founder/tickets-core';
import { lastDays, summarize } from '@/lib/founder/metrics-core';

export const dynamic = 'force-dynamic';
const TYPES = { users: 'kullanıcılar', tickets: 'mesajlar', crm: 'CRM', ledger: 'finans kayıtları', security: 'güvenlik olayları', analytics: 'analitik' } as const;

/** GET /api/kurucu/export?type=… — yalnızca kurucu (diğer herkese 404). Önbelleğe alınmaz; her dışa aktarma denetim kaydına yazılır. */
export async function GET(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me || !isFounder(me) || adminNeedsMfa(me)) return NextResponse.json({ error: 'Bulunamadı' }, { status: 404 });
  const type = req.nextUrl.searchParams.get('type') as keyof typeof TYPES | null;
  if (!type || !(type in TYPES)) return NextResponse.json({ error: `type=${Object.keys(TYPES).join('|')}` }, { status: 400 });
  const date = (d?: string) => (d ? new Date(d).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' }) : '');
  const r = Math.min(90, Math.max(1, Number(req.nextUrl.searchParams.get('r')) || 30));
  const csv = await write((db) => {
    founderAudit(db, me, 'export', TYPES[type]);
    switch (type) {
      case 'users': {
        const n = (arr: { userId: string | null }[], id: string) => arr.filter((x) => x.userId === id).length;
        return toCsv([['No', 'Ad', 'E-posta', 'Kurum', 'Rol', 'Durum', '2FA', 'Ticari ileti izni', 'Kayıt', 'Son giriş', 'Son etkinlik', 'Araç', 'Rota', 'Rezervasyon', 'Talep'],
          ...db.users.map((u) => [u.seq, u.name, u.email, u.company, u.role, u.disabledAt ? 'askıda' : 'aktif', u.mfaEnabledAt ? 'evet' : 'hayır', u.marketingConsentAt ? 'evet' : 'hayır', date(u.createdAt), date(u.lastLoginAt), date(u.lastSeenAt), n(db.vehicles, u.id), n(db.routes, u.id), n(db.reservations, u.id), n(db.tickets, u.id)])]);
      }
      case 'tickets':
        return toCsv([['No', 'Kategori', 'Konu', 'Öncelik', 'Durum', 'Kaynak', 'Gönderen', 'Mesaj sayısı', 'Oluşturma', 'Son güncelleme', 'Yanıtlandı'],
          ...db.tickets.map((t) => [t.no, CATEGORY_LABEL[t.category], t.subject, PRIORITY_LABEL[t.priority], STATUS_LABEL[t.status], t.source, t.userId ? `kullanıcı #${db.users.find((u) => u.id === t.userId)?.seq ?? '—'}` : t.email, t.messages.length, date(t.createdAt), date(t.updatedAt), date(t.repliedAt)])]);
      case 'crm':
        // Özel notlar dışa aktarılmaz (şifreli alan).
        return toCsv([['Firma', 'Yetkili', 'E-posta', 'Telefon', 'Kategori', 'Konu', 'Teklif', 'Durum', 'Takip', 'Oluşturma', 'Güncelleme'],
          ...db.crm.map((c) => [c.company, c.contactName, c.email, c.phone, c.category, c.subject, c.offer, c.status, c.followUpAt, date(c.createdAt), date(c.updatedAt)])]);
      case 'ledger':
        return toCsv([['Tarih', 'Tür', 'Kategori', 'Tutar (TL)', 'Not'], ...db.ledger.map((e) => [e.date, e.type, e.category, e.amountTry.toFixed(2), e.note])]);
      case 'security':
        return toCsv([['Zaman', 'Olay', 'Kim (maskeli)', 'Cihaz', 'Ağ özeti', 'Ayrıntı'], ...db.security.map((e) => [date(e.at), e.type, e.who, e.agent, e.ipHash?.slice(0, 8), e.detail])]);
      case 'analytics': {
        const days = lastDays(r);
        const s = summarize(db.metrics, days);
        const rows: (string | number)[][] = [['Gün', 'API isteği', 'Aktif kullanıcı']];
        for (const x of s.series) rows.push([x.day, x.requests, x.active]);
        rows.push([], ['Arama ifadesi', 'Sayı']);
        for (const [k, v] of Object.entries(s.searches).sort((a, b) => b[1] - a[1])) rows.push([k, v]);
        rows.push([], ['Sonuçsuz arama', 'Sayı']);
        for (const [k, v] of Object.entries(s.zero).sort((a, b) => b[1] - a[1])) rows.push([k, v]);
        return toCsv(rows);
      }
    }
  });
  return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="narj-${type}-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
