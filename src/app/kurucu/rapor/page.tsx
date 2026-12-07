import { PrintButton } from '@/components/founder/print-button';
import { BarList, fmtDT, fmtN, Kpi, Note, PageHead, Panel } from '@/components/founder/ui';
import { analyze } from '@/lib/founder/insights';
import { fmtTry, ledgerTotals } from '@/lib/founder/finance';
import { lastDays, summarize, topN } from '@/lib/founder/metrics-core';
import { dashboard, loadDb } from '@/lib/server/founder-data';
import { STORAGE_BACKEND } from '@/lib/server/db';

export const metadata = { title: 'Yönetici raporu' };

export default async function Report() {
  const now = new Date();
  const d = await loadDb((db) => {
    const dash = dashboard(db, now);
    const s30 = summarize(db.metrics, lastDays(30, now));
    const days = lastDays(30, now);
    const count = (arr: { userId: string | null }[], id: string) => arr.filter((x) => x.userId === id).length;
    return {
      dash,
      searches: topN(s30.searches, 10),
      zero: topN(s30.zero, 10),
      fin: ledgerTotals(db.ledger, days[0], days[days.length - 1]),
      crm: db.crm.length,
      insights: analyze({ now, tickets: db.tickets, users: db.users.map((u) => ({ id: u.id, createdAt: u.createdAt, lastSeenAt: u.lastSeenAt, lastLoginAt: u.lastLoginAt, vehicles: count(db.vehicles, u.id), routes: count(db.routes, u.id), disabledAt: u.disabledAt })), errors: db.errors, crm: db.crm, zeroSearches: topN(s30.zero, 10), providerErrors: [], ledgerCount: db.ledger.length, storagePersistent: STORAGE_BACKEND === 'redis', analyticsEvents: 1 }).filter((i) => i.severity !== 'bilgi').slice(0, 6),
    };
  });
  const { dash } = d;
  return (
    <div className="grid gap-5">
      <PageHead title="Yönetici raporu — son 30 gün" subtitle={`Oluşturma: ${fmtDT(now.toISOString())} · Gizli — yalnızca kurucu`} actions={<PrintButton />} />
      <Note>PDF için “Yazdır / PDF” düğmesine basıp hedef olarak “PDF olarak kaydet”i seçin. Rapor yalnızca gerçek kayıtları içerir.</Note>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Toplam kullanıcı" value={fmtN(dash.users.total)} sub={`+${fmtN(dash.users.new30)} (30 gün)`} />
        <Kpi label="MAU" value={fmtN(dash.active.mau)} sub={`DAU ${fmtN(dash.active.dau)} · WAU ${fmtN(dash.active.wau)}`} />
        <Kpi label="Açık talep" value={fmtN(dash.tickets.open)} sub={`${fmtN(dash.tickets.critical)} kritik`} />
        <Kpi label="CRM kaydı" value={fmtN(d.crm)} />
        <Kpi label="API isteği (30 gün)" value={fmtN(dash.s30.requests)} sub={`${fmtN(dash.s30.errors)} hata`} />
        <Kpi label="Gelir (elle girilen)" value={fmtTry(d.fin.income)} />
        <Kpi label="Gider (elle girilen)" value={fmtTry(d.fin.expense)} />
        <Kpi label="Veritabanı" value={dash.storage === 'redis' ? 'Kalıcı' : 'Geçici'} tone={dash.storage === 'redis' ? 'ok' : 'danger'} />
      </section>
      <div className="grid gap-5 md:grid-cols-2">
        <Panel title="En çok aranan"><BarList rows={d.searches} empty="Veri yok." /></Panel>
        <Panel title="Sonuçsuz aramalar"><BarList rows={d.zero} empty="Veri yok." /></Panel>
        <Panel title="Şehirler"><BarList rows={dash.cities} empty="Veri yok." /></Panel>
        <Panel title="Özellikler"><BarList rows={dash.features} empty="Veri yok." /></Panel>
      </div>
      <Panel title="Öncelikli konular (Founder AI)">
        {d.insights.length === 0 ? <p className="text-sm text-muted">Uyarı düzeyinde konu yok.</p> : <ul className="grid gap-2 text-sm">{d.insights.map((i) => <li key={i.id}><strong>{i.title}</strong> — {i.suggestion}</li>)}</ul>}
      </Panel>
    </div>
  );
}
