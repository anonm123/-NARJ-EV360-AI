/** Finans merkezi: gelir modelleri ve elle girilen gelir/gider kayıtları (saf işlevler). */
import type { LedgerEntry } from '@/lib/server/db';

/**
 * Gelir modelleri ve GERÇEK durumları. Hiçbiri aktif değildir: ödeme altyapısı yoktur.
 * Burada oran, fiyat veya projeksiyon TUTULMAZ (gizli iş bilgisi özel depoda).
 */
export const REVENUE_STREAMS: { key: string; label: string; status: 'pasif' | 'entegrasyon-bekliyor'; requirement: string }[] = [
  { key: 'premium', label: 'Premium üyelik / abonelik', status: 'entegrasyon-bekliyor', requirement: 'Lisanslı ödeme kuruluşu sözleşmesi + fiyat kararı' },
  { key: 'kurumsal', label: 'Kurumsal / filo SaaS', status: 'entegrasyon-bekliyor', requirement: 'Pilot müşteri sözleşmesi + faturalama' },
  { key: 'reklam', label: 'Reklam gelirleri', status: 'pasif', requirement: 'Reklam politikası + ticari ileti izinleri' },
  { key: 'isortakligi', label: 'İş ortaklığı gelirleri', status: 'pasif', requirement: 'İmzalı iş ortaklığı anlaşması' },
  { key: 'komisyon', label: 'Komisyon gelirleri', status: 'entegrasyon-bekliyor', requirement: 'Operatör anlaşması + ödeme altyapısı + hukuk görüşü' },
];
export const EXPENSE_CATEGORIES = ['Sunucu / barındırma', 'Alan adı', 'Yazılım / abonelik', 'Hukuk / danışmanlık', 'Pazarlama', 'Donanım', 'Diğer'];
export const INCOME_CATEGORIES = [...REVENUE_STREAMS.map((s) => s.label), 'Hibe / destek', 'Diğer'];

export function ledgerTotals(entries: LedgerEntry[], from: string, to: string) {
  const inRange = entries.filter((e) => e.date >= from && e.date <= to);
  const sum = (t: LedgerEntry['type']) => Math.round(inRange.filter((e) => e.type === t).reduce((a, e) => a + e.amountTry, 0) * 100) / 100;
  const income = sum('gelir');
  const expense = sum('gider');
  const byCategory = (t: LedgerEntry['type']) => {
    const m: Record<string, number> = {};
    for (const e of inRange.filter((x) => x.type === t)) m[e.category] = (m[e.category] ?? 0) + e.amountTry;
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };
  return { income, expense, net: Math.round((income - expense) * 100) / 100, count: inRange.length, incomeBy: byCategory('gelir'), expenseBy: byCategory('gider') };
}

export const fmtTry = (n: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 }).format(n);
