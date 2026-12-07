import { Download } from 'lucide-react';
import { ledgerAddAction, ledgerDeleteAction } from '@/app/actions/founder';
import { ActionForm } from '@/components/founder/action-form';
import { Badge, btnOutline, Empty, Field, Flash, fmtDT, inputCls, Kpi, Note, PageHead, Panel } from '@/components/founder/ui';
import { EXPENSE_CATEGORIES, fmtTry, INCOME_CATEGORIES, ledgerTotals, REVENUE_STREAMS } from '@/lib/founder/finance';
import { trDay } from '@/lib/founder/metrics-core';
import { loadDb } from '@/lib/server/founder-data';

export const metadata = { title: 'Finans' };

export default async function Finance({ searchParams }: { searchParams: Promise<{ m?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const today = trDay();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? '') ? sp.from! : `${today.slice(0, 4)}-01-01`;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? '') ? sp.to! : today;
  const d = await loadDb((db) => ({ ledger: [...db.ledger].sort((a, b) => b.date.localeCompare(a.date)), totals: ledgerTotals(db.ledger, from, to) }));
  return (
    <div className="grid gap-5">
      <PageHead title="Finans" subtitle="Yalnızca sizin elle girdiğiniz gerçek gelir/gider kayıtları. Banka, kart veya ödeme bilgisi saklanmaz." actions={<a className={btnOutline} href="/api/kurucu/export?type=ledger"><Download className="size-4" aria-hidden /> CSV</a>} />
      <Flash m={sp.m} />
      <Note>Ödeme altyapısı bağlı değildir; uygulama üzerinden hiçbir gelir elde edilmemektedir. Aşağıdaki gelir modellerinin hiçbiri aktif değildir ve gerçek gelir gibi gösterilmez.</Note>
      <Panel title="Gelir modelleri — gerçek durum">
        <ul className="grid gap-2 text-sm">
          {REVENUE_STREAMS.map((s) => (
            <li key={s.key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2">
              <span className="font-semibold">{s.label}</span>
              <span className="flex flex-wrap items-center gap-2"><Badge tone={s.status === 'pasif' ? 'muted' : 'warn'}>{s.status === 'pasif' ? 'Pasif' : 'Entegrasyon bekliyor'}</Badge><span className="text-xs text-subtle">Gerekli: {s.requirement}</span></span>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel>
        <form className="flex flex-wrap items-end gap-3">
          <Field label="Başlangıç"><input type="date" name="from" defaultValue={from} className={inputCls} /></Field>
          <Field label="Bitiş"><input type="date" name="to" defaultValue={to} className={inputCls} /></Field>
          <button className={btnOutline}>Uygula</button>
        </form>
      </Panel>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Gelir" value={fmtTry(d.totals.income)} tone="ok" />
        <Kpi label="Gider" value={fmtTry(d.totals.expense)} tone={d.totals.expense ? 'warn' : undefined} />
        <Kpi label="Net" value={fmtTry(d.totals.net)} tone={d.totals.net < 0 ? 'danger' : undefined} />
        <Kpi label="Kayıt" value={d.totals.count} sub={`${from} → ${to}`} />
      </section>
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Panel title="Kayıtlar" pad={false}>
          {d.ledger.length === 0 ? <div className="p-5"><Empty>Henüz kayıt yok. Sunucu, alan adı gibi giderlerinizi sağdaki formdan ekleyebilirsiniz.</Empty></div> : (
            <ul className="divide-y divide-line">
              {d.ledger.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm md:px-5">
                  <span className="min-w-0"><Badge tone={e.type === 'gelir' ? 'ok' : 'warn'}>{e.type === 'gelir' ? 'Gelir' : 'Gider'}</Badge> <span className="ml-1">{e.category}</span>{e.note && <span className="text-subtle"> — {e.note}</span>}<span className="block text-xs text-subtle">{fmtDT(e.date, false)}</span></span>
                  <span className="flex items-center gap-3"><span className="font-semibold tabular-nums">{e.type === 'gider' ? '−' : '+'}{fmtTry(e.amountTry)}</span><form action={ledgerDeleteAction}><input type="hidden" name="id" value={e.id} /><button className="text-xs text-danger hover:underline">Sil</button></form></span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Kayıt ekle">
          <ActionForm action={ledgerAddAction} submit="Ekle">
            <Field label="Tür"><select name="type" className={inputCls}><option value="gider">Gider</option><option value="gelir">Gelir</option></select></Field>
            <Field label="Kategori" hint="Türle uyumlu kategori seçin.">
              <select name="category" className={inputCls}>
                <optgroup label="Gider">{EXPENSE_CATEGORIES.map((c) => <option key={`g-${c}`} value={c}>{c}</option>)}</optgroup>
                <optgroup label="Gelir">{INCOME_CATEGORIES.filter((c) => !EXPENSE_CATEGORIES.includes(c)).map((c) => <option key={`i-${c}`} value={c}>{c}</option>)}</optgroup>
              </select>
            </Field>
            <Field label="Tutar (TL)"><input name="amountTry" type="number" min="0.01" step="0.01" required className={inputCls} /></Field>
            <Field label="Tarih"><input name="date" type="date" defaultValue={today} required className={inputCls} /></Field>
            <Field label="Not"><input name="note" maxLength={300} className={inputCls} /></Field>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
