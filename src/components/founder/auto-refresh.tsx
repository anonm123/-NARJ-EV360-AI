'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

/** Canlı görünüm: sayfa görünürken verileri belirli aralıkla sunucudan yeniden çeker. */
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  const [at, setAt] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') {
        router.refresh();
        setAt(new Date());
      }
    }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return <span className="text-xs text-subtle" aria-live="polite">Canlı · {seconds} sn’de bir yenilenir · son: {at.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>;
}
