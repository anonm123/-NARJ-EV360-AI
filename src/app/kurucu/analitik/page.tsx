import Link from 'next/link';
import { Download } from 'lucide-react';
import { TrendChart } from '@/components/founder/charts';
import { BarList, btnOutline, Columns, fmtN, Kpi, Note, PageHead, Panel } from '@/components/founder/ui';
import { lastDays, summarize, topN, uniqueActive } from '@/lib/founder/metrics-core';
import { loadDb } from '@/lib/server/founder-data';
import { cn } from '@/lib/utils';

export const metadata = { title: 'Arama ve kullanım analitiği' };
const RANGES = { '7': 7, '30': 30, '90': 90 } as const;

export default async function Analytics({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r = '30' } = await searchParams;
  const n = RANGES[r as keyof typeof RANGES] ?? 30;
  const days = lastDays(n);
  const d = await loadDb((db) => {
    const s = summarize(db.metrics, days);
    return { s, mau: uniqueActive(db.metrics, days), daysWithData: days.filter((x) => db.metrics[x]).length };
  });
  const { s } = d;
  const searches = Object.values(s.searches).reduce((a, b) => a + b, 0);
  const zero = Object.values(s.zero).reduce((a, b) => a + b, 0);
  const api = Object.entries(s.api).map(([k, v]) => ({ key: k, count: v.ok + v.err, err: v.err, avg: v.ok + v.err ? Math.round(v.ms / (v.ok + v.err)) : 0 })).sort((a, b) => b.count - a.count);
  return (
    <div className="grid gap-5">
      <PageHead title="Arama ve kullanım analitiği" subtitle="Anonim ve toplulaştırılmış günlük sayaçlar. Kişiye ait arama geçmişi tutulmaz; e-posta, telefon ve plaka benzeri ifadeler kaydedilmeden atılır." actions={
        <div className="flex flex-wrap gap-2">
          {Object.keys(RANGES).map((k) => <Link key={k} href={`/kurucu/analitik?r=${k}`} aria-current={k === r ? 'page' : undefined} className={cn('rounded-full border px-4 py-2 text-sm', k === r ? 'border-neon/60 bg-neon/10 text-neon' : 'border-line text-muted')}>{k} gün</Link>)}
          <a className={btnOutline} href={`/api/kurucu/export?type=analytics&r=${n}`}><Download className="size-4" aria-hidden /> CSV</a>
        </div>
      } />
      {d.daysWithData === 0 && <Note>Bu dönemde henüz kayıtlı kullanım verisi yok. Web API istekleri otomatik sayılır; mobil uygulamadaki arama/ekran sayaçları yalnızca kullanıcı “anonim kullanım istatistiği” iznini açtığında gönderilir.</Note>}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Tekil aktif kullanıcı" value={fmtN(d.mau)} sub={`son ${n} gün`} />
        <Kpi label="API isteği" value={fmtN(s.requests)} sub={`${fmtN(s.errors)} hata`} tone={s.requests && s.errors / s.requests > 0.05 ? 'danger' : undefined} />
        <Kpi label="Uygulama içi arama" value={fmtN(searches)} />
        <Kpi label="Sonuçsuz arama" value={fmtN(zero)} sub={searches ? `%${Math.round((zero / searches) * 100)}` : undefined} tone={searches && zero / searches > 0.2 ? 'warn' : undefined} />
      </section>
      <Panel title="Günlük istek ve aktif kullanıcı"><TrendChart data={s.series} series={[{ key: 'requests', label: 'API isteği', color: '#00B8FF' }, { key: 'active', label: 'Aktif kullanıcı', color: '#00E5D4' }]} /></Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="En çok aranan ifadeler"><BarList rows={topN(s.searches, 15)} empty="Arama verisi yok." /></Panel>
        <Panel title="Sonuç bulunamayan aramalar" action={<span className="text-xs text-subtle">eksik içerik / özellik ipucu</span>}><BarList rows={topN(s.zero, 15)} empty="Sonuçsuz arama yok." /></Panel>
        <Panel title="Saatlik kullanım yoğunluğu (Türkiye saati)"><Columns data={s.hours.map((y, i) => ({ x: String(i).padStart(2, '0'), y }))} label="İstek" /></Panel>
        <Panel title="En çok kullanılan ekranlar"><BarList rows={topN(s.screens, 12)} empty="Ekran verisi yok (mobil izin gerekir)." /></Panel>
        <Panel title="Şehirler"><BarList rows={topN(s.cities, 12)} empty="Şehir verisi yok." /></Panel>
        <Panel title="Operatörler"><BarList rows={topN(s.operators, 12)} empty="Operatör verisi yok." /></Panel>
        <Panel title="Kullanılan filtreler"><BarList rows={topN(s.filters, 12)} empty="Filtre verisi yok." /></Panel>
        <Panel title="Uygulama sürümleri"><BarList rows={topN(s.versions, 12)} empty="Sürüm verisi yok." /></Panel>
        <Panel title="Özellik olayları"><BarList rows={topN(s.events, 12)} empty="Olay verisi yok." /></Panel>
        <Panel title="API uç noktaları">
          {api.length === 0 ? <p className="text-sm text-muted">Veri yok.</p> : (
            <table className="w-full text-sm"><thead className="text-left text-xs text-subtle"><tr><th className="py-1">Uç nokta</th><th>İstek</th><th>Hata</th><th>Ort. ms</th></tr></thead>
              <tbody>{api.map((a) => <tr key={a.key} className="border-t border-line"><td className="py-1.5">{a.key}</td><td className="tabular-nums">{fmtN(a.count)}</td><td className={cn('tabular-nums', a.err && 'text-danger')}>{fmtN(a.err)}</td><td className="tabular-nums">{fmtN(a.avg)}</td></tr>)}</tbody></table>
          )}
        </Panel>
      </div>
    </div>
  );
}
