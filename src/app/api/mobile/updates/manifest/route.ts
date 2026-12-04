import { promises as fs } from 'node:fs';
import path from 'node:path';

export const dynamic = 'force-dynamic';

/**
 * Mobil uygulama (expo-updates) güncelleme bildirimi — Expo Updates protokolü v1.
 *
 * - Yayınlanan güncellemeler `mobile-updates/<platform>-<runtimeVersion>.json` dosyasındadır; dosyayı mobil
 *   depodaki `scripts/publish-update.mjs` üretir. Dosyalar `public/mobile-updates/assets/` altında,
 *   içerik özetiyle (SHA-256) adlandırılmış olarak durur.
 * - Bildirim, yayımlama sırasında NARJ'ın özel anahtarıyla imzalanır (`expo-signature`). Özel anahtar sunucuda
 *   ve depoda YOKTUR; sunucu yalnızca hazır imzayı iletir. Uygulama imzayı gömülü sertifikayla doğrular.
 * - Uygun güncelleme yoksa veya cihaz zaten güncelse 204 döner.
 */
const PLATFORMS = new Set(['android', 'ios']);
const RUNTIME_RE = /^[A-Za-z0-9._-]{1,32}$/;

interface StoredUpdate {
  manifest: string; // imzalanan bayt dizisiyle birebir aynı olmalı
  signature: string;
}

const noUpdate = () =>
  new Response(null, { status: 204, headers: { 'expo-protocol-version': '1', 'expo-sfv-version': '0', 'cache-control': 'private, max-age=0' } });

export async function GET(req: Request) {
  const url = new URL(req.url);
  const platform = req.headers.get('expo-platform') ?? url.searchParams.get('platform') ?? '';
  const runtime = req.headers.get('expo-runtime-version') ?? url.searchParams.get('runtime-version') ?? '';
  if (!PLATFORMS.has(platform) || !RUNTIME_RE.test(runtime)) {
    return Response.json({ error: 'Geçersiz platform veya runtime sürümü.' }, { status: 400, headers: { 'cache-control': 'no-store' } });
  }

  let stored: StoredUpdate;
  try {
    const file = path.join(process.cwd(), 'mobile-updates', `${platform}-${runtime}.json`);
    stored = JSON.parse(await fs.readFile(file, 'utf8')) as StoredUpdate;
  } catch {
    return noUpdate(); // bu platform/runtime için yayınlanmış güncelleme yok
  }

  const { id } = JSON.parse(stored.manifest) as { id: string };
  if (req.headers.get('expo-current-update-id') === id) return noUpdate();

  return new Response(stored.manifest, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'expo-protocol-version': '1',
      'expo-sfv-version': '0',
      'expo-signature': stored.signature,
      'cache-control': 'private, max-age=0',
    },
  });
}
