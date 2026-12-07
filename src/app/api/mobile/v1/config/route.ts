import { publicConfig } from '@/lib/founder/config-core';
import { getAppConfig } from '@/lib/server/config';
import { json } from '@/lib/server/mobile-auth';

export const dynamic = 'force-dynamic';

/** GET /api/mobile/v1/config — bakım modu, özellik bayrakları, minimum sürüm (herkese açık; iç bilgi yok). */
export async function GET() {
  return json({ ok: true, ...publicConfig(await getAppConfig()) });
}
