import { findUserByEmail, rateLimit, toPublic, verifyPassword } from '@/lib/server/auth';
import { seedDemoData } from '@/lib/server/seed';
import { fail, issueMobileToken, json, mobileUser, readJson } from '@/lib/server/mobile-auth';
import { flatten, loginSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';
const DUMMY_HASH = `scrypt$${'A'.repeat(22)}==$${'A'.repeat(86)}==`;

export async function POST(req: Request) {
  await seedDemoData();
  const body = await readJson(req);
  if (!body) return fail(400, 'Geçersiz istek.');
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Lütfen alanları kontrol edin.', flatten(parsed.error));
  if (!(await rateLimit(`login:${parsed.data.email}`, 8, 10 * 60_000))) return fail(429, 'Çok fazla deneme yapıldı. Lütfen 10 dakika sonra tekrar deneyin.');
  const user = await findUserByEmail(parsed.data.email);
  let ok = false;
  // Kullanıcı yoksa da sabit süreli doğrulama yap (kullanıcı adı tahminini zorlaştırır)
  if (user) ok = await verifyPassword(parsed.data.password, user.passwordHash);
  else await verifyPassword(parsed.data.password, DUMMY_HASH).catch(() => false);
  if (!user || !ok) return fail(401, 'E-posta veya parola hatalı.');
  if (user.disabledAt) return fail(403, 'Bu hesap yönetici tarafından askıya alındı. Destek için iletişim sayfasını kullanın.');
  const session = await issueMobileToken(user.id);
  return json({ ok: true, ...session, user: mobileUser(toPublic(user)) });
}
