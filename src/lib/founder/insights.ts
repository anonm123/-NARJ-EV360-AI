/**
 * NARJ Founder AI — KURAL TABANLI analiz motoru.
 * Büyük dil modeli veya dış yapay zekâ servisi KULLANMAZ; veriler sunucudan çıkmaz.
 * Yalnızca öneri üretir, hiçbir işlemi kendisi yapmaz.
 */
import type { CrmRecord, ErrorLog, Ticket } from '@/lib/server/db';
import { CATEGORY_LABEL } from './tickets-core';

export interface Insight {
  id: string;
  area: 'geri-bildirim' | 'hata' | 'kayip' | 'buyume' | 'gelir' | 'operator' | 'ozellik' | 'veri';
  severity: 'bilgi' | 'uyari' | 'kritik';
  title: string;
  evidence: string;
  suggestion: string;
  href?: string;
}

const STOP = new Set('ve veya ile için icin bir bu şu su o da de mi mı mu mü ama ancak gibi çok cok daha en ne neden nasıl nasil var yok olsun olsa olarak ben biz siz sen uygulama uygulamada narj lütfen lutfen merhaba teşekkürler tesekkurler istiyorum ediyorum keşke keske her hiç hic şey sey bunu buna olan oldu olur'.split(' '));

export function tokens(s: string): string[] {
  return s.toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w));
}

/** En sık geçen anlamlı kelimeler (talep metinlerinden). */
export function topTerms(texts: string[], n = 10) {
  const c = new Map<string, number>();
  for (const t of texts) for (const w of new Set(tokens(t))) c.set(w, (c.get(w) ?? 0) + 1);
  return [...c.entries()].filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr')).slice(0, n).map(([term, count]) => ({ term, count }));
}

const jaccard = (a: Set<string>, b: Set<string>) => {
  let i = 0;
  for (const x of a) if (b.has(x)) i++;
  return i / (a.size + b.size - i || 1);
};

/** Benzer şikâyet/hata taleplerini gruplar (kelime örtüşmesi ≥ %40). */
export function clusterSimilar(items: { id: string; text: string }[], threshold = 0.4) {
  const groups: { ids: string[]; sample: string; set: Set<string> }[] = [];
  for (const it of items) {
    const set = new Set(tokens(it.text));
    if (!set.size) continue;
    const g = groups.find((x) => jaccard(x.set, set) >= threshold);
    if (g) g.ids.push(it.id);
    else groups.push({ ids: [it.id], sample: it.text.slice(0, 90), set });
  }
  return groups.filter((g) => g.ids.length >= 2).sort((a, b) => b.ids.length - a.ids.length).map(({ ids, sample }) => ({ count: ids.length, ids, sample }));
}

export interface InsightInput {
  now: Date;
  tickets: Ticket[];
  users: { id: string; createdAt: string; lastSeenAt?: string; lastLoginAt?: string; vehicles: number; routes: number; disabledAt?: string }[];
  errors: ErrorLog[];
  crm: CrmRecord[];
  zeroSearches: { key: string; count: number }[];
  providerErrors: { key: string; ok: number; err: number }[];
  ledgerCount: number;
  storagePersistent: boolean;
  analyticsEvents: number;
}

