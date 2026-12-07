import { rateLimit } from '@/lib/server/auth';
import { flagOn, FLAG_OFF_MESSAGE } from '@/lib/server/config';
import { measured } from '@/lib/server/metrics';
import { fail, getBearerUser, json, readJson } from '@/lib/server/mobile-auth';
import { createTicket } from '@/lib/server/tickets';

export const dynamic = 'force-dynamic';

/** POST /api/mobile/v1/tickets — kurucuya mesaj / destek / öneri / başvuru. Giriş isteğe bağlıdır. */
export function POST(req: Request) {
  return measured('mobil:talep', async () => {
    if (!(await flagOn('tickets'))) return fail(503, FLAG_OFF_MESSAGE);
    if (!(await rateLimit('ticket', 6, 10 * 60_000))) return fail(429, 'Çok fazla gönderim. Lütfen biraz sonra tekrar deneyin.');
    const body = await readJson(req);
    if (!body) return fail(400, 'Geçersiz istek.');
    const user = await getBearerUser(req);
    const r = await createTicket(user, body, 'mobil');
    if (!r.ok) return fail(r.message ? 429 : 400, r.message ?? 'Lütfen alanları kontrol edin.', r.errors);
    return json({ ok: true, no: r.no, id: r.id, message: user ? `Mesajınız alındı (#${r.no}). Yanıt Mesajlarım bölümüne gelecek.` : `Mesajınız alındı (#${r.no}). Yanıt e-posta adresinize gönderilecek.` }, 201);
  });
}
