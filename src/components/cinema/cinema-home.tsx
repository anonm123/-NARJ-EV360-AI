'use client';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowRight, ArrowUpRight, Building2, MousePointer2, Route, Truck } from 'lucide-react';
import { CarSide, CarTop, Charger } from './vehicles';
import { RouteStory } from './route-story';

const INK = '#0A1220';

/* ───────────── 1 · Açılış ───────────── */
function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const carY = useTransform(scrollYProgress, [0, 1], ['0vh', '-110vh']);
  const dash = useTransform(scrollYProgress, [0, 1], [0, -900]);
  const textX = useTransform(scrollYProgress, [0, 1], ['0%', '-12%']);
  const hint = useTransform(scrollYProgress, [0, 0.15], [1, 0]);

  return (
    <section ref={ref} className="relative h-[150vh] bg-[#EEF2F5]" aria-labelledby="vitrin-baslik">
      <div className="sticky top-0 grid h-svh grid-rows-[auto_1fr] overflow-hidden lg:grid-cols-[1.15fr_1fr] lg:grid-rows-1">
        <motion.div style={reduce ? undefined : { x: textX }} className="relative z-10 flex flex-col justify-end px-5 pb-6 pt-24 sm:px-10 lg:pb-16">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#0A7C74]">NARJ · Yolun Akıllı Gücü</p>
          <h1 id="vitrin-baslik" className="mt-4 font-display text-[clamp(3rem,1.4rem+7.4vw,8.6rem)] font-bold uppercase leading-[0.84] tracking-[-0.045em]" style={{ color: INK }}>
            Her<br />kilometrede<br />
            <span className="bg-gradient-to-r from-[#0094CC] to-[#00B8A9] bg-clip-text text-transparent">doğru şarj.</span>
          </h1>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-[#3D536B] sm:text-base">
            Türkiye&apos;deki tüm lisanslı şarj ağlarını tarafsız biçimde tek haritada toplar, aracına göre rotayı ve enerjiyi planlar. Elektrikli araç sürücüleri, filolar ve operatörler için.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/rota" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#0A1220] px-6 text-sm font-semibold text-white transition hover:bg-[#16253A]">
              Rotanı planla <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/harita" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[#0A1220]/20 px-6 text-sm font-semibold text-[#0A1220] transition hover:bg-white">
              Şarj haritası
            </Link>
          </div>
        </motion.div>

        {/* Kuşbakışı yol + araç */}
        <div className="relative overflow-hidden bg-[#E3E9EF] lg:bg-[#E6ECF2]">
          <div aria-hidden className="absolute inset-y-0 left-1/2 w-[min(46%,220px)] -translate-x-1/2 bg-[#111A27]" />
          <svg aria-hidden className="absolute inset-y-0 left-1/2 h-full w-4 -translate-x-1/2" preserveAspectRatio="none">
            <motion.line x1="8" y1="0" x2="8" y2="100%" stroke="#F7FAFC" strokeOpacity="0.75" strokeWidth="3" strokeDasharray="28 24" style={reduce ? undefined : { strokeDashoffset: dash }} />
          </svg>
          <motion.div style={reduce ? undefined : { y: carY }} className="absolute left-1/2 top-1/2 w-[clamp(56px,9vw,96px)] -translate-x-[70%] -translate-y-1/2">
            <CarTop className="h-auto w-full drop-shadow-[0_18px_24px_rgba(10,18,32,0.35)]" />
          </motion.div>
          <div className="absolute right-4 top-24 hidden max-w-[220px] text-right sm:block lg:right-8">
            <p className="font-display text-[11px] font-bold uppercase leading-snug tracking-[0.25em] text-[#3D536B]">
              Resmî veri<br />Araca özel plan<br />Tarafsız harita
            </p>
          </div>
          <motion.p style={{ opacity: hint }} className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white/80 px-4 py-2 text-xs font-semibold text-[#0A1220] backdrop-blur">
            <MousePointer2 className="size-3.5" aria-hidden /> Kaydır, yolculuk başlasın
          </motion.p>
        </div>
      </div>
    </section>
  );
}

/* ───────────── 3 · Tek platform (yandan görünüm) ───────────── */
const FEATURES = [
  { t: 'Şarj haritası', d: 'EPDK resmî kaydı, kayıt başına kaynak', href: '/harita' },
  { t: 'Rota ve enerji', d: 'Gerçek karayolu, araca özel durak planı', href: '/rota' },
  { t: 'Maliyet ve süre', d: 'Şarj eğrisi ve kayıplarla hesap', href: '/hesaplayici' },
  { t: 'Araç garajı', d: 'Togg dâhil kaynaklı araç profilleri', href: '/garaj' },
  { t: 'Karbon analitiği', d: 'Fosil yakıtla şeffaf karşılaştırma', href: '/analitik' },
  { t: 'NARJ Asistan', d: 'Kural tabanlı, uydurmayan yardımcı', href: '/asistan' },
];

function Platform() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const [p, setP] = useState(reduce ? 1 : 0);
  useMotionValueEvent(scrollYProgress, 'change', (v) => { if (!reduce) setP(v); });
  const bgX = useTransform(scrollYProgress, [0, 1], ['8%', '-46%']);

  const drive = Math.min(1, p / 0.45);
  const ease = 1 - Math.pow(1 - drive, 3);
  const carX = -520 + ease * 1000; // 480'de durur
  const cable = Math.max(0, Math.min(1, (p - 0.47) / 0.12));
  const fill = Math.max(0, Math.min(1, (p - 0.58) / 0.25));
  const show = p > 0.6 || reduce;

  return (
    <section ref={ref} aria-labelledby="platform-baslik" className={reduce ? 'relative bg-white py-24' : 'relative h-[320vh] bg-white'}>
      <div className={reduce ? 'relative' : 'sticky top-0 flex h-svh flex-col justify-center overflow-hidden'}>
        <motion.p aria-hidden style={reduce ? undefined : { x: bgX }} className="pointer-events-none absolute top-[14%] whitespace-nowrap font-display text-[clamp(6rem,2rem+16vw,20rem)] font-bold uppercase leading-none tracking-[-0.05em] text-transparent [-webkit-text-stroke:2px_#D5DEE7]">
          Tek platform · tek karar
        </motion.p>
        <div className="relative z-10 px-5 sm:px-10">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#0A7C74]">Bütünleşik mobilite katmanı</p>
          <h2 id="platform-baslik" className="mt-3 max-w-3xl font-display text-[clamp(2rem,1.2rem+3.6vw,4.4rem)] font-bold uppercase leading-[0.9] tracking-[-0.03em]" style={{ color: INK }}>
            Şarj bulmanın ötesinde.
          </h2>
        </div>
        <svg viewBox="0 0 1200 380" className="relative z-10 mt-4 w-full" aria-hidden>
          <line x1="0" y1="331" x2="1200" y2="331" stroke="#0A1220" strokeOpacity="0.15" strokeWidth="2" />
          <g transform="translate(900 74)">
            <Charger level={fill} />
          </g>
          <path d="M910 230 C 880 330, 860 330, 852 278" fill="none" stroke="#0A1220" strokeWidth="7" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - cable} />
          <g transform={`translate(${carX} 189)`}>
            <CarSide wheelRotate={ease * 1080} charging={cable >= 1} />
          </g>
          {fill > 0 && (
            <text x="960" y="60" textAnchor="middle" className="font-display" fontSize="30" fontWeight="700" fill="#0A1220">
              %{Math.round(20 + fill * 60)}
            </text>
          )}
        </svg>
        <ul className={`relative z-10 mx-5 mt-2 grid grid-cols-2 gap-2 transition-all duration-700 sm:mx-10 sm:gap-3 lg:grid-cols-6 ${show ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`}>
          {FEATURES.map((x) => (
            <li key={x.t}>
              <Link href={x.href} className="group flex h-full flex-col rounded-2xl border border-[#0A1220]/10 bg-[#F4F7FA] p-3 transition hover:border-[#00B8A9] sm:p-4">
                <span className="flex items-center justify-between text-sm font-bold text-[#0A1220]">
                  {x.t} <ArrowUpRight className="size-4 text-[#6C819A] transition group-hover:text-[#0A7C74]" aria-hidden />
                </span>
                <span className="mt-1 text-xs leading-snug text-[#566A80]">{x.d}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className={`relative z-10 mx-5 mt-3 text-xs text-[#566A80] transition-opacity duration-700 sm:mx-10 ${show ? 'opacity-100' : 'opacity-0'}`}>
          <b className="text-[#9A5600]">Yol haritası:</b> operatör entegrasyonu (OCPI) · canlı müsaitlik · rezervasyon · tek uygulamada ödeme · NARJ Card. Bunlar operatör anlaşması ve lisanslı ödeme kuruluşu gerektirir; bugün aktif değildir.
        </p>
      </div>
    </section>
  );
}

/* ───────────── 4 · Türkiye ağı (gece) ───────────── */
interface CityPt { x: number; y: number; name: string }
const STATS = [
  { n: 506372, l: 'elektrikli araç', s: 'EPDK, Ekim 2026' },
  { n: 49703, l: 'şarj soketi', s: 'EPDK, Ekim 2026' },
  { n: 179, l: 'lisanslı şarj ağı işletmecisi', s: 'EPDK, 11 Kasım 2026' },
];
function Network({ turkey, size, cities }: { turkey: string; size: { width: number; height: number }; cities: CityPt[] }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const [p, setP] = useState(reduce ? 1 : 0);
  useMotionValueEvent(scrollYProgress, 'change', (v) => { if (!reduce) setP(v); });

  const ordered = useMemo(() => [...cities].sort((a, b) => a.x - b.x), [cities]);
  const links = useMemo(() => {
    const out: { a: CityPt; b: CityPt; k: number }[] = [];
    ordered.forEach((c, i) => {
      const near = ordered.map((o, j) => ({ j, d: (o.x - c.x) ** 2 + (o.y - c.y) ** 2 })).filter((o) => o.j < i).sort((a, b) => a.d - b.d).slice(0, 2);
      near.forEach((o) => out.push({ a: ordered[o.j], b: c, k: i }));
    });
    return out;
  }, [ordered]);
  const reveal = Math.min(1, p / 0.7);
  const shown = Math.round(reveal * ordered.length);
  const count = Math.min(1, Math.max(0, (p - 0.15) / 0.6));
  const e = 1 - Math.pow(1 - count, 3);

  return (
    <section ref={ref} aria-labelledby="ag-baslik" className={reduce ? 'relative bg-[#041427] py-24' : 'relative h-[280vh] bg-[#041427]'}>
      <div className={reduce ? 'relative' : 'sticky top-0 h-svh overflow-hidden'} style={{ background: 'radial-gradient(120% 80% at 50% 110%, #0A4C86 0%, #072A52 40%, #041427 75%)' }}>
        <div aria-hidden className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:48px_48px]" />
        <div className="relative z-10 px-5 pt-24 text-center sm:px-10 lg:pt-28">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#00E5D4]">Türkiye geneli</p>
          <h2 id="ag-baslik" className="mx-auto mt-3 max-w-4xl font-display text-[clamp(2.2rem,1.2rem+4.4vw,5.6rem)] font-bold uppercase leading-[0.88] tracking-[-0.035em] text-white">
            Parçalı şarj ağı.<br /><span className="text-[#00E5D4]">Tek akıllı katman.</span>
          </h2>
        </div>
        <svg viewBox={`0 0 ${size.width} ${size.height}`} className="relative z-10 mx-auto mt-4 w-[min(94vw,1100px)]" aria-hidden>
          <defs>
            <radialGradient id="nw-dot"><stop offset="0" stopColor="#00E5D4" /><stop offset="1" stopColor="#00E5D4" stopOpacity="0" /></radialGradient>
          </defs>
          <path d={turkey} fill="#0B3A66" fillOpacity="0.55" stroke="#4FD8FF" strokeOpacity="0.55" strokeWidth="1.5" />
          {links.map((l, i) => (
            <line key={i} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} stroke="#00E5D4" strokeWidth="1" strokeOpacity={l.k < shown ? 0.45 : 0} style={{ transition: 'stroke-opacity .5s' }} />
          ))}
          {ordered.map((c, i) => (
            <g key={c.name} style={{ opacity: i < shown ? 1 : 0, transition: 'opacity .5s' }}>
              <circle cx={c.x} cy={c.y} r="14" fill="url(#nw-dot)" opacity="0.5" />
              <circle cx={c.x} cy={c.y} r="3.2" fill="#E8FFFD" />
            </g>
          ))}
        </svg>
        <div className="relative z-10 mx-auto mt-2 grid max-w-4xl grid-cols-3 gap-3 px-5 text-center sm:px-10">
          {STATS.map((s) => (
            <div key={s.l}>
              <p className="font-display text-[clamp(1.5rem,0.9rem+2.6vw,3.4rem)] font-bold tabular-nums leading-none text-white">{Math.round(s.n * e).toLocaleString('tr-TR')}</p>
              <p className="mt-1 text-xs text-[#BFD6EA] sm:text-sm">{s.l}</p>
              <p className="text-[10px] text-[#7FA3C4]">{s.s}</p>
            </div>
          ))}
        </div>
        <p className="relative z-10 mx-auto mt-4 max-w-3xl px-5 text-center text-[11px] leading-snug text-[#7FA3C4]">
          Noktalar 81 il merkezini gösterir, istasyon konumu değildir. Kaynak: EPDK Şarj Hizmeti Piyasası Aylık İstatistikleri ve lisans listesi.
        </p>
      </div>
    </section>
  );
}

