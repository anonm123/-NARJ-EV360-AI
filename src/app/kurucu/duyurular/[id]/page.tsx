import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Megaphone } from 'lucide-react';
import { announcementCancelAction, announcementSendAction } from '@/app/actions/founder';
import { ANN_KIND, ANN_STATUS, ANN_TONE, audienceLabel } from '@/components/founder/ann';
import { Badge, btnDanger, btnPrimary, Field, Flash, fmtDT, fmtN, inputCls, Kpi, Note, PageHead, Panel } from '@/components/founder/ui';
import { loadDb } from '@/lib/server/founder-data';
import { eligible } from '@/lib/server/tickets';

export const metadata = { title: 'Duyuru' };

export default async function AnnouncementDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const d = await loadDb((db) => {
    const a = db.announcements.find((x) => x.id === id);
    if (!a) return null;
    return { a, reach: db.users.filter((u) => eligible(u, a)).length };
  });
  if (!d) notFound();
  const { a, reach } = d;
  const critical = a.audience.type === 'all' || a.commercial;
  return (
    <div className="grid gap-5">
      <Link href="/kurucu/duyurular" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" aria-hidden /> Duyurular</Link>
      <PageHead title={a.title} subtitle={`${ANN_KIND[a.kind]} · ${audienceLabel(a.audience)} · ${a.createdBy}`} actions={<Badge tone={ANN_TONE[a.status]}>{ANN_STATUS[a.status]}</Badge>} />
      <Flash m={m} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Önizleme — kullanıcının göreceği">
          <article className="rounded-2xl border border-line bg-surface-2 p-4">
            <p className="mb-1 flex items-center gap-2 text-xs text-subtle"><Megaphone className="size-3.5" aria-hidden /> NARJ · {ANN_KIND[a.kind]}</p>
            <h2 className="font-semibold">{a.title}</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm">{a.body}</p>
          </article>
        </Panel>
        {a.status === 'gonderildi' ? (
          <Panel title="Teslim ve okunma">
            <div className="grid grid-cols-2 gap-3">
              <Kpi label="Teslim edilen" value={fmtN(a.deliveredTo.length)} sub={fmtDT(a.sentAt)} />
              <Kpi label="Okuyan" value={fmtN(a.readBy.length)} sub={a.deliveredTo.length ? `%${Math.round((a.readBy.length / a.deliveredTo.length) * 100)}` : '—'} />
            </div>
            <p className="mt-3 text-xs text-subtle">“Okuyan”: duyuruyu uygulama içi gelen kutusunda açan kullanıcı sayısı (kişi başına bir kez).</p>
          </Panel>
        ) : a.status === 'taslak' ? (
          <Panel title="Onayla ve gönder">
            <p className="mb-3 text-sm">Şu an bu duyuruyu alacak kullanıcı: <strong>{fmtN(reach)}</strong>{a.scheduledAt && <> · planlanan yayın: <strong>{fmtDT(a.scheduledAt)}</strong></>}</p>
            {a.commercial && <Note tone="warn">Kampanya (ticari ileti): yalnızca açık izin veren kullanıcılara gider (6563 sayılı Kanun).</Note>}
            {critical && <p className="my-2 text-xs text-subtle">Bu gönderim yeniden doğrulama (2FA kodu) ister.</p>}
            <form action={announcementSendAction} className="mt-3 grid gap-3">
              <input type="hidden" name="id" value={a.id} />
              <Field label="Onay için büyük harfle GÖNDER yazın"><input name="confirm" autoComplete="off" required className={inputCls} /></Field>
              <button className={`${btnPrimary} justify-self-start`} disabled={reach === 0}>{a.scheduledAt ? 'Zamanla' : 'Gönder'}</button>
            </form>
            <form action={announcementCancelAction} className="mt-4"><input type="hidden" name="id" value={a.id} /><button className={btnDanger}>Taslağı iptal et</button></form>
          </Panel>
        ) : a.status === 'zamanlandi' ? (
          <Panel title="Zamanlandı">
            <p className="text-sm">Yayın zamanı: <strong>{fmtDT(a.scheduledAt)}</strong>. Zamanı geldiğinde ilk panel/uygulama isteğinde yayınlanır (ek zamanlayıcı servisi kullanılmaz).</p>
            <form action={announcementCancelAction} className="mt-4"><input type="hidden" name="id" value={a.id} /><button className={btnDanger}>Zamanlamayı iptal et</button></form>
          </Panel>
        ) : <Panel title="İptal edildi"><p className="text-sm text-muted">Bu duyuru gönderilmedi.</p></Panel>}
      </div>
    </div>
  );
}
