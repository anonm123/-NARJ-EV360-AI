import { rateLimit } from '@/lib/server/auth';
import { fail, getBearerUser, json, readJson } from '@/lib/server/mobile-auth';
import { userReply } from '@/lib/server/tickets';

export const dynamic = 'force-dynamic';

/** POST /api/mobile/v1/tickets/:id/reply — kullanıcı kendi talebine yanıt yazar. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getBearerUser(req);
  if (!user) return fail(401, 'Oturum gerekli.');
  if (!(await rateLimit(`reply:${user.id}`, 20, 10 * 60_000))) return fail(429, 'Çok fazla mesaj. Lütfen biraz bekleyin.');
  const body = await readJson(req);
  if (!body) return fail(400, 'Geçersiz istek.');
  const { id } = await params;
  const r = await userReply(user, String(id).slice(0, 64), body.body);
  return r.ok ? json({ ok: true }) : fail(400, r.message ?? 'Gönderilemedi.');
}
