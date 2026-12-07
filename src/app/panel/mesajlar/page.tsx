import Link from 'next/link';
import { Megaphone, MessageSquare, Plus } from 'lucide-react';
import { PanelHeader } from '@/components/panel/panel-shell';
import { fmtDate } from '@/components/panel/admin-ui';
import { Card } from '@/components/ui/card';
import { requireUser } from '@/lib/server/auth';
import { getInbox, markInboxRead } from '@/lib/server/tickets';
import { STATUS_LABEL } from '@/lib/founder/tickets-core';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const user = await requireUser();
  const inbox = await getInbox(user.id);
  const unreadAnn = inbox.announcements.filter((a) => !a.read).map((a) => a.id);
  if (unreadAnn.length) await markInboxRead(user.id, { announcements: unreadAnn }); // görüntülenen duyurular okundu sayılır
  return (
    <>
      <PanelHeader title="Mesajlarım" description="Kurucuya gönderdiğiniz mesajlar, yanıtlar ve NARJ duyuruları." />
      <div className="mb-6"><Link href="/iletisim#mesaj" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong px-5 text-sm font-semibold hover:border-neon/60"><Plus className="size-4" aria-hidden /> Yeni mesaj</Link></div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="p-0">
          <h2 className="flex items-center gap-2 border-b border-line px-5 py-4 font-display text-lg font-semibold"><MessageSquare className="size-5 text-neon" aria-hidden /> Taleplerim</h2>
          {inbox.tickets.length === 0 ? <p className="p-5 text-sm text-muted">Henüz mesaj göndermediniz.</p> : (
            <ul className="divide-y divide-line">
              {inbox.tickets.map((t) => (
                <li key={t.id}>
                  <Link href={`/panel/mesajlar/${t.id}`} className="flex min-h-16 items-center justify-between gap-3 px-5 py-3 hover:bg-white/[0.03]">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{t.unread && <span className="mr-2 inline-block size-2 rounded-full bg-neon align-middle" aria-label="Yeni yanıt" />}#{t.no} · {t.subject}</span>
                      <span className="block truncate text-xs text-muted">{t.categoryLabel} · {fmtDate(t.updatedAt, true)}</span>
                    </span>
                    <span className="shrink-0 rounded-full border border-line px-2.5 py-1 text-xs">{STATUS_LABEL[t.status]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-0">
          <h2 className="flex items-center gap-2 border-b border-line px-5 py-4 font-display text-lg font-semibold"><Megaphone className="size-5 text-neon" aria-hidden /> Duyurular</h2>
          {inbox.announcements.length === 0 ? <p className="p-5 text-sm text-muted">Duyuru yok.</p> : (
            <ul className="divide-y divide-line">
              {inbox.announcements.map((a) => (
                <li key={a.id} className="px-5 py-4">
                  <p className="text-sm font-semibold">{!a.read && <span className="mr-2 inline-block size-2 rounded-full bg-neon align-middle" aria-label="Yeni" />}{a.title}</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-muted">{a.body}</p>
                  <p className="mt-1 text-xs text-subtle">{fmtDate(a.sentAt, true)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
