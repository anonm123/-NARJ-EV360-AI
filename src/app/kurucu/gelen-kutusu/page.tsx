import Link from 'next/link';
import { Download } from 'lucide-react';
import { Badge, btnOutline, Empty, fmtN, ago, inputCls, PageHead, Panel, Flash } from '@/components/founder/ui';
import { CATEGORY_LABEL, filterTickets, PRIORITY_LABEL, sortInbox, STATUS_LABEL, TICKET_CATEGORIES } from '@/lib/founder/tickets-core';
import { PRIO_TONE, STATUS_TONE } from '@/components/founder/tones';
import { loadDb } from '@/lib/server/founder-data';
import { cn } from '@/lib/utils';

export const metadata = { title: 'Gelen kutusu' };
type SP = { q?: string; status?: string; category?: string; priority?: string; unread?: string; m?: string };

export default async function Inbox({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { rows, total, unread, leads7, leadsTotal } = await loadDb((db) => {
    const list = sortInbox(filterTickets(db.tickets, sp));
    const seq = new Map(db.users.map((u) => [u.id, { seq: u.seq, name: u.name }]));
    return {
      total: db.tickets.length,
      leadsTotal: db.leads.length,
      leads7: db.leads.filter((l) => Date.now() - new Date(l.createdAt).getTime() < 7 * 864e5).length,
      unread: db.tickets.filter((t) => !t.readAt).length,
      rows: list.slice(0, 200).map((t) => ({ id: t.id, no: t.no, category: t.category, subject: t.subject, priority: t.priority, status: t.status, readAt: t.readAt, repliedAt: t.repliedAt, updatedAt: t.updatedAt, source: t.source, count: t.messages.length, sender: t.userId ? `${seq.get(t.userId)?.name ?? 'Silinmiş kullanıcı'} · #${seq.get(t.userId)?.seq ?? '—'}` : `${t.name ?? 'Ziyaretçi'} (giriş yapmamış)`, preview: t.messages[t.messages.length - 1]?.body.slice(0, 140) ?? '' })),
    };
  });
  return (
    <div className="grid gap-5">
      <PageHead title="Gelen kutusu" subtitle={`${fmtN(total)} talep · ${fmtN(unread)} okunmamış. Kullanıcıların uygulama ve web sitesinden gönderdiği tüm mesajlar.`} actions={<a className={btnOutline} href="/api/kurucu/export?type=tickets"><Download className="size-4" aria-hidden /> CSV</a>} />
      <Flash m={sp.m} />
      {leadsTotal > 0 && (
        <Link href="/kurucu/crm?tab=erken" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neon/30 bg-neon/5 px-4 py-3 text-sm hover:border-neon/60" data-testid="leads-banner">
          <span><strong>Erken erişim formu:</strong> {fmtN(leadsTotal)} başvuru{leads7 > 0 ? ` · son 7 günde ${fmtN(leads7)} yeni` : ''}. {"Ana sayfadaki ve İletişim sayfasındaki “Erken erişim” formu buraya değil CRM’e kaydedilir."}</span>
          <span className="font-semibold text-neon">CRM → Erken erişim →</span>
        </Link>
      )}
      <Panel>
        <form className="grid gap-3 md:grid-cols-6" role="search">
          <input name="q" defaultValue={sp.q} placeholder="Konu, metin, talep no…" aria-label="Ara" className={cn(inputCls, 'md:col-span-2')} />
          <select name="category" defaultValue={sp.category ?? ''} aria-label="Kategori" className={inputCls}><option value="">Tüm kategoriler</option>{TICKET_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
          <select name="status" defaultValue={sp.status ?? ''} aria-label="Durum" className={inputCls}><option value="">Tüm durumlar</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select name="priority" defaultValue={sp.priority ?? ''} aria-label="Öncelik" className={inputCls}><option value="">Tüm öncelikler</option>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="unread" value="1" defaultChecked={sp.unread === '1'} className="size-4 accent-[var(--color-neon)]" /> Okunmamış</label>
            <button className={btnOutline}>Filtrele</button>
          </div>
        </form>
      </Panel>
      <Panel pad={false}>
        {rows.length === 0 ? <div className="p-5"><Empty>{total === 0 ? 'Henüz mesaj yok. Kullanıcılar İletişim sayfasından veya mobil uygulamadan yazdığında burada görünür.' : 'Filtreyle eşleşen mesaj yok.'}</Empty></div> : (
          <ul className="divide-y divide-line">
            {rows.map((t) => (
              <li key={t.id}>
                <Link href={`/kurucu/gelen-kutusu/${t.id}`} className={cn('grid gap-1 px-4 py-3 hover:bg-surface-2 md:px-5', !t.readAt && 'bg-neon/5')}>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {!t.readAt && <span className="size-2 rounded-full bg-neon" aria-label="okunmamış" />}
                    <span className="font-mono text-subtle">#{t.no}</span>
                    <Badge>{CATEGORY_LABEL[t.category]}</Badge>
                    <Badge tone={PRIO_TONE[t.priority]}>{PRIORITY_LABEL[t.priority]}</Badge>
                    <Badge tone={STATUS_TONE[t.status]}>{STATUS_LABEL[t.status]}</Badge>
                    {t.repliedAt && <Badge tone="ok">Yanıtlandı</Badge>}
                    <span className="ml-auto text-subtle">{ago(t.updatedAt)} · {t.source}</span>
                  </div>
                  <p className={cn('truncate', !t.readAt && 'font-semibold')}>{t.subject}</p>
                  <p className="truncate text-sm text-muted">{t.sender} — {t.preview}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
