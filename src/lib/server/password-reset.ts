import 'server-only';
import { passwordSchema } from '@/lib/validation';
import { isTokenShape, newResetToken, RESET_REQUEST_COOLDOWN_MS, resetMatches } from '@/lib/reset-core';
import { siteUrl } from '@/lib/site-url';
import { hashPassword, type PublicUser } from './auth';
import { newId, read, write, type Ticket } from './db';
import { founderAudit, isFounder, maskEmail, pushAlert, recordSecurity } from './founder';

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
export const RESET_SUBJECT = 'Parola sıfırlama talebi';

/**
 * “Şifremi unuttum”: talebi kurucunun Gelen kutusuna düşürür. Otomatik e-posta gönderilmez
 * (ücretli e-posta servisi yok); kurucu tek kullanımlık bağlantıyı kendisi iletir.
 * Hesabın var olup olmadığı istemciye hiçbir zaman söylenmez.
 */
export async function requestPasswordReset(emailRaw: unknown, note: unknown, source: Ticket['source']): Promise<{ ok: boolean; error?: string }> {
  const email = String(emailRaw ?? '').trim().toLowerCase().slice(0, 160);
  if (!EMAIL_RE.test(email)) return { ok: false, error: 'Geçerli bir e-posta adresi girin.' };
  const extra = String(note ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, 500);
  await write((db) => {
    const u = db.users.find((x) => x.email === email);
    const since = Date.now() - RESET_REQUEST_COOLDOWN_MS;
    const recent = db.tickets.some((t) => t.subject === RESET_SUBJECT && t.email === email && new Date(t.createdAt).getTime() > since);
    if (recent) return; // aynı adres için 24 saatte bir talep yeterli
    const now = new Date().toISOString();
    const lines = u
      ? [
          `${email} adresiyle kayıtlı hesap parolasını unuttuğunu bildirdi.`,
          ...(u.disabledAt ? ['UYARI: Bu hesap askıda.'] : []),
          isFounder(u) ? 'Bu bir kurucu hesabı: bağlantıyla sıfırlanamaz.' : 'Sağdaki “Parola sıfırlama bağlantısı oluştur” düğmesiyle tek kullanımlık bağlantı oluşturun ve bu adrese e-postayla gönderin. Bağlantı 2 saat geçerlidir.',
        ]
      : [`${email} adresiyle parola sıfırlama istendi, ancak bu adresle kayıtlı hesap YOK.`, 'Kişi farklı bir adresle kaydolmuş olabilir; gerekirse e-postayla yanıtlayın.'];
    if (extra) lines.push('', `Kullanıcının notu: ${extra}`);
    db.counters.ticketSeq = Math.max(db.counters.ticketSeq, db.tickets.length) + 1;
    const t: Ticket = {
      id: newId('tkt'),
      no: db.counters.ticketSeq,
      userId: null,
      name: u?.name ?? 'Kayıtsız adres',
      email,
      category: 'destek',
      subject: RESET_SUBJECT,
      priority: u ? 'yuksek' : 'normal',
      status: 'acik',
      messages: [{ id: newId('msg'), from: 'user', body: lines.join('\n'), at: now }],
      source,
      ...(u ? { resetFor: u.id } : {}),
      createdAt: now,
      updatedAt: now,
    };
    db.tickets.push(t);
    pushAlert(db, 'yeni_mesaj', `#${t.no} Parola sıfırlama talebi`, `${t.name} · ${maskEmail(email)}`, `/kurucu/gelen-kutusu/${t.id}`, u ? 'uyari' : 'bilgi');
  });
  return { ok: true };
}

export type IssueResult = { ok: true; url: string; email: string; name: string; expiresAt: string } | { ok: false; message: string };

/** Kurucu: hedef hesap için tek kullanımlık bağlantı üretir. Bağlantı yalnızca bu yanıtta görünür; sunucuda özeti saklanır. */
export async function issueResetLink(me: PublicUser, userId: string): Promise<IssueResult> {
  const { token, hash, expiresAt } = newResetToken();
  const r = await write((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (!u) return { ok: false as const, message: 'Kullanıcı bulunamadı.' };
    if (isFounder(u)) return { ok: false as const, message: 'Kurucu hesabı için bağlantı oluşturulamaz. Kendi parolanızı Panel → Profil bölümünden değiştirin.' };
    if (u.disabledAt) return { ok: false as const, message: 'Hesap askıda. Önce hesabı etkinleştirin.' };
    u.resetHash = hash;
    u.resetExpiresAt = expiresAt;
    founderAudit(db, me, 'reset_link_created', `kullanıcı #${u.seq ?? '—'}`, '2 saat geçerli, tek kullanımlık');
    for (const t of db.tickets) if (t.resetFor === u.id && t.status === 'acik') { t.status = 'beklemede'; t.updatedAt = new Date().toISOString(); }
    return { ok: true as const, email: u.email, name: u.name };
  });
  if (!r.ok) return r;
  const base = siteUrl().replace(/\/$/, '');
  return { ok: true, url: `${base}/parola-sifirla?t=${token}`, email: r.email, name: r.name, expiresAt };
}

/** Bağlantı geçerli mi? (Sayfa açılışında; hesabı ele vermeden yalnızca evet/hayır.) */
export async function resetTokenValid(token: unknown) {
  if (!isTokenShape(token)) return false;
  return read((db) => db.users.some((u) => !u.disabledAt && resetMatches(u, token)));
}

export type ConsumeResult = { ok: true } | { ok: false; errors?: Record<string, string>; message?: string };

/** Yeni parolayı kaydeder, bağlantıyı geçersiz kılar ve hesabın tüm oturumlarını kapatır. İki adımlı doğrulama açık kalır. */
export async function consumeReset(token: unknown, password: unknown, confirm: unknown): Promise<ConsumeResult> {
  if (!isTokenShape(token)) return { ok: false, message: 'Bağlantı geçersiz veya süresi dolmuş. Yeni bağlantı isteyin.' };
  const p = passwordSchema.safeParse(password);
  if (!p.success) return { ok: false, errors: { password: p.error.issues[0]?.message ?? 'Geçersiz parola.' } };
  if (password !== confirm) return { ok: false, errors: { confirm: 'Parolalar eşleşmiyor.' } };
  const hash = await hashPassword(p.data);
  const ok = await write((db) => {
    const u = db.users.find((x) => !x.disabledAt && resetMatches(x, token));
    if (!u || isFounder(u)) return false;
    u.passwordHash = hash;
    delete u.resetHash;
    delete u.resetExpiresAt;
    const before = db.sessions.length;
    db.sessions = db.sessions.filter((s) => s.userId !== u.id);
    recordSecurity(db, { type: 'password_reset', who: maskEmail(u.email), userId: u.id, detail: `kurucu bağlantısıyla; ${before - db.sessions.length} oturum kapatıldı` });
    for (const t of db.tickets) if (t.resetFor === u.id && t.status !== 'cozuldu') { t.status = 'cozuldu'; t.updatedAt = new Date().toISOString(); }
    return true;
  });
  return ok ? { ok: true } : { ok: false, message: 'Bağlantı geçersiz veya süresi dolmuş. Yeni bağlantı isteyin.' };
}
