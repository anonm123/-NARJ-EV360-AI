'use client';
import { useEffect, useRef, useState } from 'react';
import { useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react';
import { BatteryCharging, Zap } from 'lucide-react';
import { CarTop } from './vehicles';

/**
 * Gerçek bir rota planının kaydırmayla anlatımı.
 * Veri: canlı rota motorunun (OSRM karayolu + EPDK açık istasyon kaydı) 9 Aralık 2026'da
 * Konya → İstanbul, Kompakt SUV (64 kWh, %80 başlangıç) için ürettiği plandan alınmıştır.
 */
const TOTAL_KM = 699;
const LEGS: { km: number; socEnd: number; stop?: { kw: number; min: number; socTo: number } }[] = [
  { km: 224, socEnd: 17, stop: { kw: 180, min: 21, socTo: 80 } },
  { km: 452, socEnd: 16, stop: { kw: 180, min: 22, socTo: 80 } },
  { km: 684, socEnd: 15, stop: { kw: 400, min: 1, socTo: 20 } },
  { km: 699, socEnd: 16 },
];

type Seg = { charge: boolean; w: number; km0: number; km1: number; s0: number; s1: number; stop: number; caption: number };
const SEGS: Seg[] = (() => {
  const out: Seg[] = [];
  let km = 0;
  let soc = 80;
  LEGS.forEach((l, i) => {
    out.push({ charge: false, w: ((l.km - km) / TOTAL_KM) * 0.72, km0: km, km1: l.km, s0: soc, s1: l.socEnd, stop: -1, caption: i === 0 ? 0 : Math.min(i + 1, 3) });
    km = l.km;
    soc = l.socEnd;
    if (l.stop) {
      out.push({ charge: true, w: l.stop.min > 5 ? 0.08 : 0.04, km0: km, km1: km, s0: soc, s1: l.stop.socTo, stop: i, caption: Math.min(i + 1, 3) });
      soc = l.stop.socTo;
    }
  });
  return out;
})();
const SEG_TOTAL = SEGS.reduce((a, s) => a + s.w, 0);

interface Frame { km: number; soc: number; charging: number; caption: number; done: boolean }
function frameAt(p: number): Frame {
  const lead = 0.05;
  let t = Math.max(0, Math.min(1, (p - lead) / (1 - 2 * lead))) * SEG_TOTAL;
  for (const s of SEGS) {
    if (t <= s.w) {
      const f = s.w === 0 ? 1 : t / s.w;
      return { km: s.km0 + (s.km1 - s.km0) * f, soc: s.s0 + (s.s1 - s.s0) * f, charging: s.charge ? s.stop : -1, caption: s.caption, done: false };
    }
    t -= s.w;
  }
  return { km: TOTAL_KM, soc: 16, charging: -1, caption: 3, done: true };
}

const CAPTIONS = [
  { k: '01', t: 'Aracını seç, rotanı ver.', d: 'NARJ, aracının bataryasına ve tüketimine göre gerçek karayolu üzerinde enerjiyi hesaplar.' },
  { k: '02', t: 'Menzil bitmeden doğru DC durağı.', d: 'Duraklar EPDK açık kaydındaki gerçek hızlı şarj istasyonlarından seçilir.' },
  { k: '03', t: 'Her durakta süre ve enerji belli.', d: 'Kaç dakika, kaç kWh, varışta yüzde kaç — yola çıkmadan görürsün.' },
  { k: '04', t: 'Varışta %16 şarj. Sürpriz yok.', d: '699 km · 3 durak · toplam ≈ 8 saat, bunun 45 dakikası şarj.' },
];

const PATHS = {
  wide: { vb: '0 0 1600 900', d: 'M90 790 C 330 790, 330 300, 640 300 S 960 690, 1210 640 S 1420 190, 1540 170' },
  tall: { vb: '0 0 900 1600', d: 'M460 1560 C 460 1300, 140 1280, 170 1000 S 760 820, 720 560 S 240 330, 460 60' },
};

export function RouteStory() {
  const ref = useRef<HTMLElement>(null);
  const roadRef = useRef<SVGPathElement>(null);
  const carRef = useRef<SVGGElement>(null);
  const [mode, setMode] = useState<'wide' | 'tall'>('wide');
  const [len, setLen] = useState(0);
  const [stops, setStops] = useState<{ x: number; y: number }[]>([]);
  const [f, setF] = useState<Frame>(frameAt(0));
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  useEffect(() => {
    const mq = window.matchMedia('(min-aspect-ratio: 1/1)');
    const on = () => setMode(mq.matches ? 'wide' : 'tall');
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    const el = roadRef.current;
    if (!el) return;
    const L = el.getTotalLength();
    setLen(L);
    setStops(LEGS.filter((l) => l.stop).map((l) => { const pt = el.getPointAtLength((l.km / TOTAL_KM) * L); return { x: pt.x, y: pt.y }; }));
  }, [mode]);

  const place = (fr: Frame) => {
    const el = roadRef.current;
    const car = carRef.current;
    if (!el || !car || !len) return;
    const l = (fr.km / TOTAL_KM) * len;
    const a = el.getPointAtLength(Math.max(0, l - 1));
    const b = el.getPointAtLength(Math.min(len, l + 1));
    const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 90;
    const pt = el.getPointAtLength(l);
    car.setAttribute('transform', `translate(${pt.x} ${pt.y}) rotate(${ang})`);
  };

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    if (reduce) return;
    const fr = frameAt(v);
    place(fr);
    setF((o) => (Math.round(o.km) === Math.round(fr.km) && Math.round(o.soc) === Math.round(fr.soc) && o.charging === fr.charging && o.caption === fr.caption ? o : fr));
  });

  // İlk yerleşim / azaltılmış hareket: araç varışta gösterilir.
  useEffect(() => {
    const fr = reduce ? frameAt(1) : frameAt(scrollYProgress.get());
    place(fr);
    setF(fr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [len, reduce]);

  const P = PATHS[mode];
  const traveled = len ? (f.km / TOTAL_KM) * len : 0;
  const cap = CAPTIONS[f.caption];
  const soc = Math.round(f.soc);
  const low = soc < 20;
  const scale = mode === 'wide' ? 0.95 : 1.15;

  return (
    <section ref={ref} aria-labelledby="rota-hikaye" className={reduce ? 'relative bg-[#EEF2F5]' : 'relative h-[560vh] bg-[#EEF2F5]'}>
      <div className={reduce ? 'relative min-h-svh overflow-hidden' : 'sticky top-0 h-svh overflow-hidden'}>
        <svg viewBox={P.vb} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full" aria-hidden>
          <path d={P.d} fill="none" stroke="#C9D3DD" strokeWidth="118" strokeLinecap="round" />
          <path ref={roadRef} d={P.d} fill="none" stroke="#111A27" strokeWidth="96" strokeLinecap="round" />
          <path d={P.d} fill="none" stroke="#F7FAFC" strokeOpacity="0.7" strokeWidth="3" strokeDasharray="26 22" />
          {len > 0 && <path d={P.d} fill="none" stroke="#00E5D4" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${traveled} ${len}`} opacity="0.9" />}
          {stops.map((s, i) => {
            const active = f.charging === i;
            const passed = f.km >= LEGS[i].km;
            return (
              <g key={i} transform={`translate(${s.x} ${s.y})`}>
                {active && <circle r="90" fill="#00E5D4" opacity="0.18"><animate attributeName="r" values="60;110;60" dur="1.4s" repeatCount="indefinite" /></circle>}
                <g transform="translate(78 -78)">
                  <rect x="-30" y="-30" width="60" height="60" rx="16" fill={passed ? '#00E5D4' : '#F7FAFC'} stroke="#111A27" strokeWidth="3" />
                  <path d="M4 -18 L-10 4 H0 L-4 18 L10 -4 H0 Z" fill="#111A27" />
                </g>
              </g>
            );
          })}
          <g ref={carRef}>
            <g transform={`scale(${scale}) translate(-30 -60)`}>
              <CarTop width={60} height={120} />
            </g>
          </g>
        </svg>

        {/* Başlık / adım metni */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 px-5 pb-16 pt-24 sm:right-auto sm:max-w-4xl sm:px-10 sm:pr-40 lg:pt-28"
          style={{ background: 'radial-gradient(130% 100% at 0% 0%, #EEF2F5 55%, rgba(238,242,245,0) 100%)' }}>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#0A7C74]">Gerçek rota · Konya → İstanbul</p>
          <h2 id="rota-hikaye" className="mt-3 max-w-xl font-display text-[clamp(2rem,1.2rem+3.6vw,4.4rem)] font-bold uppercase leading-[0.9] tracking-[-0.03em] text-[#0A1220]">
            <span className="mr-3 text-[#9AAFC5]">{cap.k}</span>
            {cap.t}
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#3D536B]">{cap.d}</p>
        </div>

        {/* Gösterge paneli */}
        <div className="absolute bottom-5 left-5 right-5 z-10 sm:bottom-8 sm:left-auto sm:right-10 sm:w-[340px]">
          <div className="rounded-3xl border border-[#0A1220]/10 bg-white/85 p-5 shadow-[0_20px_60px_-30px_rgba(10,18,32,0.5)] backdrop-blur" role="status" aria-live="off">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-4xl font-bold tabular-nums text-[#0A1220]">{Math.round(f.km)}<span className="ml-1 text-base text-[#6C819A]">/ 699 km</span></span>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${f.charging >= 0 ? 'bg-[#00E5D4] text-[#0A1220]' : f.done ? 'bg-[#0A1220] text-white' : 'bg-[#EEF2F5] text-[#3D536B]'}`}>
                {f.charging >= 0 ? <BatteryCharging className="size-3.5" aria-hidden /> : <Zap className="size-3.5" aria-hidden />}
                {f.charging >= 0 ? `Şarj · ${LEGS[f.charging].stop!.kw} kW` : f.done ? 'Varış' : 'Sürüş'}
              </span>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-[#E1E8EF]">
                <div className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-150 ${low ? 'bg-[#FF5A6E]' : 'bg-gradient-to-r from-[#00B8FF] to-[#00E5D4]'}`} style={{ width: `${soc}%` }} />
              </div>
              <span className={`w-12 text-right font-display text-xl font-bold tabular-nums ${low ? 'text-[#C0192D]' : 'text-[#0A1220]'}`}>%{soc}</span>
            </div>
            <ol className="mt-4 grid grid-cols-3 gap-2 text-[11px] leading-tight text-[#3D536B]">
              {LEGS.filter((l) => l.stop).map((l, i) => (
                <li key={i} className={`rounded-xl border p-2 ${f.km >= l.km ? 'border-[#00E5D4] bg-[#E6FBF9]' : 'border-[#0A1220]/10'}`}>
                  <b className="block text-[#0A1220]">{l.km}. km</b>
                  %{LEGS[i].socEnd}→%{l.stop!.socTo} · {l.stop!.min} dk
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-2 px-1 text-[10.5px] leading-snug text-[#566A80]">
            Örnek plan: canlı rota motoru (OSRM + EPDK açık verisi), 9 Aralık 2026, Kompakt SUV 64 kWh. Süreler tahminidir.
          </p>
        </div>
      </div>
    </section>
  );
}
