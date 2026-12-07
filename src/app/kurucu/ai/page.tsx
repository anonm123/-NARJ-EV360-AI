import Link from 'next/link';
import { Bot } from 'lucide-react';
import { Badge, BarList, Note, PageHead, Panel } from '@/components/founder/ui';
import { SEV_TONE } from '@/components/founder/tones';
import { analyze, categoryBreakdown, topTerms } from '@/lib/founder/insights';
import { lastDays, summarize, topN } from '@/lib/founder/metrics-core';
import { loadDb } from '@/lib/server/founder-data';
import { STORAGE_BACKEND } from '@/lib/server/db';

export const metadata = { title: 'NARJ Founder AI' };
const AREA: Record<string, string> = { 'geri-bildirim': 'Geri bildirim', hata: 'Hata', kayip: 'Kullanıcı kaybı', buyume: 'Büyüme', gelir: 'Gelir', operator: 'Operatör', ozellik: 'Özellik', veri: 'Veri' };

export default async function FounderAi() {
  const d = await loadDb((db) => {
    const now = new Date();
    const s7 = summarize(db.metrics, lastDays(7, now));
    const s30 = summarize(db.metrics, lastDays(30, now));
    const count = (arr: { userId: string | null }[], id: string) => arr.filter((x) => x.userId === id).length;
    const insights = analyze({
      now,
      tickets: db.tickets,
      users: db.users.map((u) => ({ id: u.id, createdAt: u.createdAt, lastSeenAt: u.lastSeenAt, lastLoginAt: u.lastLoginAt, vehicles: count(db.vehicles, u.id), routes: count(db.routes, u.id), disabledAt: u.disabledAt })),
      errors: db.errors,
      crm: db.crm,
      zeroSearches: topN(s30.zero, 10),
      providerErrors: Object.entries(s7.providers).map(([key, v]) => ({ key, ...v })),
      ledgerCount: db.ledger.length,
      storagePersistent: STORAGE_BACKEND === 'redis',
      analyticsEvents: Object.values(s30.events).reduce((a, b) => a + b, 0) + Object.values(s30.searches).reduce((a, b) => a + b, 0),
    });
    return { insights, cats: categoryBreakdown(db.tickets).map(([key, count]) => ({ key, count })), terms: topTerms(db.tickets.map((t) => `${t.subject} ${t.messages[0]?.body ?? ''}`), 12).map((t) => ({ key: t.term, count: t.count })) };
  });
  return (
    <div className="grid gap-5">
      <PageHead title="NARJ Founder AI" subtitle="Kural tabanlı analiz ve öneri motoru. Yalnızca öneri üretir; hiçbir işlemi kendisi yapmaz, verileriniz dış bir yapay zekâ servisine gönderilmez." />
      <Note>Bu modül bir büyük dil modeli (LLM) değildir; gerçek kayıtlar üzerinde açıklanabilir kurallar çalıştırır ve her önerinin dayanağını gösterir. Bir LLM bağlamak ücretli servis ve veri aktarımı gerektirir — yalnızca onayınızla eklenebilir.</Note>
      <Panel title={<span className="inline-flex items-center gap-2"><Bot className="size-4 text-neon" aria-hidden /> Öneriler ({d.insights.length})</span>}>
        <ul className="grid gap-3">
          {d.insights.map((i) => (
            <li key={i.id} className="rounded-2xl border border-line p-4">
              <div className="mb-1 flex flex-wrap items-center gap-2"><Badge tone={SEV_TONE[i.severity]}>{i.severity === 'kritik' ? 'Kritik' : i.severity === 'uyari' ? 'Uyarı' : 'Bilgi'}</Badge><Badge>{AREA[i.area] ?? i.area}</Badge></div>
              <p className="font-semibold">{i.title}</p>
              <p className="mt-1 text-sm text-muted"><span className="text-subtle">Dayanak:</span> {i.evidence}</p>
              <p className="mt-1 text-sm"><span className="text-subtle">Öneri:</span> {i.suggestion}</p>
              {i.href && <Link href={i.href} className="mt-2 inline-block text-sm text-neon hover:underline">İlgili sayfaya git →</Link>}
            </li>
          ))}
        </ul>
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Geri bildirim kategorileri"><BarList rows={d.cats} empty="Henüz mesaj yok." /></Panel>
        <Panel title="Mesajlarda en sık geçen kelimeler"><BarList rows={d.terms} empty="Henüz mesaj yok." /></Panel>
      </div>
    </div>
  );
}
