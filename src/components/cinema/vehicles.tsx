/** NARJ'a özgü, markasız elektrikli araç ve şarj ünitesi çizimleri (SVG). Gerçek bir otomobil modelini taklit etmez. */

/** Kuşbakışı elektrikli araç — burun yukarı bakar. viewBox 0 0 60 120. */
export function CarTop({ className, glow = true, width, height }: { className?: string; glow?: boolean; width?: number; height?: number }) {
  return (
    <svg viewBox="0 0 60 120" width={width} height={height} className={className} aria-hidden>
      <defs>
        <linearGradient id="ct-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B1422" />
          <stop offset="1" stopColor="#1C2B40" />
        </linearGradient>
        <radialGradient id="ct-beam" cx="0.5" cy="1" r="1">
          <stop offset="0" stopColor="#00E5D4" stopOpacity="0.55" />
          <stop offset="1" stopColor="#00E5D4" stopOpacity="0" />
        </radialGradient>
      </defs>
      {glow && <path d="M8 6 L-6 -40 L66 -40 L52 6 Z" fill="url(#ct-beam)" />}
      <rect x="4" y="16" width="5" height="16" rx="2" fill="#0A1220" />
      <rect x="51" y="16" width="5" height="16" rx="2" fill="#0A1220" />
      <rect x="4" y="86" width="5" height="16" rx="2" fill="#0A1220" />
      <rect x="51" y="86" width="5" height="16" rx="2" fill="#0A1220" />
      <rect x="7" y="4" width="46" height="112" rx="18" fill="#F7FAFC" stroke="#0A1220" strokeWidth="1.5" />
      <path d="M13 34 C18 27 42 27 47 34 L45 46 L15 46 Z" fill="url(#ct-glass)" />
      <rect x="15" y="48" width="30" height="34" rx="6" fill="#121D2C" />
      <path d="M15 84 L45 84 L43 96 C38 100 22 100 17 96 Z" fill="url(#ct-glass)" />
      <rect x="12" y="7" width="12" height="3" rx="1.5" fill="#00E5D4" />
      <rect x="36" y="7" width="12" height="3" rx="1.5" fill="#00E5D4" />
      <rect x="11" y="111" width="38" height="2.5" rx="1.25" fill="#FF5A6E" />
    </svg>
  );
}

/** Yandan görünüm elektrikli crossover — burun sağa bakar. viewBox 0 0 420 150. Teker döndürmek için wheelRotate. */
export function CarSide({ wheelRotate = 0, charging = false }: { wheelRotate?: number; charging?: boolean }) {
  const wheel = (cx: number) => (
    <g transform={`rotate(${wheelRotate} ${cx} 118)`}>
      <circle cx={cx} cy="118" r="25" fill="#0A1220" />
      <circle cx={cx} cy="118" r="15" fill="#D9E2EC" />
      {[0, 72, 144, 216, 288].map((a) => (
        <line key={a} x1={cx} y1="118" x2={cx} y2="105" stroke="#6C819A" strokeWidth="3" strokeLinecap="round" transform={`rotate(${a} ${cx} 118)`} />
      ))}
      <circle cx={cx} cy="118" r="4" fill="#0A1220" />
    </g>
  );
  return (
    <g>
      <ellipse cx="212" cy="146" rx="200" ry="6" fill="#0A1220" opacity="0.12" />
      <path
        d="M22 108 C22 94 30 88 44 86 L112 79 C138 60 168 46 206 44 L272 44 C302 44 326 58 350 77 L386 85 C399 88 406 96 406 107 L406 113 C406 117 402 120 398 120 L24 120 C22 120 22 116 22 112 Z"
        fill="#F7FAFC"
        stroke="#0A1220"
        strokeWidth="2"
      />
      <path d="M130 79 C152 61 178 53 207 52 L264 52 C287 52 306 62 323 79 Z" fill="#121D2C" />
      <line x1="236" y1="52" x2="234" y2="79" stroke="#F7FAFC" strokeWidth="4" />
      <path d="M44 98 L392 98" stroke="#0A1220" strokeOpacity="0.12" strokeWidth="2" />
      <rect x="386" y="90" width="18" height="5" rx="2.5" fill="#00E5D4" />
      <rect x="24" y="92" width="10" height="5" rx="2.5" fill="#FF5A6E" />
      <circle cx="372" cy="88" r="4" fill={charging ? '#00E5D4' : '#9AAFC5'} />
      {wheel(98)}
      {wheel(330)}
    </g>
  );
}

/** Şarj ünitesi (DC). viewBox içinde 0..120 x 0..260 alanını kullanır. */
export function Charger({ level = 0 }: { level?: number }) {
  const h = Math.max(0, Math.min(1, level)) * 44;
  return (
    <g>
      <rect x="22" y="10" width="80" height="244" rx="18" fill="#0E1726" />
      <rect x="22" y="10" width="80" height="244" rx="18" fill="none" stroke="#00E5D4" strokeOpacity="0.35" />
      <rect x="36" y="32" width="52" height="56" rx="8" fill="#050A12" />
      <rect x="42" y={82 - h} width="40" height={h} rx="4" fill="#00E5D4" opacity="0.85" />
      <path d="M64 40 L56 58 H64 L60 74 L72 52 H64 L68 40 Z" fill="#F7FAFC" opacity="0.9" />
      <rect x="36" y="104" width="52" height="6" rx="3" fill="#00B8FF" />
      <rect x="10" y="130" width="16" height="44" rx="6" fill="#16253A" />
      <rect x="16" y="246" width="92" height="10" rx="5" fill="#0A1220" />
    </g>
  );
}