export function analyze(x: InsightInput): Insight[] {
  const out: Insight[] = [];
  const day = 864e5;
  const t = x.now.getTime();

  if (!x.storagePersistent) out.push({ id: 'storage', area: 'veri', severity: 'kritik', title: 'Kayıtlar kalıcı değil', evidence: 'Sunucu geçici disk kullanıyor; her yeniden yayında kullanıcılar, mesajlar ve kurucu hesabı silinir.', suggestion: 'Ücretsiz Upstash Redis bağlayın (KV_REST_API_URL + KV_REST_API_TOKEN). Bu yapılmadan diğer analizler güvenilir değildir.', href: '/kurucu/sistem' });

  // Kritik hatalar
  const recentErrors = x.errors.filter((e) => t - new Date(e.lastAt).getTime() < 7 * day).sort((a, b) => (b.level === 'kritik' ? 1 : 0) - (a.level === 'kritik' ? 1 : 0) || b.count - a.count);
  for (const e of recentErrors.slice(0, 3)) out.push({ id: `err-${e.id}`, area: 'hata', severity: e.level === 'kritik' ? 'kritik' : 'uyari', title: `Tekrarlayan hata: ${e.where}`, evidence: `${e.count} kez · son: ${new Date(e.lastAt).toLocaleString('tr-TR')} · “${e.message.slice(0, 80)}”`, suggestion: 'Hata kaydını inceleyin; aynı yerde tekrarlıyorsa öncelikli düzeltin.', href: '/kurucu/sistem' });

  // Bekleyen kritik talepler
  const openCritical = x.tickets.filter((k) => k.status !== 'cozuldu' && (k.priority === 'kritik' || k.priority === 'yuksek'));
  if (openCritical.length) out.push({ id: 'open-critical', area: 'geri-bildirim', severity: openCritical.some((k) => k.priority === 'kritik') ? 'kritik' : 'uyari', title: `${openCritical.length} yüksek öncelikli talep yanıt bekliyor`, evidence: openCritical.slice(0, 3).map((k) => `#${k.no} ${k.subject}`).join(' · '), suggestion: 'Önce kritik olanları yanıtlayın; çözüldüğünde durumu “Çözüldü” yapın.', href: '/kurucu/gelen-kutusu?priority=kritik' });
  const slow = x.tickets.filter((k) => k.status === 'acik' && !k.repliedAt && t - new Date(k.createdAt).getTime() > 2 * day);
  if (slow.length) out.push({ id: 'slow', area: 'geri-bildirim', severity: 'uyari', title: `${slow.length} talep 48 saatten uzun süredir yanıtsız`, evidence: slow.slice(0, 3).map((k) => `#${k.no}`).join(', '), suggestion: 'Kısa bir “aldık, inceliyoruz” yanıtı bile kullanıcı kaybını azaltır.', href: '/kurucu/gelen-kutusu?status=acik' });

  // Özellik talepleri
  const featureTexts = x.tickets.filter((k) => k.category === 'ozellik' || k.category === 'oneri').map((k) => `${k.subject} ${k.messages[0]?.body ?? ''}`);
  const terms = topTerms(featureTexts, 5);
  if (terms.length) out.push({ id: 'features', area: 'ozellik', severity: 'bilgi', title: 'En çok istenen konular', evidence: terms.map((w) => `“${w.term}” (${w.count})`).join(', '), suggestion: 'Yol haritasında bu başlıkları önceliklendirin; talep sahiplerine geri dönüş yapın.', href: '/kurucu/gelen-kutusu?category=ozellik' });

  // Tekrarlanan şikâyetler
  const complaints = clusterSimilar(x.tickets.filter((k) => k.category === 'sikayet' || k.category === 'hata').map((k) => ({ id: k.id, text: `${k.subject} ${k.messages[0]?.body ?? ''}` })));
  for (const c of complaints.slice(0, 2)) out.push({ id: `cl-${c.ids[0]}`, area: 'geri-bildirim', severity: c.count >= 3 ? 'uyari' : 'bilgi', title: `Tekrarlanan şikâyet (${c.count} talep)`, evidence: `Örnek: “${c.sample}”`, suggestion: 'Aynı kök nedeni olabilir; tek düzeltmeyle birden çok kullanıcı memnun edilebilir.', href: '/kurucu/gelen-kutusu?category=sikayet' });

  // Kullanıcı kaybı sinyalleri
  const active = x.users.filter((u) => !u.disabledAt);
  if (active.length >= 5) {
    const seen = (u: InsightInput['users'][number]) => new Date(u.lastSeenAt ?? u.lastLoginAt ?? u.createdAt).getTime();
    const dormant = active.filter((u) => t - seen(u) > 30 * day && t - new Date(u.createdAt).getTime() > 30 * day);
    if (dormant.length / active.length >= 0.3) out.push({ id: 'dormant', area: 'kayip', severity: 'uyari', title: `Kullanıcıların %${Math.round((dormant.length / active.length) * 100)}'i 30 gündür girmedi`, evidence: `${dormant.length}/${active.length} hesap`, suggestion: 'Yeni özellik duyurusu gönderin (ticari değilse izin gerekmez); geri dönmeme nedenlerini kısa bir anketle sorun.', href: '/kurucu/duyurular' });
    const noVehicle = active.filter((u) => u.vehicles === 0 && t - new Date(u.createdAt).getTime() > day);
    if (noVehicle.length / active.length >= 0.5) out.push({ id: 'onboarding', area: 'kayip', severity: 'bilgi', title: 'Kayıt olanların çoğu araç eklemiyor', evidence: `${noVehicle.length}/${active.length} hesapta araç yok`, suggestion: 'Kayıttan hemen sonra araç seçimini öne çıkarın; araçsız kullanıcı kişisel hesaplardan yararlanamıyor.', href: '/kurucu/analitik' });
  } else {
    out.push({ id: 'small', area: 'buyume', severity: 'bilgi', title: 'Kullanıcı sayısı istatistiksel analiz için az', evidence: `${active.length} aktif hesap`, suggestion: 'Kayıp ve büyüme analizleri en az 5 aktif hesapla başlar. Erken erişim listesindekilere davet gönderin.' });
  }

  // Büyüme: sonuç bulunamayan aramalar
  if (x.zeroSearches.length) out.push({ id: 'zero', area: 'buyume', severity: 'bilgi', title: 'Kullanıcıların bulamadığı içerik', evidence: x.zeroSearches.slice(0, 5).map((z) => `“${z.key}” (${z.count})`).join(', '), suggestion: 'Bu aramalar için içerik veya özellik ekleyin; sık soruları uygulamaya yazın.', href: '/kurucu/analitik' });
  else if (x.analyticsEvents === 0) out.push({ id: 'no-analytics', area: 'veri', severity: 'bilgi', title: 'Uygulama içi kullanım verisi henüz yok', evidence: 'Anonim istatistik yalnızca izin veren kullanıcılardan gelir.', suggestion: 'Uygulama güncellemesi yayımlandıktan sonra veriler birikecek; sonuçları birkaç gün içinde değerlendirin.' });

  // Veri kaynakları
  for (const p of x.providerErrors) {
    const total = p.ok + p.err;
    if (total >= 10 && p.err / total >= 0.2) out.push({ id: `prov-${p.key}`, area: 'veri', severity: 'uyari', title: `${p.key} veri kaynağında hata oranı yüksek`, evidence: `${p.err}/${total} istek başarısız (7 gün)`, suggestion: 'Kaynak geçici olarak yoğun olabilir; sürerse önbellek süresini artırın veya kaynağı kapatın.', href: '/kurucu/istasyonlar' });
  }

  // Operatör ve iş birliği
  const pipeline = x.crm.filter((c) => !['kabul', 'ret'].includes(c.status));
  const overdue = pipeline.filter((c) => c.followUpAt && new Date(c.followUpAt).getTime() < t);
  if (overdue.length) out.push({ id: 'crm-overdue', area: 'operator', severity: 'uyari', title: `${overdue.length} görüşmenin takip tarihi geçti`, evidence: overdue.slice(0, 3).map((c) => c.company).join(', '), suggestion: 'Takip e-postası gönderin ve yeni takip tarihi belirleyin.', href: '/kurucu/crm' });
  const ops = x.crm.filter((c) => c.category === 'operator');
  if (!ops.length) out.push({ id: 'crm-ops', area: 'operator', severity: 'bilgi', title: 'Kayıtlı operatör görüşmesi yok', evidence: 'CRM’de operatör kategorisinde kayıt bulunmuyor.', suggestion: 'Canlı fiyat, rezervasyon ve ödeme özellikleri operatör anlaşması olmadan açılamaz; ilk hedef operatör görüşmelerini CRM’e ekleyin.', href: '/kurucu/crm' });

  // Gelir
  out.push({ id: 'revenue', area: 'gelir', severity: 'bilgi', title: 'Aktif gelir modeli yok', evidence: x.ledgerCount ? `${x.ledgerCount} elle girilmiş gelir/gider kaydı var.` : 'Gelir/gider kaydı girilmemiş.', suggestion: 'İlk gelir için en kısa yol kurumsal/filo pilotu: CRM’deki kurumsal adaylarla ücretli pilot teklifini görüşün. Ödeme almak için lisanslı ödeme kuruluşu gerekir.', href: '/kurucu/finans' });

  const order = { kritik: 0, uyari: 1, bilgi: 2 } as const;
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
}

/** Talep kategorilerine göre dağılım (geri bildirim özeti). */
export function categoryBreakdown(tickets: Ticket[]) {
  const m: Record<string, number> = {};
  for (const k of tickets) m[CATEGORY_LABEL[k.category]] = (m[CATEGORY_LABEL[k.category]] ?? 0) + 1;
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}
