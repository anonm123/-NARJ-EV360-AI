import Link from 'next/link';
import { TrendChart } from '@/components/founder/charts';
import { AutoRefresh } from '@/components/founder/auto-refresh';
import { BarList, Badge, fmtN, Kpi, Note, PageHead, Panel } from '@/components/founder/ui';
import { dashboard, loadDb } from '@/lib/server/founder-data';

export const metadata = { title: 'Genel bakış' };

const pct = (v: number | null) => (v === null ? 'önceki dönem verisi yok' : `${v > 0 ? '+' : ''}${v}% (önceki 30 gün)`);

export default async function FounderHome() {
  const d = await loadDb((db) => dashboard(db));
  const apiTotal = d.s1.requests;
  const errRate = apiTotal ? Math.round((d.s1.errors / apiTotal) * 1000) / 10 : 0;
  const providersBad = d.providers24.filter((p) => p.err > 0 && p.err >= p.ok);
  return (
    <div className="grid gap-5">
      <PageHead title="Genel bakış" subtitle="Tüm sayılar gerçek kayıtlardan hesaplanır. Veri yoksa sıfır görünür; tahmin veya örnek veri yoktur." actions={<AutoRefresh seconds={60} />} />
      {d.storage === 'file' && <Note tone="warn">Kalıcı veritabanı bağlı değil (dosya deposu). Sunucu yeniden başlatıldığında kayıtlar silinebilir. Sistem sayfasında ayrıntı var.</Note>}
      {d.config.maintenance.on && <Note tone="warn">Bakım modu AÇIK: “{d.config.maintenance.message}”</Note>}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Kullanıcılar">
        <Kpi label="Toplam kullanıcı" value={fmtN(d.users.total)} sub={`${fmtN(d.users.suspended)} askıda`} href="/kurucu/kullanicilar" />
        <Kpi label="Şu an aktif (5 dk)" value={fmtN(d.active.now)} sub="açık oturum etkinliği" />
        <Kpi label="DAU / WAU / MAU" value={`${fmtN(d.active.dau)} / ${fmtN(d.active.wau)} / ${fmtN(d.active.mau)}`} sub="tekil giriş yapmış kullanıcı" />
        <Kpi label="Yeni kayıt (bugün / 7 / 30 gün)" value={`${fmtN(d.users.new1)} / ${fmtN(d.users.new7)} / ${fmtN(d.users.new30)}`} sub={pct(d.users.growth30)} tone={d.users.growth30 !== null && d.users.growth30 < 0 ? 'warn' : undefined} />
        <Kpi label="Okunmamış mesaj" value={fmtN(d.tickets.unread)} sub={`${fmtN(d.tickets.open)} açık · ${fmtN(d.tickets.critical)} kritik`} tone={d.tickets.critical ? 'danger' : d.tickets.unread ? 'warn' : undefined} href="/kurucu/gelen-kutusu" />
        <Kpi label="Bekleyen başvuru (erken erişim)" value={fmtN(d.leads)} href="/kurucu/crm?tab=erken" />
        <Kpi label="Sistem hataları (24 sa)" value={fmtN(d.errors24)} tone={d.errors24 ? 'danger' : 'ok'} href="/kurucu/sistem#hatalar" />
        <Kpi label="Okunmamış uyarı" value={fmtN(d.alertsUnread)} tone={d.alertsUnread ? 'warn' : undefined} href="/kurucu/uyarilar" />
      </section>

      <section className="grid gap-3 md:grid-cols-3" aria-label="Sistem durumu">
        <Kpi label="API istekleri (bugün)" value={fmtN(apiTotal)} sub={`hata oranı %${errRate}`} tone={errRate > 5 ? 'danger' : errRate > 1 ? 'warn' : 'ok'} />
        <Kpi label="Başarılı / başarısız işlem (7 gün)" value={`${fmtN(d.ops.ok)} / ${fmtN(d.ops.err)}`} sub="ölçülen API uç noktaları" />
        <Kpi label="Ort. oturum etkinlik süresi" value={d.avgSpanMin === null ? '—' : `${fmtN(d.avgSpanMin)} dk`} sub="açılıştan son etkinliğe (alt sınır)" />
      </section>

      <Panel title="Son 30 gün" action={<Badge>gerçek günlük sayaçlar</Badge>}>
        <TrendChart data={d.regSeries} series={[{ key: 'kayit', label: 'Yeni kayıt', color: '#00E5D4' }, { key: 'aktif', label: 'Aktif kullanıcı', color: '#00B8FF' }, { key: 'istek', label: 'API isteği', color: '#a78bfa' }]} />
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="En çok kullanılan özellikler (30 gün)"><BarList rows={d.features} empty="Henüz özellik kullanım verisi yok." /></Panel>
        <Panel title="Dış veri sağlayıcıları (bugün)">
          {d.providers24.length === 0 ? <p className="text-sm text-muted">Bugün sağlayıcı çağrısı yok.</p> : (
            <ul className="grid gap-2 text-sm">
              {d.providers24.map((p) => (
                <li key={p.key} className="flex items-center justify-between gap-3"><span>{p.key}</span><span className="tabular-nums text-muted">{fmtN(p.ok)} başarılı · {fmtN(p.err)} hata</span><Badge tone={p.err === 0 ? 'ok' : p.err >= p.ok ? 'danger' : 'warn'}>{p.err === 0 ? 'Sağlıklı' : p.err >= p.ok ? 'Sorunlu' : 'Kısmi'}</Badge></li>
              ))}
            </ul>
          )}
          {providersBad.length > 0 && <p className="mt-3 text-xs text-danger">Hata oranı yüksek sağlayıcı var — Sistem sayfasına bakın.</p>}
        </Panel>
        <Panel title="En çok bakılan istasyonlar (30 gün)"><BarList rows={d.stations} empty="Henüz istasyon görüntüleme verisi yok (mobil anonim istatistik izni gerekir)." /></Panel>
        <Panel title="En çok aranan şehirler (30 gün)"><BarList rows={d.cities} empty="Henüz şehir verisi yok." /></Panel>
        <Panel title="En çok görüntülenen operatörler (30 gün)"><BarList rows={d.operators} empty="Henüz operatör verisi yok." /></Panel>
        <Panel title="Hızlı erişim">
          <ul className="grid gap-2 text-sm">
            <li><Link className="text-neon hover:underline" href="/kurucu/gelen-kutusu?unread=1">Okunmamış mesajlar</Link></li>
            <li><Link className="text-neon hover:underline" href="/kurucu/duyurular">Yeni duyuru</Link></li>
            <li><Link className="text-neon hover:underline" href="/kurucu/ai">Founder AI önerileri</Link></li>
            <li><Link className="text-neon hover:underline" href="/kurucu/rapor">Yazdırılabilir rapor / PDF</Link></li>
          </ul>
        </Panel>
      </div>
    </div>
  );
}
