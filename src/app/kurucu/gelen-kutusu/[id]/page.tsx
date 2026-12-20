import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Mail } from 'lucide-react';
import { founderReplyAction, ticketDeleteAction, ticketUpdateAction } from '@/app/actions/founder';
import { ReplyForm } from '@/components/support/reply-form';
import { ResetLinkButton } from '@/components/founder/reset-link';
import { Badge, btnDanger, btnOutline, Field, Flash, fmtDT, inputCls, Note, PageHead, Panel } from '@/components/founder/ui';
import { PRIO_TONE, STATUS_TONE } from '@/components/founder/tones';
import { CATEGORY_LABEL, PRIORITY_LABEL, STATUS_LABEL } from '@/lib/founder/tickets-core';
import { read, write } from '@/lib/server/db';
import { requireFounder } from '@/lib/server/founder';
import { cn } from '@/lib/utils';

export const metadata = { title: 'Mesaj' };

export default async function TicketPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  await requireFounder();
  const { id } = await params;
  const { m } = await searchParams;
  // Açılış = okundu bilgisi (yalnızca kurucu tarafı; kullanıcıya “okundu” bildirimi gönderilmez)
  await write((db) => {
    const t = db.tickets.find((x) => x.id === id);
    if (t && !t.readAt) t.readAt = new Date().toISOString();
  });
  const data = await read((db) => {
    const t = db.tickets.find((x) => x.id === id);
    if (!t) return null;
    const u = t.userId ? db.users.find((x) => x.id === t.userId) : undefined;
    const history = t.userId ? db.tickets.filter((x) => x.userId === t.userId && x.id !== t.id).map((x) => ({ id: x.id, no: x.no, subject: x.subject, status: x.status, createdAt: x.createdAt })) : [];
    const ru = t.resetFor ? db.users.find((x) => x.id === t.resetFor) : undefined;
    const resetUser = ru ? { id: ru.id, seq: ru.seq, name: ru.name, founder: !!ru.founderAt } : null;
    return { resetUser, t, u: u ? { id: u.id, seq: u.seq, name: u.name, role: u.role, createdAt: u.createdAt, disabledAt: u.disabledAt } : null, history };
  });
  if (!data) notFound();
  const { t, u, history, resetUser } = data;
  return (
    <div className="grid gap-5">
      <Link href="/kurucu/gelen-kutusu" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" aria-hidden /> Gelen kutusu</Link>
      <PageHead title={`#${t.no} · ${t.subject}`} subtitle={`${CATEGORY_LABEL[t.category]} · ${t.source === 'mobil' ? 'Mobil uygulama' : 'Web'} · ${fmtDT(t.createdAt)}`} />
      <Flash m={m} />
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="grid content-start gap-5">
          <Panel title="Yazışma">
            <ol className="grid gap-3">
              {t.messages.map((msg) => (
                <li key={msg.id} className={cn('max-w-[90%] rounded-2xl border px-4 py-3', msg.from === 'founder' ? 'justify-self-end border-neon/30 bg-neon/10' : 'border-line bg-surface-2')}>
                  <p className="mb-1 text-xs text-subtle">{msg.from === 'founder' ? 'NARJ Kurucu' : u?.name ?? t.name ?? 'Kullanıcı'} · {fmtDT(msg.at)}</p>
                  <p className="whitespace-pre-wrap break-words text-sm">{msg.body}</p>
                </li>
              ))}
            </ol>
          </Panel>
          <Panel title="Yanıtla">
            {t.userId ? (
              <ReplyForm id={t.id} action={founderReplyAction} label="Yanıt kullanıcının uygulama içi gelen kutusuna gider" extra={
                <Field label="Yanıttan sonra durum"><select name="status" defaultValue="beklemede" className={inputCls}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              } />
            ) : t.email ? (
              <div className="grid gap-3">
                <Note>Bu mesaj giriş yapılmadan gönderildi; uygulama içi yanıt verilemez. Yanıtı kendi e-posta istemcinizden gönderin (otomatik gönderim yapılmaz).</Note>
                <a className={cn(btnOutline, 'justify-self-start')} href={`mailto:${t.email}?subject=${encodeURIComponent(`NARJ — #${t.no} ${t.subject}`)}`}><Mail className="size-4" aria-hidden /> E-posta ile yanıtla</a>
              </div>
            ) : <Note tone="warn">İletişim bilgisi yok; yanıt verilemez.</Note>}
          </Panel>
        </div>
        <div className="grid content-start gap-5">
          {resetUser && (
            <Panel title="Parola sıfırlama">
              <p className="mb-3 text-sm text-muted">Hesap: <Link className="text-neon hover:underline" href={`/kurucu/kullanicilar/${resetUser.id}`}>{resetUser.name} · #{resetUser.seq ?? '—'}</Link>. E-posta doğrulanmadı: bağlantıyı yalnızca hesaptaki adrese ({t.email}) gönderin.</p>
              {resetUser.founder ? <Note tone="warn">Kurucu hesabı bağlantıyla sıfırlanamaz.</Note> : <ResetLinkButton userId={resetUser.id} back={`/kurucu/gelen-kutusu/${t.id}`} />}
            </Panel>
          )}
          <Panel title="Durum">
            <div className="mb-3 flex flex-wrap gap-2"><Badge tone={STATUS_TONE[t.status]}>{STATUS_LABEL[t.status]}</Badge><Badge tone={PRIO_TONE[t.priority]}>{PRIORITY_LABEL[t.priority]}</Badge>{t.repliedAt && <Badge tone="ok">Yanıtlandı</Badge>}</div>
            <form action={ticketUpdateAction} className="grid gap-3">
              <input type="hidden" name="id" value={t.id} />
              <Field label="Durum"><select name="status" defaultValue={t.status} className={inputCls}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Öncelik"><select name="priority" defaultValue={t.priority} className={inputCls}>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="unread" value="1" className="size-4" /> Okunmadı olarak işaretle</label>
              <button className={btnOutline}>Kaydet</button>
            </form>
          </Panel>
          <Panel title="Gönderen">
            {u ? (
              <dl className="grid gap-1 text-sm">
                <div><dt className="inline text-muted">Kullanıcı: </dt><dd className="inline"><Link className="text-neon hover:underline" href={`/kurucu/kullanicilar/${u.id}`}>{u.name} · #{u.seq ?? '—'}</Link></dd></div>
                <div><dt className="inline text-muted">Rol: </dt><dd className="inline">{u.role}</dd></div>
                <div><dt className="inline text-muted">Kayıt: </dt><dd className="inline">{fmtDT(u.createdAt, false)}</dd></div>
                {u.disabledAt && <Badge tone="danger">Askıda</Badge>}
              </dl>
            ) : (
              <dl className="grid gap-1 text-sm">
                <div><dt className="inline text-muted">Ad: </dt><dd className="inline">{t.name ?? '—'}</dd></div>
                <div><dt className="inline text-muted">E-posta: </dt><dd className="inline break-all">{t.email ?? '—'}</dd></div>
                {t.company && <div><dt className="inline text-muted">Kurum: </dt><dd className="inline">{t.company}</dd></div>}
                <p className="mt-1 text-xs text-subtle">Giriş yapmamış ziyaretçi (e-posta doğrulanmadı).</p>
              </dl>
            )}
            {t.crmId && <Link className="mt-3 inline-block text-sm text-neon hover:underline" href={`/kurucu/crm/${t.crmId}`}>CRM kaydına git →</Link>}
          </Panel>
          {history.length > 0 && (
            <Panel title="Bu kullanıcının diğer talepleri">
              <ul className="grid gap-2 text-sm">{history.map((h) => <li key={h.id}><Link className="hover:text-neon" href={`/kurucu/gelen-kutusu/${h.id}`}>#{h.no} {h.subject}</Link> <span className="text-xs text-subtle">· {STATUS_LABEL[h.status]}</span></li>)}</ul>
            </Panel>
          )}
          <Panel title="Sil">
            <form action={ticketDeleteAction}><input type="hidden" name="id" value={t.id} /><button className={btnDanger}>Talebi kalıcı sil</button></form>
            <p className="mt-2 text-xs text-subtle">Kritik işlem: yeniden doğrulama ister, denetim kaydına yazılır.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
