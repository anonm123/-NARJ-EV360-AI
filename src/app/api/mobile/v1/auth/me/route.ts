import { fail, getBearerUser, json, mobileUser } from '@/lib/server/mobile-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await getBearerUser(req);
  if (!user) return fail(401, 'Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın.');
  return json({ ok: true, user: mobileUser(user) });
}
