'use client';
import { Printer } from 'lucide-react';
import { btnOutline } from './ui';

/** Tarayıcının yazdır penceresi: "PDF olarak kaydet" ile rapor PDF'e aktarılır (sunucuya veri gönderilmez). */
export function PrintButton({ label = 'PDF / Yazdır' }: { label?: string }) {
  return <button type="button" onClick={() => window.print()} className={btnOutline}><Printer className="size-4" aria-hidden /> {label}</button>;
}
