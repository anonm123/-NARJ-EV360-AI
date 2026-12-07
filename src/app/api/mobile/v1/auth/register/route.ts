import { createUser, rateLimit } from '@/lib/server/auth';
import { fail, issueMobileToken, json, mobileUser, readJson } from '@/lib/server/mobile-auth';
import { flatten, registerSchema } from '@/lib/validation';
import { flagOn, FLAG_OFF_MESSAGE } from '@/lib/server/config';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!(await flagOn('registration'))) return fail(503, FLAG_OFF_MESSAGE);
  if (!(await rateLimit('register', 10, 60 * 60_000))) return fail(429, 'Çok fazla kayıt denemesi. Daha sonra tekrar deneyin.');
  const body = await readJson(req);
  if (!body) return fail(400, 'Geçersiz istek.');
  // Uygulama onay kutusunu boolean gönderir; web formu ile aynı şemayı kullanmak için dönüştürülür.
  const raw = { ...body, terms: body.terms === true ? 'on' : undefined };
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return fail(400, 'Lütfen alanları kontrol edin.', flatten(parsed.error));
  try {
    const user = await createUser(parsed.data);
    const session = await issueMobileToken(user.id, req);
    return json({ ok: true, ...session, user: mobileUser(user) }, 201);
  } catch (e) {
    if ((e as Error).message === 'EMAIL_TAKEN') return fail(409, 'Bu e-posta ile kayıtlı bir hesap var.', { email: 'Bu e-posta ile kayıtlı bir hesap var.' });
    throw e;
  }
}
