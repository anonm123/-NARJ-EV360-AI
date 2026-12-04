'use client';

import { useActionState, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { verifyMfaLoginAction, type FormState } from '@/app/actions/auth';
import { confirmMfaSetupAction, disableMfaAction } from '@/app/actions/mfa';
import { Field, Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

function CodeInput({ id, invalid, value, onChange }: { id: string; invalid?: boolean; value: string; onChange: (v: string) => void }) {
  return (
    <Input
      id={id}
      name="code"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      maxLength={7}
      required
      placeholder="123456"
      className="text-center font-display text-2xl tracking-[0.4em]"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? `${id}-error` : undefined}
    />
  );
}

export function MfaLoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(verifyMfaLoginAction, {});
  const [code, setCode] = useState('');
  const e = state.errors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <Field label="Doğrulama kodu" htmlFor="mfa-code" error={e.code} hint="Doğrulayıcı uygulamadaki 6 haneli kod.">
        <CodeInput id="mfa-code" invalid={!!e.code} value={code} onChange={setCode} />
      </Field>
      {state.message && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{state.message}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending || code.length !== 6}>
        <ShieldCheck aria-hidden /> {pending ? 'Doğrulanıyor…' : 'Doğrula ve giriş yap'}
      </Button>
    </form>
  );
}

export function MfaSetupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(confirmMfaSetupAction, {});
  const [code, setCode] = useState('');
  const e = state.errors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label="Uygulamadaki 6 haneli kod" htmlFor="mfa-setup" error={e.code}>
        <CodeInput id="mfa-setup" invalid={!!e.code} value={code} onChange={setCode} />
      </Field>
      {state.message && <p role="alert" className="text-sm text-danger">{state.message}</p>}
      <Button type="submit" disabled={pending || code.length !== 6}>{pending ? 'Doğrulanıyor…' : 'Etkinleştir'}</Button>
    </form>
  );
}

export function MfaDisableForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(disableMfaAction, {});
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const e = state.errors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label="Parola" htmlFor="mfa-off-pw" error={e.password}>
        <Input id="mfa-off-pw" name="password" type="password" autoComplete="current-password" value={password} onChange={(ev) => setPassword(ev.target.value)} />
      </Field>
      <Field label="Güncel kod" htmlFor="mfa-off-code" error={e.code}>
        <CodeInput id="mfa-off-code" invalid={!!e.code} value={code} onChange={setCode} />
      </Field>
      {state.message && <p role="alert" className="text-sm text-danger">{state.message}</p>}
      <Button type="submit" variant="ghost" disabled={pending}>{pending ? 'Kapatılıyor…' : 'İki adımlı doğrulamayı kapat'}</Button>
    </form>
  );
}
