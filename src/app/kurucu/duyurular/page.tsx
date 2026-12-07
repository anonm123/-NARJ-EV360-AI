import Link from 'next/link';
import { announcementDraftAction } from '@/app/actions/founder';
import { ActionForm } from '@/components/founder/action-form';
import { ANN_KIND, ANN_STATUS, ANN_TONE, audienceLabel } from '@/components/founder/ann';
import { Badge, Empty, Field, Flash, fmtDT, fmtN, inputCls, Note, PageHead, Panel } from '@/components/founder/ui';
import { loadDb } from '@/lib/server/founder-data';

export const metadata = { title: 'Duyurular' };

export default async function Announcements({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const d = await loadDb((db) => ({
    list: [...db.announcements].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((a) => ({ id: a.id, title: a.title, kind: a.kind, status: a.status, audience: audienceLabel(a.audience), delivered: a.deliveredTo.length, read: a.readBy.length, sentAt: a.sentAt, scheduledAt: a.scheduledAt, createdAt: a.createdAt })),
    consent: db.users.filter((u) => u.marketingConsentAt && !u.disabledAt).length,
    users: db.users.filter((u) => !u.disabledAt).length,
  }));
  return (
    <div className="grid gap-5">
      <PageHead title="Duyurular ve bildirimler" subtitle="Uygulama içi gelen kutusuna (web Panel → Mesajlarım ve mobil uygulama) teslim edilir. Önce taslak oluşturulur, önizlenir, sonra onaylanır." />
      <Flash m={m} />
      <Note>Telefon bildirimi (push) ve e-posta gönderimi bağlı değil — bunlar ücretli/ek servis ve onayınızı gerektirir. Kampanya duyuruları yalnızca ticari ileti izni veren {fmtN(d.consent)} kullanıcıya (toplam {fmtN(d.users)} aktif) gider.</Note>
      <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
        <Panel title="Geçmiş" pad={false}>
          {d.list.length === 0 ? <div className="p-5"><Empty>Henüz duyuru yok.</Empty></div> : (
            <ul className="divide-y divide-line">
              {d.list.map((a) => (
                <li key={a.id}><Link href={`/kurucu/duyurular/${a.id}`} className="grid gap-1 px-4 py-3 hover:bg-surface-2 md:px-5">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{a.title}</span><Badge tone={ANN_TONE[a.status]}>{ANN_STATUS[a.status]}</Badge><Badge>{ANN_KIND[a.kind]}</Badge></div>
                  <p className="text-sm text-muted">{a.audience} · {a.status === 'gonderildi' ? `${fmtDT(a.sentAt)} · teslim ${fmtN(a.delivered)} · okunma ${fmtN(a.read)}${a.delivered ? ` (%${Math.round((a.read / a.delivered) * 100)})` : ''}` : a.status === 'zamanlandi' ? `planlanan: ${fmtDT(a.scheduledAt)}` : `oluşturuldu ${fmtDT(a.createdAt)}`}</p>
                </Link></li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Yeni duyuru (taslak)">
          <ActionForm action={announcementDraftAction} submit="Taslak oluştur ve önizle">
            <Field label="Tür"><select name="kind" className={inputCls}>{Object.entries(ANN_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Başlık"><input name="title" required minLength={3} maxLength={120} className={inputCls} /></Field>
            <Field label="Metin"><textarea name="body" required minLength={5} maxLength={2000} rows={5} className={`${inputCls} py-2`} /></Field>
            <Field label="Hedef kitle"><select name="audience" className={inputCls}><option value="all">Tüm kullanıcılar</option><option value="driver">Sürücüler</option><option value="fleet">Filo hesapları</option><option value="operator">Operatör hesapları</option><option value="users">Belirli kullanıcılar</option></select></Field>
            <Field label="Belirli kullanıcılar" hint="Yalnızca “Belirli kullanıcılar” seçiliyse: e-posta veya kullanıcı no (#), virgülle ayırın."><textarea name="userIds" rows={2} maxLength={4000} className={`${inputCls} py-2`} /></Field>
            <Field label="Zamanlama (isteğe bağlı, Türkiye saati)" hint="Boş bırakılırsa onayla birlikte hemen yayınlanır."><input type="datetime-local" name="scheduledAt" className={inputCls} /></Field>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
