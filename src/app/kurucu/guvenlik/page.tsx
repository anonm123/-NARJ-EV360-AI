import Link from 'next/link';
import { Download } from 'lucide-react';
import { sessionRevokeAction } from '@/app/actions/founder';
import { Badge, btnOutline, Empty, Flash, fmtDT, ago, inputCls, Kpi, PageHead, Panel } from '@/components/founder/ui';
import { encryptionConfigured } from '@/lib/server/crypto-field';
import { loadDb } from '@/lib/server/founder-data';
import { currentSessionId, maskEmail, requireFounder } from '@/lib/server/founder';
import { STORAGE_BACKEND } from '@/lib/server/db';
import { cn } from '@/lib/utils';

export const metadata = { title: 'Güvenlik' };
const EV: Record<string, string> = { login_ok: 'Başarılı giriş', login_failed: 'Hatalı giriş', mfa_failed: 'Hatalı 2FA kodu', mfa_ok: '2FA doğrulandı', locked: 'Kilitlendi', suspicious: 'Şüpheli', founder_denied: 'Kurucu alanına yetkisiz erişim', sudo_ok: 'Yeniden doğrulama', sudo_failed: 'Hatalı yeniden doğrulama', session_revoked: 'Oturum kapatıldı', password_reset: 'Parola sıfırlandı' };
const BAD = new Set(['login_failed', 'mfa_failed', 'locked', 'suspicious', 'founder_denied', 'sudo_failed']);

