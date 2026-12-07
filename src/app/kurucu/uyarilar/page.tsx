import Link from 'next/link';
import { alertPrefsAction, alertsReadAction } from '@/app/actions/founder';
import { Badge, btnOutline, btnPrimary, Empty, Flash, fmtDT, Note, PageHead, Panel } from '@/components/founder/ui';
import { SEV_TONE } from '@/components/founder/tones';
import { ALERT_LABEL } from '@/lib/founder/config-core';
import { loadDb } from '@/lib/server/founder-data';
import { getConfig } from '@/lib/server/founder';
import { cn } from '@/lib/utils';

export const metadata = { title: 'Uyarılar' };

export default async function Alerts({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const d = await loadDb((db) => ({ alerts: [...db.alerts].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200), prefs: getConfig(db).alertPrefs }));
  const unread = d.alerts.filter((a) => !a.readAt).length;
  return (
    <div className="grid gap-5">
      <PageHead title="Kurucu uyarıları" subtitle="Sistem olaylarından otomatik üretilen panel içi bildirimler. Aynı uyarı 10 dakika içinde tekrar üretilmez." actions={unread > 0 ? <form action={alertsReadAction}><button className={btnOutline}>Tümünü okundu yap ({unread})</button></form> : undefined} />
      <Flash m={m} />
      <Note>Uyarılar şu an yalnızca bu panelde görünür. Telefona bildirim (push) veya e-posta ile iletim ek servis gerektirir ve onayınıza bağlıdır.</Note>
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Panel pad={false} title={<span className="px-1">Son uyarılar</span>}>
          {d.alerts.length === 0 ? <div className="p-5"><Empty>Henüz uyarı yok.</Empty></div> : (
            <ul className="divide-y divide-line">
              {d.alerts.map((a) => (
                <li key={a.id} className={cn('flex flex-wrap items-start justify-between gap-3 px-4 py-3 md:px-5', !a.readAt && 'bg-neon/5')}>
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-xs"><Badge tone={SEV_TONE[a.severity]}>{a.severity}</Badge><span className="text-subtle">{ALERT_LABEL[a.kind]} · {fmtDT(a.at)}</span></div>
                    <p className={cn(!a.readAt && 'font-semibold')}>{a.href ? <Link className="hover:text-neon" href={a.href}>{a.title}</Link> : a.title}</p>
                    {a.detail && <p className="text-sm text-muted">{a.detail}</p>}
                  </div>
                  {!a.readAt && <form action={alertsReadAction}><input type="hidden" name="id" value={a.id} /><button className="text-xs text-muted hover:text-fg">Okundu</button></form>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Uyarı tercihleri">
          <form action={alertPrefsAction} className="grid gap-2">
            {Object.entries(ALERT_LABEL).map(([k, v]) => (
              <label key={k} className="flex min-h-10 items-center justify-between gap-3 text-sm">
                <span>{v}{k === 'odeme_hatasi' && <span className="block text-xs text-subtle">ödeme altyapısı yok — tetiklenmez</span>}</span>
                <input type="checkbox" name={`al_${k}`} defaultChecked={d.prefs[k as keyof typeof d.prefs]} className="size-5 accent-[var(--color-neon)]" />
              </label>
            ))}
            <button className={`${btnPrimary} mt-2 justify-self-start`}>Kaydet</button>
          </form>
        </Panel>
      </div>
    </div>
  );
}
