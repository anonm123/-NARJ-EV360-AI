import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PanelHeader } from '@/components/panel/panel-shell';
import { fmtDate } from '@/components/panel/admin-ui';
import { ReplyForm } from '@/components/support/reply-form';
import { Card } from '@/components/ui/card';
import { replyTicketAction } from '@/app/actions/support';
import { requireUser } from '@/lib/server/auth';
import { read } from '@/lib/server/db';
import { markInboxRead } from '@/lib/server/tickets';
import { CATEGORY_LABEL, STATUS_LABEL } from '@/lib/founder/tickets-core';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const t = await read((db) => db.tickets.find((x) => x.id === id && x.userId === user.id) ?? null);
  if (!t) notFound();
  if (t.userUnread) await markInboxRead(user.id, { tickets: [t.id] });
  return (
    <>
      <Link href="/panel/mesajlar" className="mb-4 inline-flex min-h-11 items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" aria-hidden /> Mesajlarım</Link>
      <PanelHeader title={`#${t.no} · ${t.subject}`} description={`${CATEGORY_LABEL[t.category]} · ${STATUS_LABEL[t.status]} · ${fmtDate(t.createdAt, true)}`} />
      <Card className="p-5">
        <ol className="space-y-4">
          {t.messages.map((m) => (
            <li key={m.id} className={cn('max-w-[85%] rounded-2xl border p-4', m.from === 'founder' ? 'border-neon/30 bg-neon/5' : 'ml-auto border-line bg-surface-2')}>
              <p className="text-xs font-semibold text-subtle">{m.from === 'founder' ? 'NARJ Kurucu' : 'Siz'} · {fmtDate(m.at, true)}</p>
              <p className="mt-1 whitespace-pre-line text-sm">{m.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 border-t border-line pt-5"><ReplyForm id={t.id} action={replyTicketAction} /></div>
      </Card>
    </>
  );
}
