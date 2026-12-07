import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { searchStations, validBBox, MAX_SPAN_DEG, ocmConfigured } from '@/lib/stations';
import { rateLimit } from '@/lib/server/auth';
import { flagOn, FLAG_OFF_MESSAGE } from '@/lib/server/config';
import { measured, trackCount, trackProvider } from '@/lib/server/metrics';
import { nearestCity } from '@/lib/data/cities';

export const dynamic = 'force-dynamic';

const Q = z.object({ south: z.coerce.number(), west: z.coerce.number(), north: z.coerce.number(), east: z.coerce.number() });

/** GET /api/stations?south=&west=&north=&east= — gerçek kaynaklardan (OCM + OSM) birleştirilmiş istasyonlar. */
export function GET(req: NextRequest) {
  return measured('istasyonlar', () => handle(req));
}

async function handle(req: NextRequest) {
  if (!(await flagOn('stations'))) return NextResponse.json({ error: FLAG_OFF_MESSAGE }, { status: 503 });
  if (!(await rateLimit('api:stations', 60, 60_000))) return NextResponse.json({ error: 'Çok fazla istek. Lütfen biraz bekleyin.' }, { status: 429 });
  const parsed = Q.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success || !validBBox(parsed.data)) return NextResponse.json({ error: 'Geçersiz bölge. Türkiye sınırları içinde bir alan seçin.' }, { status: 400 });
  const b = parsed.data;
  if (b.north - b.south > MAX_SPAN_DEG || b.east - b.west > MAX_SPAN_DEG * 1.4) {
    return NextResponse.json({ error: 'Alan çok geniş. Haritayı yakınlaştırın veya bir il seçin.', tooLarge: true }, { status: 422 });
  }
  const result = await searchStations(b);
  // Anonim, toplu sayaçlar: hangi ilde istasyon arandı ve veri kaynaklarının başarı durumu (kullanıcı kimliği yok)
  const c = nearestCity({ lat: (b.south + b.north) / 2, lng: (b.west + b.east) / 2 });
  trackCount('cities', c.city.name);
  for (const p of result.providers) if (!p.cached) trackProvider(p.provider, p.ok);
  return NextResponse.json({ ...result, ocmConfigured: ocmConfigured(), generatedAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'private, max-age=60' } });
}
