import { findUserByEmail, rateLimit, toPublic, verifyPassword } from '@/lib/server/auth';
import { seedDemoData } from '@/lib/server/seed';
import { fail, issueMobileToken, json, mobileUser, readJson } from '@/lib/server/mobile-auth';
import { write } from '@/lib/server/db';
import { verifyTotp } from '@/lib/server/totp';
import { recordLogin } from '@/lib/server/founder';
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
  if (!user || !ok) {
    await recordLogin({ email: parsed.data.email, userId: user?.id, ok: false, stage: 'password', req });
    return fail(401, 'E-posta veya parola hatalı.');
  }
  if (user.disabledAt) return fail(403, 'Bu hesap yönetici tarafından askıya alındı. Destek için iletişim sayfasını kullanın.');
  if (user.mfaEnabledAt) {
    // İki adımlı doğrulama: parola doğruysa uygulama kodu ister (aynı istek, `code` alanıyla tekrar).
    const code = typeof body.code === 'string' ? body.code : '';
    if (!code) return json({ ok: false, mfaRequired: true, message: 'Doğrulayıcı uygulamadaki 6 haneli kodu girin.' }, 401);
    if (!(await rateLimit(`mfa:${user.id}`, 6, 10 * 60_000))) return fail(429, 'Çok fazla deneme. Lütfen 10 dakika sonra tekrar deneyin.');
    const ok = await write((db) => {
      const u = db.users.find((x) => x.id === user.id);
      if (!u?.mfaSecret) return false;
      const step = verifyTotp(u.mfaSecret, code, u.mfaLastStep ?? -1);
      if (step === null) return false;
      u.mfaLastStep = step;
      return true;
    });
    await recordLogin({ email: user.email, userId: user.id, ok, stage: 'mfa', req });
    if (!ok) return json({ ok: false, mfaRequired: true, message: 'Kod hatalı veya süresi geçmiş.', errors: { code: 'Kod hatalı veya süresi geçmiş.' } }, 401);
  }
  if (!user.mfaEnabledAt) await recordLogin({ email: user.email, userId: user.id, ok: true, stage: 'password', req });
  const session = await issueMobileToken(user.id, req);
  return json({ ok: true, ...session, user: mobileUser(toPublic(user)) });
}
