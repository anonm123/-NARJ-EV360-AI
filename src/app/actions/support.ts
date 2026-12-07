'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUser, rateLimit, requireUser } from '@/lib/server/auth';
import { flagOn, FLAG_OFF_MESSAGE } from '@/lib/server/config';
import { createTicket, setMarketingConsent, userReply } from '@/lib/server/tickets';
import type { FormState } from './auth';

/** Web: kurucuya mesaj / destek / öneri / başvuru (giriş isteğe bağlı). */
export async function createTicketAction(_p: FormState, fd: FormData): Promise<FormState> {
  const raw = Object.fromEntries(fd) as Record<string, string>;
  const values = { category: raw.category ?? '', subject: raw.subject ?? '', body: raw.body ?? '', name: raw.name ?? '', email: raw.email ?? '', company: raw.company ?? '' };
  if (raw.website) return { ok: true, message: 'Mesajınız alındı.' }; // bot tuzağı
  if (!(await flagOn('tickets'))) return { message: FLAG_OFF_MESSAGE, values };
  if (!(await rateLimit('ticket', 6, 10 * 60_000))) return { message: 'Çok fazla gönderim. Lütfen biraz sonra tekrar deneyin.', values };
  const user = await getCurrentUser();
  const r = await createTicket(user, raw, 'web');
  if (!r.ok) return { errors: r.errors, message: r.message, values };
  return { ok: true, message: user ? `Mesajınız alındı (#${r.no}). Yanıtı Panel → Mesajlarım bölümünde göreceksiniz.` : `Mesajınız alındı (#${r.no}). Yanıt e-posta adresinize gönderilecek.` };
}

export async function replyTicketAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!(await rateLimit(`reply:${user.id}`, 20, 10 * 60_000))) return { message: 'Çok fazla mesaj. Lütfen biraz bekleyin.' };
  const id = String(fd.get('id') ?? '').slice(0, 64);
  const r = await userReply(user, id, fd.get('body'));
  if (!r.ok) return { message: r.message };
  revalidatePath(`/panel/mesajlar/${id}`);
  return { ok: true };
}

export async function marketingConsentAction(fd: FormData) {
  const user = await requireUser();
  await setMarketingConsent(user.id, fd.get('on') === '1');
  revalidatePath('/panel/profil');
}
