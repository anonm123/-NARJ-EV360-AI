import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { sessionRevokeAction, userDeleteAction, userStatusAction } from '@/app/actions/founder';
import { Badge, btnDanger, btnOutline, Field, Flash, fmtDT, ago, inputCls, Kpi, Note, PageHead, Panel } from '@/components/founder/ui';
import { STATUS_TONE } from '@/components/founder/tones';
import { CATEGORY_LABEL, STATUS_LABEL } from '@/lib/founder/tickets-core';
import { loadDb } from '@/lib/server/founder-data';
import { isFounder } from '@/lib/server/founder';
import { ResetLinkButton } from '@/components/founder/reset-link';

export const metadata = { title: 'Kullanıcı' };
const ROLE: Record<string, string> = { driver: 'Sürücü', fleet: 'Filo', operator: 'Operatör', admin: 'Yönetici' };

export default async function UserDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const d = await loadDb((db) => {
    const u = db.users.find((x) => x.id === id);
    if (!u) return null;
    return {
      // Yalnızca gerekli alanlar: parola özeti, MFA anahtarı vb. sayfaya hiç taşınmaz.
      u: { id: u.id, seq: u.seq, name: u.name, email: u.email, company: u.company, role: u.role, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, lastSeenAt: u.lastSeenAt, disabledAt: u.disabledAt, mfa: !!u.mfaEnabledAt, consent: u.marketingConsentAt, founder: isFounder(u) },
      vehicles: db.vehicles.filter((v) => v.userId === id).map((v) => ({ id: v.id, label: `${v.nickname || 'Araç'} · ${v.batteryKwh} kWh` })),
      routes: db.routes.filter((r) => r.userId === id).length,
      reservations: db.reservations.filter((r) => r.userId === id).length,
      tickets: db.tickets.filter((t) => t.userId === id).map((t) => ({ id: t.id, no: t.no, subject: t.subject, category: t.category, status: t.status, createdAt: t.createdAt })),
      sessions: db.sessions.filter((s) => s.userId === id && s.kind !== 'mfa-pending' && new Date(s.expiresAt).getTime() > Date.now()).map((s) => ({ id: s.id, kind: s.kind ?? 'web', agent: s.agent, createdAt: s.createdAt, lastSeenAt: s.lastSeenAt })),
      security: db.security.filter((e) => e.userId === id).slice(-15).reverse(),
      audit: db.audit.filter((a) => a.target.includes(`#${u.seq ?? '∅'}`)).slice(-10).reverse(),
    };
  });
  if (!d) notFound();
  const { u } = d;
  const back = `/kurucu/kullanicilar/${u.id}`;
  return (
    <div className="grid gap-5">
      <Link href="/kurucu/kullanicilar" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" aria-hidden /> Kullanıcılar</Link>
      <PageHead title={`${u.name} · #${u.seq ?? '—'}`} subtitle={`${ROLE[u.role]}${u.company ? ` · ${u.company}` : ''} · kayıt ${fmtDT(u.createdAt, false)}`} />
      <Flash m={m} />
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Durum" value={u.disabledAt ? 'Askıda' : 'Aktif'} tone={u.disabledAt ? 'danger' : 'ok'} sub={u.disabledAt ? fmtDT(u.disabledAt) : undefined} />
        <Kpi label="Son etkinlik" value={u.lastSeenAt ? ago(u.lastSeenAt) : '—'} sub={u.lastLoginAt ? `son giriş ${fmtDT(u.lastLoginAt)}` : 'giriş kaydı yok'} />
        <Kpi label="Araç / Rota / Rezervasyon" value={`${d.vehicles.length} / ${d.routes} / ${d.reservations}`} />
        <Kpi label="Destek talebi" value={d.tickets.length} />
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="İletişim ve hesap">
          <dl className="grid gap-2 text-sm">
            <div className="flex flex-wrap items-center gap-2"><dt className="text-muted">E-posta:</dt><dd className="break-all">{u.email}</dd><Badge tone="warn">doğrulanmadı</Badge></div>
            <div className="flex items-center gap-2"><dt className="text-muted">Telefon:</dt><dd>toplanmıyor</dd></div>
            <div className="flex items-center gap-2"><dt className="text-muted">İki adımlı doğrulama:</dt><dd>{u.mfa ? <Badge tone="ok">Açık</Badge> : <Badge>Kapalı</Badge>}</dd></div>
            <div className="flex items-center gap-2"><dt className="text-muted">Ticari ileti izni:</dt><dd>{u.consent ? `Var (${fmtDT(u.consent, false)})` : 'Yok'}</dd></div>
            <div className="flex items-center gap-2"><dt className="text-muted">Üyelik:</dt><dd>Ücretsiz (ücretli üyelik henüz yok)</dd></div>
          </dl>
          <p className="mt-3 text-xs text-subtle">E-posta doğrulama altyapısı (e-posta gönderim servisi) henüz kurulmadı; bu nedenle hiçbir adres “doğrulanmış” gösterilmez.</p>
        </Panel>
        <Panel title="Araçlar">
          {d.vehicles.length === 0 ? <p className="text-sm text-muted">Kayıtlı araç yok.</p> : <ul className="grid gap-1 text-sm">{d.vehicles.map((v) => <li key={v.id}>{v.label}</li>)}</ul>}
          <p className="mt-2 text-xs text-subtle">Plaka bilgisi bu ekranda gösterilmez (veri en aza indirme).</p>
        </Panel>
        <Panel title="Destek talepleri ve geri bildirimler">
          {d.tickets.length === 0 ? <p className="text-sm text-muted">Talep yok.</p> : (
            <ul className="grid gap-2 text-sm">{d.tickets.map((t) => <li key={t.id} className="flex flex-wrap items-center gap-2"><Link className="hover:text-neon" href={`/kurucu/gelen-kutusu/${t.id}`}>#{t.no} {t.subject}</Link><Badge>{CATEGORY_LABEL[t.category]}</Badge><Badge tone={STATUS_TONE[t.status]}>{STATUS_LABEL[t.status]}</Badge></li>)}</ul>
          )}
        </Panel>
        <Panel title="Açık oturumlar">
          {d.sessions.length === 0 ? <p className="text-sm text-muted">Açık oturum yok.</p> : (
            <ul className="grid gap-2 text-sm">
              {d.sessions.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>{s.kind === 'mobile' ? 'Mobil uygulama' : 'Web'} · {s.agent ?? 'bilinmiyor'} · {s.lastSeenAt ? ago(s.lastSeenAt) : fmtDT(s.createdAt)}</span>
                  {!u.founder && <form action={sessionRevokeAction}><input type="hidden" name="sid" value={s.id} /><input type="hidden" name="back" value={back} /><button className="text-xs text-danger hover:underline">Sonlandır</button></form>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Güvenlik olayları (son 15)">
          {d.security.length === 0 ? <p className="text-sm text-muted">Kayıt yok.</p> : <ul className="grid gap-1 text-xs">{d.security.map((e) => <li key={e.id}><span className="text-subtle">{fmtDT(e.at)}</span> · {e.type}{e.agent ? ` · ${e.agent}` : ''}{e.detail ? ` · ${e.detail}` : ''}</li>)}</ul>}
        </Panel>
        <Panel title="Yönetim işlemleri">
          {u.founder ? <Note>Kurucu hesabı bu ekrandan değiştirilemez.</Note> : (
            <div className="grid gap-5">
              {!u.disabledAt && (
                <div className="grid gap-2">
                  <p className="text-sm font-semibold">Parola sıfırlama</p>
                  <p className="text-xs text-muted">Kullanıcı parolasını unuttuysa tek kullanımlık bağlantı oluşturun ve {u.email} adresine gönderin. Yeni parola belirlenince tüm oturumları kapanır; iki adımlı doğrulama açıksa açık kalır.</p>
                  <ResetLinkButton userId={u.id} back={`/kurucu/kullanicilar/${u.id}`} />
                </div>
              )}
              <form action={userStatusAction} className="grid gap-2 border-t border-line pt-4">
                <input type="hidden" name="id" value={u.id} />
                <input type="hidden" name="op" value={u.disabledAt ? 'activate' : 'suspend'} />
                {!u.disabledAt && <Field label="Askıya alma gerekçesi (denetim kaydına)"><input name="reason" maxLength={200} className={inputCls} /></Field>}
                <button className={u.disabledAt ? btnOutline : btnDanger}>{u.disabledAt ? 'Hesabı yeniden etkinleştir' : 'Hesabı askıya al'}</button>
              </form>
              <form action={userDeleteAction} className="grid gap-2 border-t border-line pt-4">
                <input type="hidden" name="id" value={u.id} />
                <Field label="Kalıcı silme — onay için kullanıcının e-postasını yazın" hint="Geri alınamaz. Yeniden doğrulama ister; tüm kişisel veriler silinir veya anonimleştirilir."><input name="confirm" autoComplete="off" className={inputCls} /></Field>
                <button className={btnDanger}>Hesabı ve verilerini sil</button>
              </form>
            </div>
          )}
        </Panel>
      </div>
      {d.audit.length > 0 && (
        <Panel title="Bu kullanıcıyla ilgili yönetim kayıtları">
          <ul className="grid gap-1 text-xs">{d.audit.map((a) => <li key={a.id}><span className="text-subtle">{fmtDT(a.at)}</span> · {a.action}{a.detail ? ` · ${a.detail}` : ''}</li>)}</ul>
        </Panel>
      )}
    </div>
  );
}
