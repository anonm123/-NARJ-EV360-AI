import { z } from 'zod';
import { rateLimit, verifyPassword } from '@/lib/server/auth';
import { DELETE_CONFIRM_TEXT, deleteUserAccount } from '@/lib/server/account';
import { read } from '@/lib/server/db';
import { fail, getBearerUser, json, readJson } from '@/lib/server/mobile-auth';
import { flatten } from '@/lib/validation';

export const dynamic = 'force-dynamic';

const schema = z.object({
  password: z.string().min(1, 'Parolanızı girin.').max(128),
  confirm: z.string().trim().refine((v) => v.toLocaleUpperCase('tr') === DELETE_CONFIRM_TEXT, `Onay için "${DELETE_CONFIRM_TEXT}" yazın.`),
});

/** Hesabı ve kişisel verileri kalıcı olarak siler (parola + onay metni gerekir). */
export async function DELETE(req: Request) {
  const user = await getBearerUser(req);
  if (!user) return fail(401, 'Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın.');
  if (!(await rateLimit(`del:${user.id}`, 5, 15 * 60_000))) return fail(429, 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.');
  const body = await readJson(req);
  if (!body) return fail(400, 'Geçersiz istek.');
  const parsed = schema.safeParse(body);
  if (!parsed.success) return fail(400, 'Lütfen alanları kontrol edin.', flatten(parsed.error));
  const stored = await read((db) => db.users.find((u) => u.id === user.id)?.passwordHash ?? '');
  if (!stored || !(await verifyPassword(parsed.data.password, stored))) return fail(400, 'Parola hatalı.', { password: 'Parola hatalı.' });
  const res = await deleteUserAccount(user.id);
  if (res === 'lastadmin') return fail(409, 'Son yönetici hesabı silinemez. Önce başka bir kullanıcıya yönetici rolü verin.');
  if (res !== 'deleted') return fail(404, 'Hesap bulunamadı.');
  return json({ ok: true });
}
