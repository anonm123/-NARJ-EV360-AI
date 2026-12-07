import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { crmDeleteAction, crmHistoryAction, crmUpdateAction } from '@/app/actions/founder';
import { CRM_CAT_LABEL, CRM_STATUS_LABEL, CrmFields } from '@/components/founder/crm-fields';
import { CRM_STATUS_TONE } from '@/components/founder/tones';
import { Badge, btnDanger, btnOutline, btnPrimary, Field, Flash, fmtDT, inputCls, Note, PageHead, Panel } from '@/components/founder/ui';
import { open, encryptionConfigured } from '@/lib/server/crypto-field';
import { loadDb } from '@/lib/server/founder-data';

export const metadata = { title: 'CRM kaydı' };
const H_LABEL = { gorusme: 'Görüşme', eposta: 'E-posta', not: 'Not', durum: 'Durum' } as const;

export default async function CrmDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const c = await loadDb((db) => db.crm.find((x) => x.id === id) ?? null);
  if (!c) notFound();
  const notesPlain = open(c.notes);
  return (
    <div className="grid gap-5">
      <Link href="/kurucu/crm" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" aria-hidden /> CRM</Link>
      <PageHead title={c.company} subtitle={`${CRM_CAT_LABEL[c.category]} · oluşturuldu ${fmtDT(c.createdAt, false)}`} actions={<Badge tone={CRM_STATUS_TONE[c.status]}>{CRM_STATUS_LABEL[c.status]}</Badge>} />
      <Flash m={m} />
      {!encryptionConfigured() && <Note tone="warn">NARJ_DATA_KEY tanımlı değil: özel notlar şifrelenmeden saklanıyor.</Note>}
      {c.ticketId && <Link className="text-sm text-neon hover:underline" href={`/kurucu/gelen-kutusu/${c.ticketId}`}>Kaynak mesajı aç →</Link>}
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Panel title="Bilgiler">
          <form action={crmUpdateAction} className="grid gap-3">
            <input type="hidden" name="id" value={c.id} />
            <CrmFields c={{ ...c, notesPlain }} />
            <button className={`${btnPrimary} justify-self-start`}>Kaydet</button>
          </form>
        </Panel>
        <div className="grid content-start gap-5">
          <Panel title="Görüşme geçmişi">
            <form action={crmHistoryAction} className="mb-4 grid gap-2">
              <input type="hidden" name="id" value={c.id} />
              <Field label="Tür"><select name="type" className={inputCls}><option value="gorusme">Görüşme</option><option value="eposta">E-posta</option><option value="not">Not</option></select></Field>
              <Field label="Kayıt"><textarea name="text" required minLength={2} maxLength={2000} rows={3} className={`${inputCls} py-2`} /></Field>
              <button className={`${btnOutline} justify-self-start`}>Ekle</button>
            </form>
            <ol className="grid gap-2 text-sm">
              {[...c.history].reverse().map((h) => (
                <li key={h.id} className="rounded-xl border border-line px-3 py-2"><p className="text-xs text-subtle">{fmtDT(h.at)} · {H_LABEL[h.type]}</p><p className="whitespace-pre-wrap break-words">{h.text}</p></li>
              ))}
            </ol>
          </Panel>
          <Panel title="Sil">
            <form action={crmDeleteAction}><input type="hidden" name="id" value={c.id} /><button className={btnDanger}>Kaydı kalıcı sil</button></form>
            <p className="mt-2 text-xs text-subtle">Yeniden doğrulama ister; denetim kaydına yazılır.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
