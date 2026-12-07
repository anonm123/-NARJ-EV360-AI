import { fail, getBearerUser, json, readJson } from '@/lib/server/mobile-auth';
import { setMarketingConsent } from '@/lib/server/tickets';

export const dynamic = 'force-dynamic';

/** POST /api/mobile/v1/me/consent { marketing: boolean } — kampanya duyurusu (ticari ileti) izni. */
export async function POST(req: Request) {
  const user = await getBearerUser(req);
  if (!user) return fail(401, 'Oturum gerekli.');
  const body = await readJson(req);
  if (!body || typeof body.marketing !== 'boolean') return fail(400, 'Geçersiz istek.');
  await setMarketingConsent(user.id, body.marketing);
  return json({ ok: true, marketing: body.marketing });
}
