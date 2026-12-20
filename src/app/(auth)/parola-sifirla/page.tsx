import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetForm } from '@/components/panel/reset-forms';
import { resetTokenValid } from '@/lib/server/password-reset';

export const metadata: Metadata = { title: 'Yeni parola', robots: { index: false }, referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const valid = await resetTokenValid(t);
  return (
    <>
      <h1 className="text-[clamp(1.9rem,1.5rem+1.6vw,2.6rem)] font-semibold">Yeni parola belirleyin</h1>
      {valid && t ? (
        <>
          <p className="mb-8 mt-2 text-muted">Yeni parolanızı kaydettiğinizde tüm cihazlardaki oturumlarınız kapanır. İki adımlı doğrulama açıksa girişte kod yine istenir.</p>
          <ResetForm token={t} />
        </>
      ) : (
        <div className="mt-6 grid gap-3 rounded-2xl border border-warn/40 bg-warn/10 p-5" data-testid="reset-invalid">
          <p className="font-semibold">Bağlantı geçersiz veya süresi dolmuş</p>
          <p className="text-sm text-muted">Sıfırlama bağlantıları 2 saat geçerlidir ve yalnızca bir kez kullanılabilir.</p>
          <Link href="/sifremi-unuttum" className="text-sm font-semibold text-neon hover:underline">Yeni sıfırlama talebi gönderin →</Link>
        </div>
      )}
    </>
  );
}
