'use server';

import { redirect } from 'next/navigation';
import { rateLimit } from '@/lib/server/auth';
import { requireFounder, sudoActive } from '@/lib/server/founder';
import { consumeReset, issueResetLink, requestPasswordReset } from '@/lib/server/password-reset';
import type { FormState } from './auth';

/** Herkese açık: “Şifremi unuttum”. Yanıt her durumda aynıdır (hesap var/yok bilgisi sızmaz). */
export async function forgotPasswordAction(_p: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get('email') ?? '');
  if (fd.get('website')) return { ok: true }; // bot tuzağı
  if (!(await rateLimit('forgot', 5, 15 * 60_000))) return { message: 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.', values: { email } };
  const r = await requestPasswordReset(email, fd.get('note'), 'web');
  if (!r.ok) return { errors: { email: r.error ?? 'Geçersiz e-posta.' }, values: { email } };
  return { ok: true };
}

/** Herkese açık: bağlantıdaki belirteçle yeni parola belirleme. */
export async function resetPasswordAction(_p: FormState, fd: FormData): Promise<FormState> {
  if (!(await rateLimit('reset', 10, 15 * 60_000))) return { message: 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.' };
  const r = await consumeReset(fd.get('t'), fd.get('password'), fd.get('confirm'));
  if (!r.ok) return { errors: r.errors, message: r.message };
  redirect('/giris?m=parola');
}

export interface ResetLinkState { url?: string; email?: string; name?: string; expiresAt?: string; message?: string; sudo?: string }

/** Kurucu: tek kullanımlık sıfırlama bağlantısı. Kritik işlem → yeniden doğrulama ister. Bağlantı yalnızca bu yanıtta döner. */
export async function issueResetLinkAction(_p: ResetLinkState, fd: FormData): Promise<ResetLinkState> {
  const me = await requireFounder();
  const back = String(fd.get('back') ?? '/kurucu');
  const safeBack = /^\/kurucu(\/[\w-]+)*$/.test(back) ? back : '/kurucu';
  if (!(await sudoActive())) return { sudo: `/kurucu/dogrula?next=${encodeURIComponent(safeBack)}`, message: 'Bu kritik işlem için 6 haneli kodla yeniden doğrulama gerekiyor.' };
  if (!(await rateLimit(`resetlink:${me.id}`, 20, 60 * 60_000))) return { message: 'Çok fazla bağlantı oluşturuldu. Bir saat sonra tekrar deneyin.' };
  const r = await issueResetLink(me, String(fd.get('userId') ?? '').slice(0, 64));
  if (!r.ok) return { message: r.message };
  return { url: r.url, email: r.email, name: r.name, expiresAt: r.expiresAt };
}
