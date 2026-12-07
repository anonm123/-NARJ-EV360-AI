'use server';

import { redirect } from 'next/navigation';
import { clearMfaPending, createMfaPending, createSession, createUser, destroySession, findUserByEmail, rateLimit, readMfaPending, verifyPassword } from '@/lib/server/auth';
import { newId, read, write } from '@/lib/server/db';
import { verifyTotp } from '@/lib/server/totp';
import { recordLogin } from '@/lib/server/founder';
import { flagOn, FLAG_OFF_MESSAGE } from '@/lib/server/config';
import { seedDemoData } from '@/lib/server/seed';
import { flatten, loginSchema, registerSchema, type FieldErrors } from '@/lib/validation';

export interface FormState {
  ok?: boolean;
  message?: string;
  errors?: FieldErrors;
  values?: Record<string, string>;
}

const DUMMY_HASH = `scrypt$${'A'.repeat(22)}==$${'A'.repeat(86)}==`;

const safeNext =(v: FormDataEntryValue | null) => {
  const s = typeof v === 'string' ? v : '';
  return s.startsWith('/panel') && !s.startsWith('//') ? s : '/panel';
};

export async function loginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await seedDemoData();
  const values = { email: String(fd.get('email') ?? '') };
  const parsed = loginSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { errors: flatten(parsed.error), values };
  if (!(await rateLimit(`login:${parsed.data.email}`, 8, 10 * 60_000))) {
    return { message: 'Çok fazla deneme yapıldı. Lütfen 10 dakika sonra tekrar deneyin.', values };
  }
  const user = await findUserByEmail(parsed.data.email);
  // Kullanıcı yoksa da sabit süreli doğrulama yap (kullanıcı adı tahminini zorlaştırır)
  let ok = false;
  if (user) ok = await verifyPassword(parsed.data.password, user.passwordHash);
  else await verifyPassword(parsed.data.password, DUMMY_HASH).catch(() => false);
  if (!user || !ok) {
    await recordLogin({ email: parsed.data.email, userId: user?.id, ok: false, stage: 'password' });
    return { message: 'E-posta veya parola hatalı.', values };
  }
  if (user.disabledAt) return { message: 'Bu hesap yönetici tarafından askıya alındı. Destek için iletişim sayfasını kullanın.', values };
  if (user.mfaEnabledAt && (await resetMfaIfRequested(user.id, user.email))) {
    // Kurtarma: site sahibi Render'da NARJ_MFA_RESET_EMAIL tanımladı → MFA sıfırlandı, normal giriş.
  } else if (user.mfaEnabledAt) {
    await createMfaPending(user.id);
    redirect(`/giris/dogrulama?next=${encodeURIComponent(safeNext(fd.get('next')))}`);
  }
  await recordLogin({ email: user.email, userId: user.id, ok: true, stage: 'password' });
  await createSession(user.id);
  redirect(safeNext(fd.get('next')));
}

/** Doğrulayıcı uygulamasını kaybeden kullanıcı için sunucu sahibinin açtığı tek kullanımlık kurtarma. */
async function resetMfaIfRequested(userId: string, email: string) {
  const target = (process.env.NARJ_MFA_RESET_EMAIL ?? '').trim().toLowerCase();
  if (!target || target !== email) return false;
  await write((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (!u) return;
    delete u.mfaSecret;
    delete u.mfaEnabledAt;
    delete u.mfaLastStep;
    db.audit.push({ id: newId('aud'), at: new Date().toISOString(), actorId: u.id, actorEmail: u.email, action: 'mfa_reset', target: u.email, detail: 'NARJ_MFA_RESET_EMAIL ile sıfırlandı' });
  });
  return true;
}

export async function verifyMfaLoginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const pending = await readMfaPending();
  if (!pending) redirect('/giris?m=sure');
  if (!(await rateLimit(`mfa:${pending.userId}`, 6, 10 * 60_000))) return { message: 'Çok fazla deneme. Lütfen 10 dakika sonra tekrar giriş yapın.' };
  const code = String(fd.get('code') ?? '');
  const ok = await write((db) => {
    const u = db.users.find((x) => x.id === pending.userId);
    if (!u?.mfaSecret || u.disabledAt) return false;
    const step = verifyTotp(u.mfaSecret, code, u.mfaLastStep ?? -1);
    if (step === null) return false;
    u.mfaLastStep = step;
    return true;
  });
  const email = await read((db) => db.users.find((u) => u.id === pending.userId)?.email ?? '');
  await recordLogin({ email, userId: pending.userId, ok, stage: 'mfa' });
  if (!ok) return { errors: { code: 'Kod hatalı veya süresi geçmiş.' } };
  await clearMfaPending(pending.id);
  await createSession(pending.userId);
  redirect(safeNext(fd.get('next')));
}

/** Giriş sırasında hangi e-posta için kod istendiğini göstermek için (yalnızca maskeli). */
export async function pendingMfaEmail() {
  const pending = await readMfaPending();
  if (!pending) return null;
  const email = await read((db) => db.users.find((u) => u.id === pending.userId)?.email ?? null);
  return email ? email.replace(/^(.).*(@.*)$/, '$1•••$2') : null;
}

export async function registerAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const raw = Object.fromEntries(fd) as Record<string, string>;
  const values = { name: raw.name ?? '', email: raw.email ?? '', role: raw.role ?? 'driver', company: raw.company ?? '' };
  if (!(await flagOn('registration'))) return { message: FLAG_OFF_MESSAGE, values };
  if (!(await rateLimit('register', 10, 60 * 60_000))) return { message: 'Çok fazla kayıt denemesi. Daha sonra tekrar deneyin.', values };
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return { errors: flatten(parsed.error), values };
  try {
    const user = await createUser(parsed.data);
    await createSession(user.id);
  } catch (e) {
    if ((e as Error).message === 'EMAIL_TAKEN') return { errors: { email: 'Bu e-posta ile kayıtlı bir hesap var.' }, values };
    throw e;
  }
  redirect('/panel?hosgeldin=1');
}

export async function logoutAction() {
  await destroySession();
  redirect('/');
}
