import { AlertTriangle, CheckCircle2, ExternalLink, ShieldCheck } from 'lucide-react';
import { PanelHeader } from '@/components/panel/panel-shell';
import { MfaDisableForm, MfaSetupForm } from '@/components/panel/mfa-forms';
import { Card } from '@/components/ui/card';
import { requireUser } from '@/lib/server/auth';
import { write } from '@/lib/server/db';
import { newTotpSecret, otpauthUri } from '@/lib/server/totp';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ zorunlu?: string; m?: string }> }) {
  const { zorunlu, m } = await searchParams;
  const user = await requireUser();

  if (user.mfaEnabledAt) {
    return (
      <>
        <PanelHeader title="İki adımlı doğrulama" description={user.email} />
        <Card className="max-w-xl p-6">
          <p className="flex items-center gap-2 font-semibold text-ok"><CheckCircle2 className="size-5" aria-hidden /> Etkin</p>
          <p className="mt-2 text-sm text-muted">
            {new Date(user.mfaEnabledAt).toLocaleString('tr-TR')} tarihinden beri girişte parolanıza ek olarak doğrulayıcı uygulamadaki kod istenir.
            {m === 'etkin' && ' Kurulum tamamlandı.'}
          </p>
          {user.role === 'admin' ? (
            <p className="mt-4 text-sm text-subtle">Yönetici hesaplarında iki adımlı doğrulama zorunludur ve kapatılamaz. Telefonunuzu kaybederseniz site sahibi Render → Environment’a <code>NARJ_MFA_RESET_EMAIL</code> = e-postanız ekleyerek bir kez sıfırlayabilir (girişten sonra kaldırın).</p>
          ) : (
            <div className="mt-6"><MfaDisableForm /></div>
          )}
        </Card>
      </>
    );
  }

  // Doğrulanana kadar bekleyen gizli anahtar (sayfa yenilense de aynı kalır).
  const secret = await write((db) => {
    const u = db.users.find((x) => x.id === user.id);
    if (!u) return '';
    u.mfaPendingSecret ??= newTotpSecret();
    return u.mfaPendingSecret;
  });
  const uri = otpauthUri(secret, user.email);
  const grouped = secret.match(/.{1,4}/g)?.join(' ') ?? secret;

  return (
    <>
      <PanelHeader title="İki adımlı doğrulama" description="Hesabınızı parola çalınmasına karşı koruyun." />
      {(zorunlu || user.role === 'admin') && (
        <p role="note" className="mb-6 flex max-w-xl items-start gap-2 rounded-2xl border border-warn/40 bg-warn/5 p-4 text-sm text-muted">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
          <span><strong className="text-fg">Yönetim paneli için zorunlu.</strong> Yönetici hesapları iki adımlı doğrulama etkinleştirilmeden kullanıcı verilerine erişemez.</span>
        </p>
      )}
      {m === 'kapali' && <p role="status" className="mb-6 text-sm text-ok">İki adımlı doğrulama kapatıldı.</p>}
      <Card className="max-w-xl space-y-6 p-6">
        <ol className="space-y-5 text-sm text-muted">
          <li>
            <p className="font-semibold text-fg">1. Doğrulayıcı uygulama kurun</p>
            <p className="mt-1">Google Authenticator, Microsoft Authenticator veya Aegis (ücretsiz).</p>
          </li>
          <li>
            <p className="font-semibold text-fg">2. NARJ hesabını ekleyin</p>
            <p className="mt-1">Telefondaysanız aşağıdaki düğmeye dokunun; uygulama hesabı kendisi ekler. Olmazsa uygulamada “Kurulum anahtarı gir” seçip anahtarı yazın (zaman tabanlı).</p>
            <a href={uri} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-neon/40 px-4 font-semibold text-neon hover:bg-neon/10">
              <ExternalLink className="size-4" aria-hidden /> Doğrulayıcı uygulamada aç
            </a>
            <p className="mt-3 text-xs text-subtle">Kurulum anahtarı (kimseyle paylaşmayın):</p>
            <code data-testid="mfa-secret" className="mt-1 block select-all break-all rounded-lg border border-line bg-bg2 px-3 py-2 font-mono text-base text-fg">{grouped}</code>
          </li>
          <li>
            <p className="font-semibold text-fg">3. Uygulamanın gösterdiği kodu girin</p>
          </li>
        </ol>
        <MfaSetupForm />
        <p className="flex items-start gap-2 text-xs text-subtle"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> Anahtar yalnızca sunucuda saklanır; tarayıcıya ve mobil uygulamaya gönderilmez.</p>
      </Card>
    </>
  );
}
