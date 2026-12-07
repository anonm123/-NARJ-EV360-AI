import { configRollbackAction, configSaveAction, restoreSnapshotAction } from '@/app/actions/founder';
import { Badge, btnDanger, btnOutline, btnPrimary, Empty, Field, Flash, fmtDT, fmtN, inputCls, Kpi, Note, PageHead, Panel } from '@/components/founder/ui';
import { diffConfig, FLAGS } from '@/lib/founder/config-core';
import { lastDays, summarize } from '@/lib/founder/metrics-core';
import { encryptionConfigured } from '@/lib/server/crypto-field';
import { listSnapshots, RESTORE_POINT, storageStats } from '@/lib/server/db';
import { loadDb } from '@/lib/server/founder-data';
import { getConfig, sudoActive } from '@/lib/server/founder';
import pkg from '../../../../package.json';

export const metadata = { title: 'Sistem kontrolü' };
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default async function SystemPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const d = await loadDb((db) => {
    const cfg = getConfig(db);
    const s1 = summarize(db.metrics, lastDays(1));
    return {
      cfg,
      history: [...db.configHistory].reverse().slice(0, 15).map((h) => ({ version: h.version, updatedAt: h.updatedAt, updatedBy: h.updatedBy, changes: diffConfig(h, cfg) })),
      errors: [...db.errors].sort((a, b) => b.lastAt.localeCompare(a.lastAt)).slice(0, 50),
      api: Object.entries(s1.api).map(([k, v]) => ({ key: k, ...v })),
      providers: Object.entries(s1.providers).map(([k, v]) => ({ key: k, ...v })),
      versions: s1.versions,
    };
  });
  const [stats, snaps, sudo] = await Promise.all([storageStats(), listSnapshots(), sudoActive()]);
  const mem = process.memoryUsage();
  const up = process.uptime();
  return (
    <div className="grid gap-5">
      <PageHead title="Sistem kontrolü" subtitle="Bakım modu, özellik bayrakları, sürüm kontrolü, sunucu ve veritabanı durumu, hata kayıtları ve yedekler." actions={sudo ? <Badge tone="ok">Yeniden doğrulandı (10 dk)</Badge> : <Badge tone="warn">Değişiklikler 2FA kodu ister</Badge>} />
      <Flash m={m} />
      {stats.backend === 'file' && <Note tone="danger">Veritabanı: geçici dosya deposu. Render’da her yeniden başlatma/yayında TÜM kayıtlar (kurucu hesabı dahil) silinir ve yedekler de kaybolur. Çözüm: ücretsiz Upstash Redis oluşturup KV_REST_API_URL ve KV_REST_API_TOKEN değişkenlerini Render’a ekleyin (onayınız ve işleminiz gerekir).</Note>}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Sunucu" value="Çalışıyor" tone="ok" sub={`açık kalma ${Math.floor(up / 3600)} sa ${Math.floor((up % 3600) / 60)} dk`} />
        <Kpi label="Bellek (RSS)" value={kb(mem.rss)} sub={`heap ${kb(mem.heapUsed)}`} />
        <Kpi label="Veritabanı" value={stats.backend === 'redis' ? 'Upstash Redis' : 'Dosya (geçici)'} tone={stats.backend === 'redis' ? 'ok' : 'danger'} sub={`~${kb(stats.total)}`} />
        <Kpi label="Sürüm" value={`web ${pkg.version}`} sub={`Node ${process.version} · min. uygulama ${d.cfg.minAppVersion}`} />
      </section>

      <Panel title={`Yapılandırma · sürüm ${d.cfg.version}`} action={<span className="text-xs text-subtle">son değişiklik {fmtDT(d.cfg.updatedAt)} · {d.cfg.updatedBy}</span>}>
        <form action={configSaveAction} className="grid gap-4">
          <fieldset className="grid gap-2 rounded-2xl border border-line p-4">
            <legend className="px-1 text-sm font-semibold">Bakım modu</legend>
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="maintenance" defaultChecked={d.cfg.maintenance.on} className="size-5 accent-[var(--color-warn)]" /> Bakım modu açık (uygulamada ve web panelinde bilgi şeridi gösterilir)</label>
            <Field label="Bakım mesajı"><input name="maintenanceMessage" maxLength={300} defaultValue={d.cfg.maintenance.message} className={inputCls} /></Field>
          </fieldset>
          <fieldset className="grid gap-1 rounded-2xl border border-line p-4">
            <legend className="px-1 text-sm font-semibold">Özellik bayrakları</legend>
            {FLAGS.map((f) => (
              <label key={f.key} className="flex min-h-11 items-center justify-between gap-3 text-sm"><span><span className="font-semibold">{f.label}</span><span className="block text-xs text-subtle">{f.description}</span></span><input type="checkbox" name={`flag_${f.key}`} defaultChecked={d.cfg.flags[f.key] !== false} className="size-5 accent-[var(--color-neon)]" /></label>
            ))}
          </fieldset>
          <Field label="Minimum mobil uygulama sürümü" hint="Bundan eski uygulamalara “güncelleme gerekli” uyarısı gösterilir (biçim: 1.2.3)."><input name="minAppVersion" defaultValue={d.cfg.minAppVersion} pattern="\d{1,3}\.\d{1,3}\.\d{1,3}" required className={inputCls} /></Field>
          <button className={`${btnPrimary} justify-self-start`}>Kaydet (yeniden doğrulama gerekir)</button>
        </form>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Değişiklik geçmişi ve geri alma">
          {d.history.length === 0 ? <Empty>Henüz değişiklik yok.</Empty> : (
            <ul className="grid gap-2 text-sm">
              {d.history.map((h) => (
                <li key={h.version} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2">
                  <span><span className="font-semibold">Sürüm {h.version}</span> · {fmtDT(h.updatedAt)}<span className="block text-xs text-subtle">{h.changes.length ? `Geri alınırsa: ${h.changes.join(' · ')}` : 'mevcut ile aynı'}</span></span>
                  {h.changes.length > 0 && <form action={configRollbackAction}><input type="hidden" name="version" value={h.version} /><button className={btnOutline}>Geri al</button></form>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="API durumu (bugün)">
          {d.api.length === 0 ? <p className="text-sm text-muted">Bugün ölçülen istek yok.</p> : (
            <ul className="grid gap-1.5 text-sm">{d.api.map((a) => { const n = a.ok + a.err; return <li key={a.key} className="flex items-center justify-between gap-2"><span>{a.key}</span><span className="flex items-center gap-2 tabular-nums text-muted">{fmtN(n)} istek · ort. {fmtN(n ? Math.round(a.ms / n) : 0)} ms<Badge tone={a.err === 0 ? 'ok' : a.err / n > 0.2 ? 'danger' : 'warn'}>{a.err === 0 ? 'Sağlıklı' : `${a.err} hata`}</Badge></span></li>; })}</ul>
          )}
          {d.providers.length > 0 && <><p className="mb-1 mt-4 text-xs font-semibold uppercase tracking-wide text-subtle">Dış veri kaynakları</p><ul className="grid gap-1 text-sm">{d.providers.map((p) => <li key={p.key} className="flex justify-between"><span>{p.key}</span><span className="tabular-nums text-muted">{p.ok} / {p.err} hata</span></li>)}</ul></>}
        </Panel>
        <Panel title="Veritabanı koleksiyonları">
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">{Object.entries(stats.sizes).map(([k, v]) => <li key={k} className="flex justify-between"><span className="text-muted">{k}</span><span className="tabular-nums">{kb(v)}</span></li>)}</ul>
          <p className="mt-3 text-xs text-subtle">Alan şifreleme: {encryptionConfigured() ? 'açık (AES-256-GCM)' : 'kapalı — NARJ_DATA_KEY tanımlı değil'}.</p>
        </Panel>
        <Panel title="Yedekler (otomatik, günlük, 7 gün)" id="yedek">
          {snaps.length === 0 ? <Empty>Henüz yedek yok. İlk yazma işleminde günlük yedek otomatik alınır.</Empty> : (
            <ul className="grid gap-3 text-sm">
              {snaps.map((s) => (
                <li key={s.day} className="grid gap-2 rounded-xl border border-line p-3">
                  <span><span className="font-semibold">{s.day === RESTORE_POINT ? 'Son geri yükleme öncesi durum' : s.day}</span> · {kb(s.bytes)}</span>
                  <form action={restoreSnapshotAction} className="flex flex-wrap gap-2">
                    <input type="hidden" name="day" value={s.day} />
                    <input name="confirm" placeholder={`GERİ YÜKLE ${s.day}`} aria-label={`Onay: GERİ YÜKLE ${s.day}`} autoComplete="off" className={`${inputCls} max-w-64`} />
                    <button className={btnDanger}>Geri yükle</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-subtle">Geri yükleme oturumları, güvenlik ve denetim kayıtlarını ve kurucu hesabını korur; mevcut durum “geri alma” yedeğine saklanır. {stats.backend === 'file' && 'Dosya deposunda yedekler de geçicidir.'}</p>
        </Panel>
      </div>

      <Panel title="Hata kayıtları" id="hatalar">
        {d.errors.length === 0 ? <Empty>Kayıtlı hata yok.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-sm"><thead className="text-left text-xs text-subtle"><tr><th className="py-1">Son</th><th>Yer</th><th>Mesaj</th><th>Sayı</th><th>Seviye</th></tr></thead>
            <tbody>{d.errors.map((e) => <tr key={e.id} className="border-t border-line align-top"><td className="py-1.5 whitespace-nowrap">{fmtDT(e.lastAt)}</td><td>{e.where}</td><td className="max-w-md break-words text-muted">{e.message}</td><td className="tabular-nums">{e.count}</td><td><Badge tone={e.level === 'kritik' ? 'danger' : 'warn'}>{e.level}</Badge></td></tr>)}</tbody></table></div>
        )}
        <p className="mt-2 text-xs text-subtle">Hata mesajlarındaki e-posta, belirteç ve uzun sayılar kaydedilmeden önce maskelenir.</p>
      </Panel>
    </div>
  );
}
