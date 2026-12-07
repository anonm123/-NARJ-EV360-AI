import Link from 'next/link';
import { Download } from 'lucide-react';
import { Badge, btnOutline, Empty, Flash, fmtDT, fmtN, ago, inputCls, PageHead, Panel } from '@/components/founder/ui';
import { loadDb } from '@/lib/server/founder-data';
import { isFounder, maskEmail } from '@/lib/server/founder';
import { cn } from '@/lib/utils';

export const metadata = { title: 'Kullanıcılar' };
type SP = { q?: string; role?: string; status?: string; sort?: string; m?: string };
const ROLE: Record<string, string> = { driver: 'Sürücü', fleet: 'Filo', operator: 'Operatör', admin: 'Yönetici' };

export default async function Users({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { rows, total } = await loadDb((db) => {
    const q = sp.q?.trim().toLocaleLowerCase('tr');
    const count = (arr: { userId: string | null }[]) => { const m = new Map<string, number>(); for (const x of arr) if (x.userId) m.set(x.userId, (m.get(x.userId) ?? 0) + 1); return m; };
    const veh = count(db.vehicles), rt = count(db.routes), res = count(db.reservations), tk = count(db.tickets);
    let list = db.users.filter((u) => {
      if (sp.role && u.role !== sp.role) return false;
      if (sp.status === 'askida' && !u.disabledAt) return false;
      if (sp.status === 'aktif' && u.disabledAt) return false;
      if (sp.status === 'mfa' && !u.mfaEnabledAt) return false;
      if (q && !`${u.name} ${u.email} ${u.company ?? ''} #${u.seq ?? ''}`.toLocaleLowerCase('tr').includes(q)) return false;
      return true;
    });
    const key = sp.sort === 'son' ? (u: (typeof list)[number]) => u.lastSeenAt ?? u.lastLoginAt ?? '' : (u: (typeof list)[number]) => u.createdAt;
    list = list.sort((a, b) => key(b).localeCompare(key(a)));
    return {
      total: db.users.length,
      rows: list.slice(0, 300).map((u) => ({ id: u.id, seq: u.seq, name: u.name, email: maskEmail(u.email), role: u.role, founder: isFounder(u), createdAt: u.createdAt, last: u.lastSeenAt ?? u.lastLoginAt, disabled: !!u.disabledAt, mfa: !!u.mfaEnabledAt, veh: veh.get(u.id) ?? 0, routes: rt.get(u.id) ?? 0, res: res.get(u.id) ?? 0, tickets: tk.get(u.id) ?? 0 })),
    };
  });
  return (
    <div className="grid gap-5">
      <PageHead title="Kullanıcılar" subtitle={`${fmtN(total)} kayıtlı hesap. Parolalar ve doğrulama anahtarları hiçbir zaman gösterilmez; e-postalar listede maskelenir.`} actions={<a className={btnOutline} href="/api/kurucu/export?type=users"><Download className="size-4" aria-hidden /> CSV</a>} />
      <Flash m={sp.m} />
      <Panel>
        <form className="grid gap-3 md:grid-cols-5" role="search">
          <input name="q" defaultValue={sp.q} placeholder="Ad, e-posta, kurum, #no" aria-label="Ara" className={cn(inputCls, 'md:col-span-2')} />
          <select name="role" defaultValue={sp.role ?? ''} aria-label="Rol" className={inputCls}><option value="">Tüm roller</option>{Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select name="status" defaultValue={sp.status ?? ''} aria-label="Durum" className={inputCls}><option value="">Tüm durumlar</option><option value="aktif">Aktif</option><option value="askida">Askıda</option><option value="mfa">2FA açık</option></select>
          <div className="flex gap-2"><select name="sort" defaultValue={sp.sort ?? ''} aria-label="Sıralama" className={inputCls}><option value="">Yeni kayıt</option><option value="son">Son etkinlik</option></select><button className={btnOutline}>Filtrele</button></div>
        </form>
      </Panel>
      <Panel pad={false}>
        {rows.length === 0 ? <div className="p-5"><Empty>{total === 0 ? 'Henüz kayıtlı kullanıcı yok.' : 'Filtreyle eşleşen kullanıcı yok.'}</Empty></div> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-subtle"><tr className="border-b border-line">{['No', 'Kullanıcı', 'Rol', 'Kayıt', 'Son etkinlik', 'Araç / Rota / Rez.', 'Talep', 'Durum'].map((h) => <th key={h} className="px-4 py-2 font-semibold">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {rows.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-2">
                    <td className="px-4 py-2.5 font-mono text-subtle">#{u.seq ?? '—'}</td>
                    <td className="px-4 py-2.5"><Link className="font-semibold hover:text-neon" href={`/kurucu/kullanicilar/${u.id}`}>{u.name}</Link><div className="text-xs text-subtle">{u.email}</div></td>
                    <td className="px-4 py-2.5">{ROLE[u.role]}{u.founder && <Badge tone="neon" className="ml-1">Kurucu</Badge>}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{fmtDT(u.createdAt, false)}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{u.last ? ago(u.last) : '—'}</td>
                    <td className="px-4 py-2.5 tabular-nums">{u.veh} / {u.routes} / {u.res}</td>
                    <td className="px-4 py-2.5 tabular-nums">{u.tickets}</td>
                    <td className="px-4 py-2.5"><div className="flex flex-wrap gap-1">{u.disabled ? <Badge tone="danger">Askıda</Badge> : <Badge tone="ok">Aktif</Badge>}{u.mfa && <Badge tone="info">2FA</Badge>}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