export default async function Security({ searchParams }: { searchParams: Promise<{ m?: string; t?: string }> }) {
  const sp = await searchParams;
  const me = await requireFounder();
  const mine = await currentSessionId();
  const day = 864e5;
  const d = await loadDb((db) => {
    const t = Date.now();
    const live = db.sessions.filter((s) => s.kind !== 'mfa-pending' && new Date(s.expiresAt).getTime() > t);
    const admins = new Set(db.users.filter((u) => u.role === 'admin').map((u) => u.id));
    return {
      mySessions: live.filter((s) => s.userId === me.id).map((s) => ({ id: s.id, kind: s.kind ?? 'web', agent: s.agent, createdAt: s.createdAt, lastSeenAt: s.lastSeenAt, ip: s.ipHash?.slice(0, 8) })),
      adminSessions: live.filter((s) => admins.has(s.userId) && s.userId !== me.id).length,
      totalSessions: live.length,
      events: [...db.security].filter((e) => !sp.t || (sp.t === 'bad' ? BAD.has(e.type) : e.type === sp.t)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200),
      failed24: db.security.filter((e) => BAD.has(e.type) && t - new Date(e.at).getTime() < day).length,
      denied7: db.security.filter((e) => e.type === 'founder_denied' && t - new Date(e.at).getTime() < 7 * day).length,
      audit: [...db.audit].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100),
      admins: db.users.filter((u) => u.role === 'admin').map((u) => ({ id: u.id, seq: u.seq, email: maskEmail(u.email), founder: !!u.founderAt, mfa: !!u.mfaEnabledAt })),
    };
  });
  const checks: [string, boolean, string][] = [
    ['Kurucu hesabında iki adımlı doğrulama', !!me.mfaEnabledAt, 'Panel → Güvenlik'],
    ['Alan şifreleme anahtarı (NARJ_DATA_KEY)', encryptionConfigured(), 'Render ortam değişkeni'],
    ['Kalıcı veritabanı (Upstash Redis)', STORAGE_BACKEND === 'redis', 'KV_REST_API_URL + KV_REST_API_TOKEN'],
    ['Ek yönetici atamaları kapalı', process.env.NARJ_ALLOW_EXTRA_ADMINS !== '1', 'NARJ_ALLOW_EXTRA_ADMINS ayarlanmamalı'],
    ['Demo yönetici kapalı', process.env.NODE_ENV === 'production' && process.env.NARJ_SEED_DEMO_ADMIN !== '1', 'Üretimde NARJ_SEED_DEMO_ADMIN olmamalı'],
  ];
  return (
    <div className="grid gap-5">
      <PageHead title="Güvenlik ve uyumluluk" subtitle="Oturumlar, giriş denemeleri, yetkisiz erişimler ve yönetim işlemleri. IP adresleri saklanmaz; yalnızca tuzlanmış özet (takma ad) tutulur." actions={<a className={btnOutline} href="/api/kurucu/export?type=security"><Download className="size-4" aria-hidden /> CSV</a>} />
      <Flash m={sp.m} />
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Başarısız/şüpheli olay (24 sa)" value={d.failed24} tone={d.failed24 ? 'warn' : 'ok'} href="/kurucu/guvenlik?t=bad" />
        <Kpi label="Kurucu alanına yetkisiz deneme (7 gün)" value={d.denied7} tone={d.denied7 ? 'danger' : 'ok'} href="/kurucu/guvenlik?t=founder_denied" />
        <Kpi label="Açık oturum (tümü)" value={d.totalSessions} />
        <Kpi label="Diğer yönetici oturumu" value={d.adminSessions} tone={d.adminSessions ? 'warn' : undefined} />
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Güvenlik kontrol listesi">
          <ul className="grid gap-2 text-sm">{checks.map(([l, ok, how]) => <li key={l} className="flex items-center justify-between gap-3"><span>{l}<span className="block text-xs text-subtle">{how}</span></span><Badge tone={ok ? 'ok' : 'danger'}>{ok ? 'Tamam' : 'Eksik'}</Badge></li>)}</ul>
        </Panel>
        <Panel title="Oturumlarım" action={d.mySessions.length > 1 ? <form action={sessionRevokeAction}><input type="hidden" name="sid" value="others" /><button className="text-xs text-danger hover:underline">Diğerlerini kapat</button></form> : undefined}>
          <ul className="grid gap-2 text-sm">
            {d.mySessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{s.kind === 'mobile' ? 'Mobil' : 'Web'} · {s.agent ?? 'bilinmiyor'} · {s.lastSeenAt ? ago(s.lastSeenAt) : fmtDT(s.createdAt)}{s.ip && <span className="text-xs text-subtle"> · ağ {s.ip}</span>}</span>
                {s.id === mine ? <Badge tone="ok">Bu oturum</Badge> : <form action={sessionRevokeAction}><input type="hidden" name="sid" value={s.id} /><button className="text-xs text-danger hover:underline">Sonlandır</button></form>}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Yönetici hesapları">
          <ul className="grid gap-2 text-sm">{d.admins.map((a) => <li key={a.id} className="flex items-center justify-between gap-2"><Link className="hover:text-neon" href={`/kurucu/kullanicilar/${a.id}`}>#{a.seq ?? '—'} {a.email}</Link><span className="flex gap-1">{a.founder && <Badge tone="neon">Kurucu</Badge>}<Badge tone={a.mfa ? 'ok' : 'danger'}>{a.mfa ? '2FA' : '2FA yok'}</Badge></span></li>)}</ul>
        </Panel>
      </div>
      <Panel title="Güvenlik olayları" action={
        <form className="flex gap-2"><select name="t" defaultValue={sp.t ?? ''} aria-label="Olay türü" className={cn(inputCls, 'min-h-9 py-1')}><option value="">Tümü</option><option value="bad">Yalnızca riskli</option>{Object.entries(EV).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button className="text-sm text-neon">Filtrele</button></form>
      }>
        {d.events.length === 0 ? <Empty>Kayıt yok.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead className="text-left text-xs text-subtle"><tr><th className="py-1">Zaman</th><th>Olay</th><th>Kim</th><th>Cihaz</th><th>Ağ</th><th>Ayrıntı</th></tr></thead>
            <tbody>{d.events.map((e) => <tr key={e.id} className="border-t border-line"><td className="py-1.5 whitespace-nowrap">{fmtDT(e.at)}</td><td>{BAD.has(e.type) ? <Badge tone="danger">{EV[e.type] ?? e.type}</Badge> : EV[e.type] ?? e.type}</td><td>{e.who ?? '—'}</td><td>{e.agent ?? '—'}</td><td className="font-mono text-xs">{e.ipHash?.slice(0, 8) ?? '—'}</td><td className="text-muted">{e.detail ?? ''}</td></tr>)}</tbody></table></div>
        )}
        <p className="mt-2 text-xs text-subtle">Güvenlik olayları 90 gün saklanır.</p>
      </Panel>
      <Panel title="Yönetim işlemleri (denetim kaydı)" id="denetim">
        {d.audit.length === 0 ? <Empty>Kayıt yok.</Empty> : <ul className="grid gap-1 text-sm">{d.audit.map((a) => <li key={a.id}><span className="text-xs text-subtle">{fmtDT(a.at)}</span> · <span className="font-semibold">{a.action}</span> · {a.target}{a.detail ? <span className="text-muted"> · {a.detail}</span> : null}</li>)}</ul>}
      </Panel>
    </div>
  );
}
