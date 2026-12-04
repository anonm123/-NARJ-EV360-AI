import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { pendingMfaEmail } from '@/app/actions/auth';
import { MfaLoginForm } from '@/components/panel/mfa-forms';

export const metadata: Metadata = { title: 'İki adımlı doğrulama', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const email = await pendingMfaEmail();
  if (!email) redirect('/giris?m=sure');
  const safe = next && next.startsWith('/panel') && !next.startsWith('//') ? next : '/panel';
  return (
    <>
      <h1 className="text-[clamp(1.9rem,1.5rem+1.6vw,2.6rem)] font-semibold">İki adımlı doğrulama</h1>
      <p className="mb-8 mt-2 text-muted">
        <strong className="text-fg">{email}</strong> hesabı için doğrulayıcı uygulamanızdaki (Google Authenticator, Microsoft Authenticator vb.) 6 haneli kodu girin. Bu adım 5 dakika geçerlidir.
      </p>
      <MfaLoginForm next={safe} />
      <p className="mt-8 text-center text-sm text-muted">
        Telefonunuza erişemiyor musunuz? <Link href="/iletisim" className="font-semibold text-neon hover:underline">Destek</Link>
      </p>
    </>
  );
}
