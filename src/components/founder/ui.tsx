import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export const fmtN = (n: number) => new Intl.NumberFormat('tr-TR').format(n);
export const fmtDT = (d?: string | null, time = true) => (d ? new Date(d).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'medium', ...(time ? { timeStyle: 'short' } : {}) }) : '—');
export function ago(d?: string | null) {
  if (!d) return '—';
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'az önce';
  if (s < 3600) return `${Math.floor(s / 60)} dk önce`;
  if (s < 86400) return `${Math.floor(s / 3600)} sa önce`;
  return `${Math.floor(s / 86400)} gün önce`;
}

export function PageHead({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-[clamp(1.5rem,1.2rem+1.2vw,2.1rem)] font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-3xl text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="fcc-noprint flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className, pad = true, id }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean; id?: string }) {
  return (
    <section id={id} className={cn('fcc-card rounded-3xl border border-line bg-surface shadow-[var(--shadow-premium)]', className)}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <h2 className="font-display text-base font-semibold">{title}</h2>
          {action}
        </div>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

export function Kpi({ label, value, sub, tone, href }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: 'ok' | 'warn' | 'danger'; href?: string }) {
  const body = (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-subtle">{label}</p>
      <p className={cn('tabular mt-2 font-display text-[1.75rem] font-semibold leading-none', tone === 'ok' && 'text-ok', tone === 'warn' && 'text-warn', tone === 'danger' && 'text-danger')}>{value}</p>
      {sub && <p className="mt-2 text-xs text-muted">{sub}</p>}
    </>
  );
  const cls = 'fcc-card block rounded-3xl border border-line bg-surface p-5 shadow-[var(--shadow-premium)]';
  return href ? <Link href={href} className={cn(cls, 'transition-colors hover:border-line-strong')}>{body}</Link> : <div className={cls}>{body}</div>;
}

const TONE = {
  ok: 'border-ok/40 bg-ok/10 text-ok',
  warn: 'border-warn/40 bg-warn/10 text-warn',
  danger: 'border-danger/40 bg-danger/10 text-danger',
  info: 'border-electric/40 bg-electric/10 text-electric',
  muted: 'border-line-strong bg-surface-2 text-muted',
  neon: 'border-neon/40 bg-neon/10 text-neon',
};
export function Badge({ tone = 'muted', children, className }: { tone?: keyof typeof TONE; children: React.ReactNode; className?: string }) {
  return <span className={cn('inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold', TONE[tone], className)}>{children}</span>;
}

export function Note({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'ok' | 'danger'; children: React.ReactNode }) {
  const Icon = tone === 'ok' ? CheckCircle2 : tone === 'info' ? Info : AlertTriangle;
  return (
    <p role={tone === 'danger' ? 'alert' : 'note'} className={cn('mb-6 flex items-start gap-2 rounded-2xl border p-4 text-sm', tone === 'info' && 'border-electric/30 bg-electric/5', tone === 'warn' && 'border-warn/40 bg-warn/5', tone === 'ok' && 'border-ok/40 bg-ok/5', tone === 'danger' && 'border-danger/40 bg-danger/5')}>
      <Icon className={cn('mt-0.5 size-4 shrink-0', tone === 'info' && 'text-electric', tone === 'warn' && 'text-warn', tone === 'ok' && 'text-ok', tone === 'danger' && 'text-danger')} aria-hidden />
      <span className="text-muted [&_strong]:text-fg">{children}</span>
    </p>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">{children}</p>;
}

/** Yatay çubuk listesi (en çok … ). Değerler gerçek sayaçlardır. */
export function BarList({ rows, empty, unit = '' }: { rows: { key: string; count: number }[]; empty: string; unit?: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  const max = Math.max(...rows.map((r) => r.count));
  return (
    <ol className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <div className="relative min-w-0 overflow-hidden rounded-lg bg-surface-2 px-3 py-1.5">
            <div aria-hidden className="absolute inset-y-0 left-0 bg-neon/15" style={{ width: `${(r.count / max) * 100}%` }} />
            <span className="relative block truncate">{r.key}</span>
          </div>
          <span className="tabular font-semibold">{fmtN(r.count)}{unit}</span>
        </li>
      ))}
    </ol>
  );
}

/** Basit SVG sütun grafiği (JS gerektirmez; yazdırmada da görünür). */
export function Columns({ data, label, height = 140 }: { data: { x: string; y: number }[]; label: string; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.y));
  const total = data.reduce((a, d) => a + d.y, 0);
  return (
    <div>
      <div className="flex items-end gap-1" style={{ height }} role="img" aria-label={`${label}: toplam ${fmtN(total)}`}>
        {data.map((d) => (
          <div key={d.x} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${d.x}: ${fmtN(d.y)}`}>
            <span className="tabular text-[9px] text-subtle">{d.y || ''}</span>
            <div className="w-full rounded-t-md bg-[linear-gradient(180deg,var(--color-neon),var(--color-electric))]" style={{ height: `${Math.max(2, (d.y / max) * 100)}%`, opacity: d.y ? 1 : 0.2 }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-subtle"><span>{data[0]?.x}</span><span>{data[data.length - 1]?.x}</span></div>
    </div>
  );
}

export function Field({ label, children, hint, className }: { label: string; children: React.ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cn('grid gap-1.5 text-sm', className)}>
      <span className="font-semibold">{label}</span>
      {children}
      {hint && <span className="text-xs text-subtle">{hint}</span>}
    </label>
  );
}
export const inputCls = 'min-h-11 w-full rounded-xl border border-line-strong bg-surface-2 px-3 text-sm text-fg outline-none placeholder:text-subtle focus:border-neon/60';
export const btnCls = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors disabled:opacity-50';
export const btnPrimary = cn(btnCls, 'bg-[linear-gradient(110deg,#00B8FF,#00E5D4)] text-[#03121a]');
export const btnOutline = cn(btnCls, 'border border-line-strong hover:border-neon/60');
export const btnDanger = cn(btnCls, 'border border-danger/50 text-danger hover:bg-danger/10');

/** Sorgu dizesine filtre ekleyerek bağlantı üretir. */
export function qs(base: string, params: Record<string, string | undefined>) {
  const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

export function Flash({ m }: { m?: string }) {
  const MAP: Record<string, [string, 'ok' | 'danger' | 'warn']> = {
    ok: ['İşlem tamamlandı.', 'ok'], saved: ['Kaydedildi.', 'ok'], sent: ['Gönderildi.', 'ok'], deleted: ['Silindi.', 'ok'], reverted: ['Önceki sürüme geri alındı.', 'ok'], restored: ['Yedekten geri yüklendi. Önceki durum ayrıca saklandı.', 'ok'],
    sudo: ['Bu işlem için yeniden doğrulama gerekli.', 'warn'], founder: ['Kurucu hesabı üzerinde bu işlem yapılamaz.', 'danger'], confirm: ['Onay metni eşleşmedi.', 'danger'], invalid: ['Geçersiz giriş.', 'danger'], notfound: ['Kayıt bulunamadı.', 'danger'], self: ['Kendi oturumunuz için Çıkış kullanın.', 'warn'],
  };
  const v = m ? MAP[m] : undefined;
  return v ? <Note tone={v[1] === 'ok' ? 'ok' : v[1] === 'warn' ? 'warn' : 'danger'}>{v[0]}</Note> : null;
}
