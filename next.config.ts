import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

// Harita karoları (CARTO / OpenStreetMap) dışında tüm kaynaklar aynı origin'den yüklenir.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.basemaps.cartocdn.com https://*.tile.openstreetmap.org",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

// Render'ın ücretsiz planı (512 MB) için düşük bellekli derleme. Lint ve tip kontrolü CI'da zorunlu
// olarak çalıştığından (bkz. .github/workflows/ci.yml) yalnızca Render derlemesinde atlanır.
const lowMemoryBuild = !!process.env.RENDER || process.env.NARJ_LOW_MEMORY_BUILD === '1';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  ...(lowMemoryBuild && {
    eslint: { ignoreDuringBuilds: true },
    typescript: { ignoreBuildErrors: true },
    experimental: { cpus: 1, webpackMemoryOptimizations: true },
  }),
  // Gizlilik politikasının kalıcı adresi /privacy (TR) ve /privacy/en (EN). Eski/alternatif adresler buraya yönlenir.
  async redirects() {
    return [
      { source: '/yasal/gizlilik', destination: '/privacy', permanent: true },
      { source: '/gizlilik', destination: '/privacy', permanent: true },
      { source: '/gizlilik-politikasi', destination: '/privacy', permanent: true },
      { source: '/privacy-policy', destination: '/privacy/en', permanent: true },
      { source: '/en/privacy', destination: '/privacy/en', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self), payment=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]),
        ],
      },
      {
        // Mobil uygulama güncelleme dosyaları içerik özetiyle adlandırılır; değişmez.
        source: '/mobile-updates/assets/(.*)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/images/(.*)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default nextConfig;
