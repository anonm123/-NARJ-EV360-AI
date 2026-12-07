'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Command, LogOut, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { logoutAction } from '@/app/actions/auth';
import { cn } from '@/lib/utils';
import { FCC_NAV } from './nav';

type Counts = { tickets: number; alerts: number };

/** Founder Control Center kabuğu: kenar menü, mobil çekmece, tema, komut menüsü (Ctrl/⌘+K). */
export function FounderShell({ name, theme: initialTheme, counts, children }: { name: string; theme: 'dark' | 'light'; counts: Counts; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [theme, setTheme] = useState(initialTheme);
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const active = (href: string) => (href === '/kurucu' ? pathname === '/kurucu' : pathname.startsWith(href));
  const all = useMemo(() => FCC_NAV.flatMap((g) => g.items), []);
  const results = useMemo(() => {
    const n = q.trim().toLocaleLowerCase('tr');
    return n ? all.filter((i) => `${i.label} ${i.keys}`.toLocaleLowerCase('tr').includes(n)) : all;
  }, [q, all]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((p) => !p);
      }
      if (e.key === 'Escape') setPalette(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (palette) setTimeout(() => input.current?.focus(), 10);
    else setQ('');
  }, [palette]);
  useEffect(() => setOpen(false), [pathname]);

  const toggleTheme = () => {
    const t = theme === 'dark' ? 'light' : 'dark';
    setTheme(t);
    document.cookie = `fcc_theme=${t}; path=/kurucu; max-age=31536000; samesite=lax`;
  };

  const nav = (
    <nav aria-label="Kurucu menüsü" className="space-y-6">
      {FCC_NAV.map((g) => (
        <div key={g.group}>
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-subtle">{g.group}</p>
          <ul className="space-y-1">
            {g.items.map((i) => {
              const badge = i.badge ? counts[i.badge] : 0;
              return (
                <li key={i.href}>
                  <Link href={i.href} aria-current={active(i.href) ? 'page' : undefined} className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors', active(i.href) ? 'bg-neon/10 text-fg shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-neon)_35%,transparent)]' : 'text-muted hover:bg-surface-2 hover:text-fg')}>
                    <i.icon className={cn('size-[18px] shrink-0', active(i.href) && 'text-neon')} aria-hidden />
                    <span className="flex-1">{i.label}</span>
                    {badge > 0 && <span className="tabular rounded-full bg-neon px-2 py-0.5 text-[11px] font-bold text-bg" aria-label={`${badge} okunmamış`}>{badge > 99 ? '99+' : badge}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="fcc min-h-[100svh] bg-bg text-fg" data-theme={theme}>
      <div className="lg:grid lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="fcc-noprint sticky top-0 hidden h-[100svh] flex-col overflow-y-auto border-r border-line bg-bg-2 px-3 py-5 lg:flex">
          <Brand />
          <button type="button" onClick={() => setPalette(true)} className="mx-1 mt-5 flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm text-subtle hover:text-fg">
            <Search className="size-4" aria-hidden /> Hızlı erişim <kbd className="ml-auto rounded border border-line px-1.5 text-[10px]">Ctrl K</kbd>
          </button>
          <div className="mt-6 flex-1">{nav}</div>
          <Footer name={name} theme={theme} onTheme={toggleTheme} />
        </aside>

        <div className="min-w-0">
          <header className="fcc-noprint sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
            <button type="button" aria-label="Menüyü aç" onClick={() => setOpen(true)} className="grid size-11 place-items-center rounded-xl border border-line"><Menu className="size-5" aria-hidden /></button>
            <Brand compact />
            <button type="button" aria-label="Hızlı erişim" onClick={() => setPalette(true)} className="ml-auto grid size-11 place-items-center rounded-xl border border-line"><Command className="size-5" aria-hidden /></button>
            <button type="button" aria-label={theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'} onClick={toggleTheme} className="grid size-11 place-items-center rounded-xl border border-line">{theme === 'dark' ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}</button>
          </header>
          <main id="icerik" className="px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</main>
        </div>
      </div>

      {open && (
        <div className="fcc-noprint fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Kurucu menüsü">
          <button type="button" aria-label="Menüyü kapat" className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[min(320px,86vw)] flex-col overflow-y-auto border-r border-line bg-bg-2 px-3 py-4">
            <div className="flex items-center justify-between"><Brand /><button type="button" aria-label="Kapat" onClick={() => setOpen(false)} className="grid size-11 place-items-center"><X className="size-5" aria-hidden /></button></div>
            <div className="mt-5 flex-1">{nav}</div>
            <Footer name={name} theme={theme} onTheme={toggleTheme} />
          </div>
        </div>
      )}

      {palette && (
        <div className="fcc-noprint fixed inset-0 z-[60] grid place-items-start bg-black/50 px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Hızlı erişim" onClick={() => setPalette(false)}>
          <div className="mx-auto w-full max-w-lg overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 border-b border-line px-4">
              <Search className="size-4 text-subtle" aria-hidden />
              <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bölüm veya işlem ara…" aria-label="Bölüm ara" className="min-h-13 flex-1 bg-transparent text-base outline-none placeholder:text-subtle"
                onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) { router.push(results[0].href); setPalette(false); } }} />
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-2">
              {results.length === 0 && <li className="p-4 text-sm text-muted">Sonuç yok.</li>}
              {results.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} onClick={() => setPalette(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm hover:bg-surface-2"><i.icon className="size-4 text-neon" aria-hidden />{i.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link href="/kurucu" className="flex min-h-11 items-center gap-3 px-2">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[linear-gradient(135deg,#00B8FF,#00E5D4)] font-display text-sm font-bold text-[#03121a]">N</span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate font-display text-[13px] font-bold tracking-[0.08em]">NARJ FOUNDER CONTROL CENTER</span>
        {!compact && <span className="block truncate text-[11px] text-subtle">Executive Intelligence & Operations Management</span>}
      </span>
    </Link>
  );
}

function Footer({ name, theme, onTheme }: { name: string; theme: 'dark' | 'light'; onTheme: () => void }) {
  return (
    <div className="mt-6 space-y-2 rounded-2xl border border-line bg-surface p-3">
      <p className="truncate text-sm font-semibold">{name}</p>
      <p className="text-xs text-subtle">Kurucu · iki adımlı doğrulama zorunlu</p>
      <div className="flex gap-2">
        <button type="button" onClick={onTheme} className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-line text-sm text-muted hover:text-fg">{theme === 'dark' ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}{theme === 'dark' ? 'Açık' : 'Koyu'}</button>
        <Link href="/panel" className="flex min-h-10 flex-1 items-center justify-center rounded-xl border border-line text-sm text-muted hover:text-fg">Panel</Link>
      </div>
      <form action={logoutAction}>
        <button type="submit" className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-line text-sm text-muted hover:text-fg"><LogOut className="size-4" aria-hidden /> Çıkış</button>
      </form>
    </div>
  );
}
