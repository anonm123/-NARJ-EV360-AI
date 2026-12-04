'use server';

import { redirect } from 'next/navigation';
import { rateLimit, requireUser, verifyPassword } from '@/lib/server/auth';
import { newId, write } from '@/lib/server/db';
import { verifyTotp } from '@/lib/server/totp';
import type { FormState } from './auth';

/** Kurulum: doğrulayıcı uygulamadaki ilk kod doğrulanınca iki adımlı doğrulama etkinleşir. */
export async function confirmMfaSetupAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!(await rateLimit(`mfa-setup:${user.id}`, 8, 10 * 60_000))) return { message: 'Çok fazla deneme. 10 dakika sonra tekrar deneyin.' };
  const code = String(fd.get('code') ?? '');
  const res = await write((db) => {
    const u = db.users.find((x) => x.id === user.id);
    if (!u?.mfaPendingSecret) return 'nopending' as const;
    const step = verifyTotp(u.mfaPendingSecret, code);
    if (step === null) return 'bad' as const;
    u.mfaSecret = u.mfaPendingSecret;
    u.mfaEnabledAt = new Date().toISOString();
    u.mfaLastStep = step;
    delete u.mfaPendingSecret;
    // Diğer cihazlardaki oturumlar kapatılır; bu cihazdaki web oturumu devam eder.
    db.audit.push({ id: newId('aud'), at: new Date().toISOString(), actorId: u.id, actorEmail: u.email, action: 'mfa_enabled', target: u.email });
    return 'ok' as const;
  });
  if (res === 'nopending') return { message: 'Kurulum süresi doldu. Sayfayı yenileyip tekrar deneyin.' };
  if (res === 'bad') return { errors: { code: 'Kod hatalı. Uygulamadaki güncel 6 haneli kodu girin.' } };
  redirect('/panel/guvenlik?m=etkin');
}

/** Kapatma: parola + güncel kod gerekir. Yöneticiler için iki adımlı doğrulama zorunludur, kapatılamaz. */
export async function disableMfaAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.role === 'admin') return { message: 'Yönetici hesaplarında iki adımlı doğrulama zorunludur.' };
  if (!(await rateLimit(`mfa-off:${user.id}`, 5, 15 * 60_000))) return { message: 'Çok fazla deneme. 15 dakika sonra tekrar deneyin.' };
  const password = String(fd.get('password') ?? '');
  const code = String(fd.get('code') ?? '');
  const stored = await write((db) => db.users.find((x) => x.id === user.id) ?? null);
  if (!stored || !(await verifyPassword(password, stored.passwordHash))) return { errors: { password: 'Parola hatalı.' } };
  const ok = await write((db) => {
    const u = db.users.find((x) => x.id === user.id);
    if (!u?.mfaSecret) return false;
    if (verifyTotp(u.mfaSecret, code, u.mfaLastStep ?? -1) === null) return false;
    delete u.mfaSecret;
    delete u.mfaEnabledAt;
    delete u.mfaLastStep;
    db.audit.push({ id: newId('aud'), at: new Date().toISOString(), actorId: u.id, actorEmail: u.email, action: 'mfa_disabled', target: u.email });
    return true;
  });
  if (!ok) return { errors: { code: 'Kod hatalı veya süresi geçmiş.' } };
  redirect('/panel/guvenlik?m=kapali');
}
