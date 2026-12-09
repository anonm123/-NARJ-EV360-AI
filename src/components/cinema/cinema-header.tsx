'use client';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { LogoMark } from '@/components/site/logo';
import { NAV } from '@/lib/nav';

const QUICK = [
  { href: '/harita', label: 'Harita' },
  { href: '/rota', label: 'Rota' },
  { href: '/hesaplayici', label: 'Maliyet' },
  { href: '/filo', label: 'Filo' },
  { href: '/hakkimizda', label: 'Hakkımızda' },
];

export function CinemaHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
      <nav aria-label="Ana menü" className="mx-auto flex max-w-6xl items-center gap-2 rounded-full border border-[#0A1220]/10 bg-white/80 py-1.5 pl-2 pr-1.5 shadow-[0_10px_30px_-18px_rgba(10,18,32,0.5)] backdrop-blur-xl">
        <Link href="/" className="flex min-h-10 items-center gap-2 rounded-full pr-2" aria-label="NARJ ana sayfa">
          <LogoMark className="size-8" />
          <span className="font-display text-lg font-bold tracking-tight text-[#0A1220]">NARJ</span>
        </Link>
        <ul className="ml-auto hidden items-center md:flex">
          {QUICK.map((q) => (
            <li key={q.href}>
              <Link href={q.href} className="inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium text-[#3D536B] transition hover:bg-[#EEF2F5] hover:text-[#0A1220]">
                {q.label}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/giris" className="ml-auto hidden min-h-10 items-center rounded-full px-3.5 text-sm font-medium text-[#3D536B] hover:text-[#0A1220] sm:inline-flex md:ml-0">
          Giriş
        </Link>
        <Link href="/rota" className="ml-auto inline-flex min-h-10 items-center rounded-full bg-[#0A1220] px-4 text-sm font-semibold text-white transition hover:bg-[#16253A] sm:ml-0">
          Rotanı planla
        </Link>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="vitrin-menu" aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'} className="grid size-10 place-items-center rounded-full text-[#0A1220] hover:bg-[#EEF2F5] md:hidden">
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        </button>
      </nav>
      {open && (
        <div id="vitrin-menu" className="mx-auto mt-2 max-h-[75svh] max-w-6xl overflow-y-auto rounded-3xl border border-[#0A1220]/10 bg-white p-5 shadow-xl md:hidden">
          {NAV.map((g) => (
            <div key={g.label} className="mb-4 last:mb-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#6C819A]">{g.label}</p>
              <ul className="mt-2 grid grid-cols-2 gap-1">
                {g.items.map((i) => (
                  <li key={i.href}>
                    <Link href={i.href} onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-xl px-2 text-sm font-medium text-[#0A1220] hover:bg-[#EEF2F5]">
                      {i.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </header>
  );
}
