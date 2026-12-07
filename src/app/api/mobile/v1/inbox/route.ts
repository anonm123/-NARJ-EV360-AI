import { fail, getBearerUser, json } from '@/lib/server/mobile-auth';
import { getInbox } from '@/lib/server/tickets';

export const dynamic = 'force-dynamic';

/** GET /api/mobile/v1/inbox — kullanıcının talepleri, kurucu yanıtları ve duyurular. */
export async function GET(req: Request) {
  const user = await getBearerUser(req);
  if (!user) return fail(401, 'Oturum gerekli.');
  return json({ ok: true, ...(await getInbox(user.id)), marketingConsent: !!user.marketingConsentAt });
}
