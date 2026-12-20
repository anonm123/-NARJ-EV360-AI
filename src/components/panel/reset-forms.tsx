'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { CheckCircle2, KeyRound, Send } from 'lucide-react';
import { forgotPasswordAction, resetPasswordAction } from '@/app/actions/reset';
import type { FormState } from '@/app/actions/auth';
import { Field, Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function ForgotForm() {
  const [s, action, pending] = useActionState<FormState, FormData>(forgotPasswordAction, {});
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  if (s.ok) {
    return (
      <div role="status" className="grid gap-3 rounded-2xl border border-neon/30 bg-neon/5 p-5" data-testid="forgot-done">
        <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-5 text-neon" aria-hidden /> Talebiniz alındı</p>
        <p className="text-sm text-muted">Bu adresle kayıtlı bir hesap varsa, kurucu ekibimiz talebinizi inceleyip <strong className="text-fg">tek kullanımlık parola sıfırlama bağlantısını</strong> e-posta adresinize gönderecek. Bağlantı 2 saat geçerlidir. Gereksiz klasörünü de kontrol edin.</p>
        <p className="text-xs text-subtle">Güvenliğiniz için bu adresle hesap olup olmadığı burada gösterilmez.</p>
        <Link href="/giris" className="text-sm font-semibold text-neon hover:underline">Giriş sayfasına dön</Link>
      </div>
    );
  }
  const e = s.errors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <div className="hidden" aria-hidden><label>Web sitesi <input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <Field label="Hesabınızın e-posta adresi" htmlFor="fp-email" error={e.email}>
        <Input id="fp-email" name="email" type="email" autoComplete="email" required value={email} onChange={(ev) => setEmail(ev.target.value)} aria-invalid={!!e.email} aria-describedby={e.email ? 'fp-email-error' : undefined} />
      </Field>
      <Field label="Not (isteğe bağlı)" htmlFor="fp-note">
        <textarea id="fp-note" name="note" maxLength={500} rows={3} value={note} onChange={(ev) => setNote(ev.target.value)} placeholder="Örn. Telefonu değiştirdim, uygulamaya giremiyorum." className="w-full rounded-xl border border-line-strong bg-surface-2 px-3 py-2 text-sm outline-none focus:border-neon/60" />
      </Field>
      {s.message && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{s.message}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}><Send aria-hidden /> {pending ? 'Gönderiliyor…' : 'Sıfırlama talebi gönder'}</Button>
      <p className="text-center text-sm text-muted">Parolanızı hatırladınız mı? <Link href="/giris" className="font-semibold text-neon hover:underline">Giriş yapın</Link></p>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [s, action, pending] = useActionState<FormState, FormData>(resetPasswordAction, {});
  const [pw, setPw] = useState({ password: '', confirm: '' });
  const e = s.errors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="t" value={token} />
      <Field label="Yeni parola" htmlFor="rp-pw" error={e.password}>
        <Input id="rp-pw" name="password" type="password" autoComplete="new-password" required value={pw.password} onChange={(ev) => setPw({ ...pw, password: ev.target.value })} aria-invalid={!!e.password} aria-describedby="rp-pw-hint" />
      </Field>
      <p id="rp-pw-hint" className="-mt-3 text-xs text-subtle">En az 10 karakter; büyük harf, küçük harf ve rakam içermeli.</p>
      <Field label="Yeni parola (tekrar)" htmlFor="rp-confirm" error={e.confirm}>
        <Input id="rp-confirm" name="confirm" type="password" autoComplete="new-password" required value={pw.confirm} onChange={(ev) => setPw({ ...pw, confirm: ev.target.value })} aria-invalid={!!e.confirm} />
      </Field>
      {s.message && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{s.message} <Link href="/sifremi-unuttum" className="font-semibold underline">Yeni talep</Link></p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}><KeyRound aria-hidden /> {pending ? 'Kaydediliyor…' : 'Yeni parolayı kaydet'}</Button>
    </form>
  );
}