/* ───────────── 5 · Kimin için ───────────── */
const AUDIENCE = [
  { icon: Route, k: '01', t: 'Sürücüler', d: 'Tarafsız harita, araca özel rota, gerçek şarj maliyeti. Çekirdek özellikler ücretsiz; konum ve rehber izni istemez.', href: '/rota', cta: 'Rotanı planla', tag: 'Çalışıyor' },
  { icon: Truck, k: '02', t: 'Filolar', d: 'Araç bazlı enerji ve maliyet planı, raporlama. Kurumsal paket pilot aşamasında; demo panel ile inceleyebilirsiniz.', href: '/filo', cta: 'Filo çözümü', tag: 'Demo' },
  { icon: Building2, k: '03', t: 'Operatörler', d: 'Yol üzerindeki yeni sürücüye görünürlük, istasyon veri kalitesi raporu ve OCPI ile entegrasyon. Pilot programına başvurun.', href: '/is-ortakligi', cta: 'Pilot programı', tag: 'Pilot' },
];
function Audience() {
  return (
    <section aria-labelledby="kimin-baslik" className="bg-[#EEF2F5] px-5 py-24 sm:px-10 lg:py-32">
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#0A7C74]">Kimin için</p>
      <h2 id="kimin-baslik" className="mt-3 max-w-3xl font-display text-[clamp(2rem,1.2rem+3.6vw,4.4rem)] font-bold uppercase leading-[0.9] tracking-[-0.03em]" style={{ color: INK }}>
        Sürücüden filoya,<br />operatörden şehre.
      </h2>
      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        {AUDIENCE.map((a) => (
          <Link key={a.t} href={a.href} className="group relative flex min-h-[320px] flex-col overflow-hidden rounded-[28px] bg-white p-7 transition hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgba(10,18,32,0.35)]">
            <span aria-hidden className="absolute -right-4 -top-8 font-display text-[9rem] font-bold leading-none text-[#EEF2F5]">{a.k}</span>
            <span className="relative grid size-12 place-items-center rounded-2xl bg-[#0A1220] text-[#00E5D4]"><a.icon className="size-5" aria-hidden /></span>
            <span className="relative mt-6 flex items-center gap-3">
              <span className="font-display text-3xl font-bold uppercase tracking-tight text-[#0A1220]">{a.t}</span>
              <span className="rounded-full bg-[#EEF2F5] px-2.5 py-1 text-[11px] font-bold text-[#3D536B]">{a.tag}</span>
            </span>
            <span className="relative mt-3 text-[15px] leading-relaxed text-[#3D536B]">{a.d}</span>
            <span className="relative mt-auto inline-flex items-center gap-2 pt-6 text-sm font-bold text-[#0A1220]">
              {a.cta} <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ───────────── 6 · Kapanış ───────────── */
function FinalCta() {
  return (
    <section aria-labelledby="son-baslik" className="relative overflow-hidden bg-[#050A12] px-5 py-28 text-white sm:px-10 lg:py-40">
      <div aria-hidden className="absolute -bottom-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-[#00B8FF]/20 blur-[120px]" />
      <h2 id="son-baslik" className="relative font-display text-[clamp(2.6rem,1.2rem+6.6vw,8rem)] font-bold uppercase leading-[0.86] tracking-[-0.045em]">
        Yolculuğu değil,<br /><span className="text-[#00E5D4]">enerjiyi planlayın.</span>
      </h2>
      <div className="relative mt-10 flex flex-wrap gap-3">
        <Link href="/rota" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#00E5D4] px-6 text-sm font-bold text-[#0A1220] transition hover:bg-white">
          Rotanı planla <ArrowRight className="size-4" aria-hidden />
        </Link>
        <Link href="/mobil" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 px-6 text-sm font-semibold transition hover:bg-white/10">
          Mobil uygulama
        </Link>
        <Link href="/iletisim" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 px-6 text-sm font-semibold transition hover:bg-white/10">
          İletişim
        </Link>
      </div>
    </section>
  );
}

export function CinemaHome(props: { turkey: string; size: { width: number; height: number }; cities: CityPt[] }) {
  return (
    <>
      <Hero />
      <RouteStory />
      <Platform />
      <Network {...props} />
      <Audience />
      <FinalCta />
    </>
  );
}
