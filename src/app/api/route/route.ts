import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { roadRoute, RouteNotFound } from '@/lib/routing/osrm';
import { rateLimit } from '@/lib/server/auth';
import { flagOn, FLAG_OFF_MESSAGE } from '@/lib/server/config';
import { logError, measured, trackCount } from '@/lib/server/metrics';
import { nearestCity } from '@/lib/data/cities';
import type { LngLat } from '@/lib/routing/geometry';

export const dynamic = 'force-dynamic';

const point = z.string().regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/).transform((s) => s.split(',').map(Number) as LngLat);
const Q = z.object({ from: point, to: point, via: point.optional() });
const inTR = ([lng, lat]: LngLat) => lat >= 35 && lat <= 42.5 && lng >= 25 && lng <= 45.5;

/** GET /api/route?from=lng,lat&to=lng,lat[&via=lng,lat] — OSRM karayolu rotası. */
export function GET(req: NextRequest) {
  return measured('rota', () => handle(req));
}

async function handle(req: NextRequest) {
  if (!(await flagOn('roadRoute'))) return NextResponse.json({ error: FLAG_OFF_MESSAGE }, { status: 503 });
  if (!(await rateLimit('api:route', 30, 60_000))) return NextResponse.json({ error: 'Çok fazla istek. Lütfen biraz bekleyin.' }, { status: 429 });
  const parsed = Q.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: 'Geçersiz başlangıç/varış koordinatı.' }, { status: 400 });
  const pts = [parsed.data.from, ...(parsed.data.via ? [parsed.data.via] : []), parsed.data.to];
  if (!pts.every(inTR)) return NextResponse.json({ error: 'Noktalar Türkiye sınırları içinde olmalı.' }, { status: 400 });
  const a = nearestCity({ lng: pts[0][0], lat: pts[0][1] }), z = nearestCity({ lng: pts[pts.length - 1][0], lat: pts[pts.length - 1][1] });
  trackCount('events', `rota: ${a.city.name} → ${z.city.name}`);
  try {
    return NextResponse.json(await roadRoute(pts));
  } catch (e) {
    if (e instanceof RouteNotFound) return NextResponse.json({ error: e.message }, { status: 404 });
    logError('rota (OSRM)', e);
    return NextResponse.json({ error: 'Rota servisine şu an ulaşılamıyor. Biraz sonra tekrar deneyin.' }, { status: 502 });
  }
}
