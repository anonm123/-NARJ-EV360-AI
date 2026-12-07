import { rateLimit } from '@/lib/server/auth';
import { newId, write } from '@/lib/server/db';
import { fail, json, readJson } from '@/lib/server/mobile-auth';
import { flatten, leadSchema } from '@/lib/validation';
import { leadAlert } from '@/lib/server/founder';

export const dynamic = 'force-dynamic';

/** Erken erişim talebi (mobil uygulama). Web formu (submitLeadAction) ile aynı doğrulama ve sınırlar. */
export async function POST(req: Request) {
  if (!(await rateLimit('lead', 5, 10 * 60_000))) return fail(429, 'Çok fazla gönderim. Lütfen daha sonra tekrar deneyin.');
  const body = await readJson(req);
  if (!body) return fail(400, 'Geçersiz istek.');
  // Uygulama onay kutusunu boolean gönderir; web şemasıyla aynı kurallar için dönüştürülür.
  const parsed = leadSchema.safeParse({ ...body, consent: body.consent === true ? 'on' : undefined, website: undefined });
  if (!parsed.success) return fail(400, 'Lütfen alanları kontrol edin.', flatten(parsed.error));
  const d = parsed.data;
  const duplicate = await write((db) => {
    if (db.leads.some((l) => l.email === d.email)) return true;
    db.leads.push({ id: newId('lead'), name: d.name, email: d.email, company: d.company || undefined, interest: d.interest, message: d.message || undefined, consent: true, createdAt: new Date().toISOString() });
    leadAlert(db, d.name, d.interest, d.company);
    return false;
  });
  if (duplicate) return json({ ok: true, duplicate: true, message: 'Bu e-posta adresi zaten erken erişim listesinde. Tekrar kaydetmenize gerek yok.' });
  return json({ ok: true, duplicate: false, message: 'Teşekkürler! Talebiniz kaydedildi. Ekibimiz listeyi inceleyip sizinle e-posta ile iletişime geçecek.' }, 201);
}
