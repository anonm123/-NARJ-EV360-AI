import { ShieldCheck } from 'lucide-react';
import { elevateAction } from '@/app/actions/founder';
import { ActionForm } from '@/components/founder/action-form';
import { Field, inputCls, Note, PageHead, Panel } from '@/components/founder/ui';
import { requireFounder } from '@/lib/server/founder';

export const metadata = { title: 'Yeniden doğrulama' };

export default async function SudoPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const me = await requireFounder();
  const { next = '/kurucu' } = await searchParams;
  return (
    <div className="mx-auto grid max-w-md gap-5">
      <PageHead title="Yeniden doğrulama" subtitle="Kritik işlem: devam etmek için doğrulayıcı uygulamanızdaki 6 haneli kodu girin. Onay 10 dakika geçerlidir." />
      {!me.mfaEnabledAt ? (
        <Note tone="danger">Bu hesapta iki adımlı doğrulama açık değil. Kritik işlemler yapılamaz — önce Panel → Güvenlik bölümünden etkinleştirin.</Note>
      ) : (
        <Panel title={<span className="inline-flex items-center gap-2"><ShieldCheck className="size-4 text-neon" aria-hidden /> Doğrulayıcı kodu</span>}>
          <ActionForm action={elevateAction} submit="Doğrula ve devam et" resetOnOk={false}>
            <input type="hidden" name="next" value={next} />
            <Field label="6 haneli kod">
              <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus className={inputCls} />
            </Field>
          </ActionForm>
        </Panel>
      )}
    </div>
  );
}
