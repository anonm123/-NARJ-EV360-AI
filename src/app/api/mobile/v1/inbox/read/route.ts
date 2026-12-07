import { fail, getBearerUser, json, readJson } from '@/lib/server/mobile-auth';
import { markInboxRead } from '@/lib/server/tickets';

export const dynamic = 'force-dynamic';

/** POST /api/mobile/v1/inbox/read { tickets?: string[], announcements?: string[] } */
export async function POST(req: Request) {
  const user = await getBearerUser(req);
  if (!user) return fail(401, 'Oturum gerekli.');
  const body = await readJson(req);
  if (!body) return fail(400, 'Geçersiz istek.');
  await markInboxRead(user.id, body);
  return json({ ok: true });
}
