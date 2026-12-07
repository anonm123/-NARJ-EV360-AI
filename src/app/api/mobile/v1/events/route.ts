import { rateLimit } from '@/lib/server/auth';
import { flagOn } from '@/lib/server/config';
import { trackCount } from '@/lib/server/metrics';
import { fail, json, readJson } from '@/lib/server/mobile-auth';
import type { CountMap } from '@/lib/founder/metrics-core';

export const dynamic = 'force-dynamic';

/**
 * POST /api/mobile/v1/events — ANONİM kullanım istatistiği (yalnızca kullanıcı uygulamada izin verdiyse gönderilir).
 * Oturum belirteci, cihaz kimliği, konum veya kullanıcı kimliği KABUL EDİLMEZ ve saklanmaz; yalnızca günlük sayaçlar artar.
 */
const TYPES: Record<string, CountMap> = { search: 'searches', zero: 'zero', station: 'stations', screen: 'screens', feature: 'events', filter: 'filters', city: 'cities', operator: 'operators' };

export async function POST(req: Request) {
  if (!(await flagOn('analytics'))) return json({ ok: true, accepted: 0, disabled: true });
  if (!(await rateLimit('events', 30, 60_000))) return fail(429, 'Çok fazla istek.');
  const body = await readJson(req);
  if (!body || !Array.isArray(body.events)) return fail(400, 'Geçersiz istek.');
  let accepted = 0;
  for (const e of body.events.slice(0, 50)) {
    if (!e || typeof e !== 'object') continue;
    const { type, key } = e as { type?: unknown; key?: unknown };
    const map = typeof type === 'string' ? TYPES[type] : undefined;
    if (!map || typeof key !== 'string' || !key.trim()) continue;
    trackCount(map, key);
    accepted++;
  }
  const v = req.headers.get('x-narj-app-version');
  if (v && /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v)) trackCount('versions', v);
  return json({ ok: true, accepted });
}
