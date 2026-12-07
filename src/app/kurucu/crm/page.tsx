import Link from 'next/link';
import { Download } from 'lucide-react';
import { crmCreateAction, leadToCrmAction } from '@/app/actions/founder';
import { ActionForm } from '@/components/founder/action-form';
import { CRM_CAT_LABEL, CRM_STATUS_LABEL, CrmFields } from '@/components/founder/crm-fields';
import { CRM_STATUS_TONE } from '@/components/founder/tones';
import { Badge, btnOutline, Empty, Flash, fmtDT, fmtN, inputCls, Kpi, PageHead, Panel } from '@/components/founder/ui';
import { loadDb } from '@/lib/server/founder-data';
import { trDay } from '@/lib/founder/metrics-core';
import { cn } from '@/lib/utils';

export const metadata = { title: 'CRM' };
type SP = { tab?: string; q?: string; category?: string; status?: string; m?: string };

export default async function Crm({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const tab = sp.tab === 'erken' ? 'erken' : sp.tab === 'yeni' ? 'yeni' : 'kayitlar';
  const today = trDay();
  const d = await loadDb((db) => {
    const q = sp.q?.trim().toLocaleLowerCase('tr');
    const crm = db.crm
      .filter((c) => (!sp.category || c.category === sp.category) && (!sp.status || c.status === sp.status) && (!q || `${c.company} ${c.contactName} ${c.subject}`.toLocaleLowerCase('tr').includes(q)))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((c) => ({ id: c.id, company: c.company, contactName: c.contactName, category: c.category, status: c.status, subject: c.subject, followUpAt: c.followUpAt, updatedAt: c.updatedAt }));
    const inCrm = new Set(db.crm.map((c) => c.email?.toLowerCase()).filter(Boolean));
    return {
      crm,
      total: db.crm.length,
      byStatus: Object.fromEntries(Object.keys(CRM_STATUS_LABEL).map((k) => [k, db.crm.filter((c) => c.status === k).length])),
      due: db.crm.filter((c) => c.followUpAt && c.followUpAt.slice(0, 10) <= today && c.status !== 'kabul' && c.status !== 'ret').length,
      leads: [...db.leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((l) => ({ id: l.id, name: l.name, email: l.email, company: l.company, interest: l.interest, message: l.message, createdAt: l.createdAt, inCrm: inCrm.has(l.email.toLowerCase()) })),
    };
  });
  const tabs = [['kayitlar', `Kayıtlar (${d.total})`], ['erken', `Erken erişim başvuruları (${d.leads.length})`], ['yeni', 'Yeni kayıt']] as const;
  return (
    <div className="grid gap-5">
      <PageHead title="Operatör · Yatırımcı · İş ortağı CRM" subtitle="Yalnızca sizin girdiğiniz veya kullanıcıların gönderdiği gerçek kayıtlar. Hiçbir firmaya otomatik mesaj gönderilmez." actions={<a className={btnOutline} href="/api/kurucu/export?type=crm"><Download className="size-4" aria-hidden /> CSV</a>} />
      <Flash m={sp.m} />
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Toplam kayıt" value={fmtN(d.total)} />
        <Kpi label="Görüşülüyor / teklif" value={`${d.byStatus.gorusuluyor ?? 0} / ${d.byStatus.teklif ?? 0}`} />
        <Kpi label="Kabul edilen" value={fmtN(d.byStatus.kabul ?? 0)} tone="ok" />
        <Kpi label="Takip tarihi gelen" value={fmtN(d.due)} tone={d.due ? 'warn' : undefined} />
      </section>
      <nav className="flex flex-wrap gap-2" aria-label="CRM sekmeleri">
        {tabs.map(([k, l]) => <Link key={k} href={`/kurucu/crm?tab=${k}`} aria-current={tab === k ? 'page' : undefined} className={cn('rounded-full border px-4 py-2 text-sm', tab === k ? 'border-neon/60 bg-neon/10 text-neon' : 'border-line text-muted hover:text-fg')}>{l}</Link>)}
      </nav>

      {tab === 'kayitlar' && (
        <>
          <Panel>
            <form className="grid gap-3 md:grid-cols-4" role="search">
              <input type="hidden" name="tab" value="kayitlar" />
              <input name="q" defaultValue={sp.q} placeholder="Firma, kişi, konu" aria-label="Ara" className={inputCls} />
              <select name="category" defaultValue={sp.category ?? ''} aria-label="Kategori" className={inputCls}><option value="">Tüm kategoriler</option>{Object.entries(CRM_CAT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <select name="status" defaultValue={sp.status ?? ''} aria-label="Durum" className={inputCls}><option value="">Tüm durumlar</option>{Object.entries(CRM_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <button className={btnOutline}>Filtrele</button>
            </form>
          </Panel>
          <Panel pad={false}>
            {d.crm.length === 0 ? <div className="p-5"><Empty>{d.total === 0 ? 'Henüz CRM kaydı yok. “Yeni kayıt” sekmesinden ekleyebilir veya erken erişim başvurularını aktarabilirsiniz. İş birliği / yatırımcı / operatör kategorisindeki mesajlar otomatik eklenir.' : 'Filtreyle eşleşen kayıt yok.'}</Empty></div> : (
              <ul className="divide-y divide-line">
                {d.crm.map((c) => (
                  <li key={c.id}><Link href={`/kurucu/crm/${c.id}`} className="grid gap-1 px-4 py-3 hover:bg-surface-2 md:px-5">
                    <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{c.company}</span><Badge>{CRM_CAT_LABEL[c.category]}</Badge><Badge tone={CRM_STATUS_TONE[c.status]}>{CRM_STATUS_LABEL[c.status]}</Badge>{c.followUpAt && c.followUpAt.slice(0, 10) <= today && c.status !== 'kabul' && c.status !== 'ret' && <Badge tone="warn">Takip zamanı</Badge>}</div>
                    <p className="truncate text-sm text-muted">{c.contactName || '—'} · {c.subject || 'konu yok'} · güncellendi {fmtDT(c.updatedAt, false)}</p>
                  </Link></li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}

      {tab === 'erken' && (
        <Panel pad={false} title={<span className="px-1">Web sitesi / uygulama erken erişim başvuruları</span>}>
          {d.leads.length === 0 ? <div className="p-5"><Empty>Henüz başvuru yok.</Empty></div> : (
            <ul className="divide-y divide-line">
              {d.leads.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-5">
                  <div className="min-w-0">
                    <p className="font-semibold">{l.name}{l.company ? ` · ${l.company}` : ''} <Badge className="ml-1">{l.interest}</Badge></p>
                    <p className="truncate text-sm text-muted">{l.email} · {fmtDT(l.createdAt, false)}{l.message ? ` — ${l.message.slice(0, 100)}` : ''}</p>
                  </div>
                  {l.inCrm ? <Badge tone="ok">CRM’de</Badge> : <form action={leadToCrmAction}><input type="hidden" name="id" value={l.id} /><button className={btnOutline}>CRM’e aktar</button></form>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {tab === 'yeni' && (
        <Panel title="Yeni CRM kaydı">
          <ActionForm action={crmCreateAction} submit="Kaydet"><CrmFields /></ActionForm>
        </Panel>
      )}
    </div>
  );
}
