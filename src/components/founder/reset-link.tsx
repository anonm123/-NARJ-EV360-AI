'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { Copy, KeyRound, Mail } from 'lucide-react';
import { issueResetLinkAction, type ResetLinkState } from '@/app/actions/reset';
import { btnOutline, btnPrimary } from './ui';

/** Kurucu: tek kullanımlık parola sıfırlama bağlantısı oluşturur ve yalnızca bir kez gösterir. */
export function ResetLinkButton({ userId, back }: { userId: string; back: string }) {
  const [s, action, pending] = useActionState<ResetLinkState, FormData>(issueResetLinkAction, {});
  const [copied, setCopied] = useState(false);
  const mail = s.url && s.email
    ? `mailto:${s.email}?subject=${encodeURIComponent('NARJ — Parola sıfırlama bağlantınız')}&body=${encodeURIComponent(`Merhaba ${s.name ?? ''},\n\nNARJ hesabınız için parola sıfırlama talebinizi aldık. Aşağıdaki bağlantıdan yeni parolanızı belirleyebilirsiniz. Bağlantı 2 saat geçerlidir ve yalnızca bir kez kullanılabilir:\n\n${s.url}\n\nBu talebi siz yapmadıysanız bu e-postayı dikkate almayın; parolanız değişmez.\n\nNARJ`)}`
    : undefined;
  return (
    <div className="grid gap-3">
      <form action={action}>
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="back" value={back} />
        <button className={btnPrimary} disabled={pending}><KeyRound className="size-4" aria-hidden /> {pending ? 'Oluşturuluyor…' : s.url ? 'Yeni bağlantı oluştur' : 'Parola sıfırlama bağlantısı oluştur'}</button>
      </form>
      {s.message && <p role="alert" className="text-sm text-warn">{s.message} {s.sudo && <Link className="font-semibold text-neon hover:underline" href={s.sudo}>Doğrula →</Link>}</p>}
      {s.url && (
        <div className="grid gap-2 rounded-2xl border border-neon/30 bg-neon/5 p-3">
          <p className="text-xs text-muted">Bu bağlantı yalnızca şimdi gösterilir, 2 saat geçerli ve tek kullanımlıktır. Yalnızca hesap sahibine ({s.email}) gönderin. Yeni bağlantı oluşturursanız eskisi geçersiz olur.</p>
          <input readOnly value={s.url} aria-label="Sıfırlama bağlantısı" className="min-h-10 w-full rounded-lg border border-line bg-surface-2 px-2 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} data-testid="reset-url" />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnOutline} onClick={async () => { try { await navigator.clipboard.writeText(s.url!); setCopied(true); } catch { setCopied(false); } }}><Copy className="size-4" aria-hidden /> {copied ? 'Kopyalandı' : 'Kopyala'}</button>
            {mail && <a className={btnOutline} href={mail}><Mail className="size-4" aria-hidden /> E-postayla gönder</a>}
          </div>
        </div>
      )}
    </div>
  );
}
