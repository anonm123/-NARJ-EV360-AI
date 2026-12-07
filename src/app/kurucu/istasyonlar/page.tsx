import { BarList, fmtN, Kpi, Note, PageHead, Panel } from '@/components/founder/ui';
import { lastDays, summarize, topN } from '@/lib/founder/metrics-core';
import { loadDb } from '@/lib/server/founder-data';

export const metadata = { title: 'İstasyon ve operatör' };

export default async function Stations() {
  const d = await loadDb((db) => {
    const s = summarize(db.metrics, lastDays(30));
    const ops = db.users.filter((u) => u.role === 'operator');
    return { s, operators: ops.length, crmOps: db.crm.filter((c) => c.category === 'operator').map((c) => ({ id: c.id, company: c.company, status: c.status })), reservations: db.reservations.length, fleet: db.fleet.length };
  });
  const prov = Object.entries(d.s.providers).map(([k, v]) => ({ key: k, ...v }));
  return (
    <div className="grid gap-5">
      <PageHead title="İstasyon ve operatör yönetimi" subtitle="Yalnızca yetkili olduğumuz verileri gösterir: açık veri kaynaklarından okunan istasyon görüntülemeleri ve NARJ içindeki kayıtlar." />
      <Note>NARJ henüz hiçbir şarj operatörüyle resmi veri entegrasyonuna sahip değil. Canlı doluluk, arıza veya fiyat bilgisi gösterilmez; istasyon verileri açık veri kaynaklarından (ör. OpenChargeMap / OSM) okunur. Operatör entegrasyonu imzalı anlaşma ve onayınızla eklenebilir.</Note>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Operatör rolündeki hesap" value={fmtN(d.operators)} />
        <Kpi label="CRM’deki operatör" value={fmtN(d.crmOps.length)} href="/kurucu/crm?category=operator" />
        <Kpi label="Rezervasyon kaydı" value={fmtN(d.reservations)} sub="kullanıcı planı — operatöre iletilmez" />
        <Kpi label="Filo aracı" value={fmtN(d.fleet)} />
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="En çok görüntülenen istasyonlar (30 gün)"><BarList rows={topN(d.s.stations, 15)} empty="Veri yok." /></Panel>
        <Panel title="En çok görüntülenen operatörler (30 gün)"><BarList rows={topN(d.s.operators, 15)} empty="Veri yok." /></Panel>
        <Panel title="Şehir talebi (30 gün)"><BarList rows={topN(d.s.cities, 15)} empty="Veri yok." /></Panel>
        <Panel title="Veri sağlayıcı sağlığı (30 gün)">
          {prov.length === 0 ? <p className="text-sm text-muted">Sağlayıcı çağrısı yok.</p> : <ul className="grid gap-2 text-sm">{prov.map((p) => <li key={p.key} className="flex justify-between gap-2"><span>{p.key}</span><span className="tabular-nums text-muted">{fmtN(p.ok)} başarılı · {fmtN(p.err)} hata</span></li>)}</ul>}
        </Panel>
      </div>
    </div>
  );
}
