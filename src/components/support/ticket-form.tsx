'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { createTicketAction } from '@/app/actions/support';
import type { FormState } from '@/app/actions/auth';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { TICKET_CATEGORIES } from '@/lib/founder/tickets-core';

/** Kurucuya ulaş / öneri / hata / şikâyet / bilgi / destek / özellik / iş birliği / yatırımcı / operatör. */
export function TicketForm({ signedIn, defaultCategory = 'kurucu' }: { signedIn: boolean; defaultCategory?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createTicketAction, {});
  const v = state.values ?? {};
  const [cat, setCat] = useState(v.category || defaultCategory);
  if (state.ok) {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center" role="status">
        <CheckCircle2 className="size-12 text-ok" aria-hidden />
        <p className="font-display text-xl font-semibold">Mesajınız iletildi</p>
        <p className="max-w-md text-muted">{state.message}</p>
        {signedIn && <Link href="/panel/mesajlar" className="text-sm font-semibold text-neon">Mesajlarım →</Link>}
      </div>
    );
  }
  const e = state.errors ?? {};
  const meta = TICKET_CATEGORIES.find((c) => c.id === cat);
  const needsCompany = cat === 'isbirligi' || cat === 'yatirimci' || cat === 'operator';
  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2" noValidate>
      <Field label="Konu" htmlFor="tk-cat" error={e.category} className="sm:col-span-2">
        <Select id="tk-cat" name="category" value={cat} onChange={(x) => setCat(x.target.value)}>
          {TICKET_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </Select>
      </Field>
      {!signedIn && (
        <>
          <Field label="Ad soyad" htmlFor="tk-name" error={e.name}>
            <Input id="tk-name" name="name" autoComplete="name" required defaultValue={v.name} aria-invalid={!!e.name} />
          </Field>
          <Field label="E-posta (yanıt için)" htmlFor="tk-email" error={e.email}>
            <Input id="tk-email" name="email" type="email" autoComplete="email" required defaultValue={v.email} aria-invalid={!!e.email} />
          </Field>
        </>
      )}
      {needsCompany && (
        <Field label="Şirket / kurum" htmlFor="tk-company" error={e.company} className="sm:col-span-2">
          <Input id="tk-company" name="company" autoComplete="organization" defaultValue={v.company} aria-invalid={!!e.company} />
        </Field>
      )}
      <Field label="Başlık" htmlFor="tk-subject" error={e.subject} className="sm:col-span-2">
        <Input id="tk-subject" name="subject" maxLength={120} required defaultValue={v.subject} aria-invalid={!!e.subject} />
      </Field>
      <Field label="Mesajınız" htmlFor="tk-body" error={e.body} hint={meta?.hint} className="sm:col-span-2">
        <Textarea id="tk-body" name="body" maxLength={4000} required defaultValue={v.body} aria-invalid={!!e.body} />
      </Field>
      <div className="hidden" aria-hidden>
        <label htmlFor="tk-website">Web sitesi</label>
        <input id="tk-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {!signedIn && (
        <div className="sm:col-span-2">
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-muted">
            <input type="checkbox" name="consent" className="mt-1 size-5 shrink-0 accent-[#00E5D4]" aria-invalid={!!e.consent} />
            <span><Link href="/yasal/kvkk" className="text-neon underline-offset-2 hover:underline">KVKK Aydınlatma Metni</Link>’ni okudum; mesajımın yanıtlanması için ad ve e-postamın işlenmesini kabul ediyorum.</span>
          </label>
          {e.consent && <p role="alert" className="mt-1 text-sm text-danger">{e.consent}</p>}
        </div>
      )}
      <p className="text-xs text-subtle sm:col-span-2">Ek dosya şu an kabul edilmiyor. Kart, parola veya kimlik numarası gibi hassas bilgileri yazmayın.</p>
      {state.message && <p role="alert" className="text-sm text-danger sm:col-span-2">{state.message}</p>}
      <Button type="submit" size="lg" disabled={pending} className="sm:col-span-2 sm:justify-self-start">
        <Send aria-hidden /> {pending ? 'Gönderiliyor…' : 'Gönder'}
      </Button>
    </form>
  );
}
