'use client';

import { useActionState, useEffect, useRef } from 'react';
import { Send } from 'lucide-react';
import type { FormState } from '@/app/actions/auth';
import { Textarea } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

/** Mesaj dizisine yanıt yazma (kullanıcı veya kurucu tarafı aynı bileşeni kullanır). */
export function ReplyForm({ id, action, label = 'Yanıt yaz', extra }: { id: string; action: (p: FormState, fd: FormData) => Promise<FormState>; label?: string; extra?: React.ReactNode }) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={run} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`reply-${id}`} className="text-sm font-semibold">{label}</label>
      <Textarea id={`reply-${id}`} name="body" maxLength={4000} required rows={4} />
      {extra}
      {state.message && <p role="alert" className="text-sm text-danger">{state.message}</p>}
      <Button type="submit" disabled={pending} className="justify-self-start"><Send aria-hidden /> {pending ? 'Gönderiliyor…' : 'Gönder'}</Button>
    </form>
  );
}
