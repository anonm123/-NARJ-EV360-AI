'use client';

import { useActionState, useEffect, useRef } from 'react';
import type { FormState } from '@/app/actions/auth';
import { cn } from '@/lib/utils';
import { btnPrimary } from './ui';

/** useActionState tabanlı form: sunucu doğrulama mesajlarını gösterir, başarıda formu sıfırlar. */
export function ActionForm({ action, children, submit, className, resetOnOk = true }: { action: (p: FormState, fd: FormData) => Promise<FormState>; children: React.ReactNode; submit: string; className?: string; resetOnOk?: boolean }) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && resetOnOk) ref.current?.reset();
  }, [state, resetOnOk]);
  const errs = state.errors ? Object.values(state.errors).filter(Boolean) : [];
  return (
    <form ref={ref} action={run} className={cn('grid gap-3', className)}>
      {children}
      {(state.message || errs.length > 0) && (
        <p role={state.ok ? 'status' : 'alert'} className={cn('text-sm', state.ok ? 'text-ok' : 'text-danger')}>{state.message ?? errs.join(' ')}</p>
      )}
      <button type="submit" disabled={pending} className={cn(btnPrimary, 'justify-self-start')}>{pending ? 'İşleniyor…' : submit}</button>
    </form>
  );
}
