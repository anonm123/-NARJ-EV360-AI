import Link from 'next/link';
import { PanelHeader } from '@/components/panel/panel-shell';
import { DeleteAccountForm, ProfileForm, PasswordForm } from '@/components/panel/profile-forms';
import { Card } from '@/components/ui/card';
import { requireUser } from '@/lib/server/auth';
import { marketingConsentAction } from '@/app/actions/support';

export default async function Page() {
  const user = await requireUser();
  return (
    <>
      <PanelHeader title="Profil & güvenlik" description={user.email} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6"><h2 className="mb-5 font-display text-lg font-semibold">Profil bilgileri</h2><ProfileForm name={user.name} company={user.company} /></Card>
        <Card className="p-6"><h2 className="mb-5 font-display text-lg font-semibold">Parola</h2><PasswordForm /></Card>
        <Card variant="outline" className="p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-semibold">Hesap bilgisi</h2>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-subtle">Rol</dt><dd className="font-semibold">{user.role}</dd></div>
            <div><dt className="text-subtle">Oluşturulma</dt><dd className="font-semibold">{new Date(user.createdAt).toLocaleDateString('tr-TR')}</dd></div>
            <div><dt className="text-subtle">Son giriş</dt><dd className="font-semibold">{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString('tr-TR') : '—'}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-subtle">Diğer KVKK m.11 talepleriniz (bilgi, düzeltme, itiraz) için iletişim formunu kullanabilirsiniz.</p>
          <Link href="/privacy" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-neon hover:underline">Gizlilik Politikası (hangi veriler, neden, ne kadar süre)</Link>
        </Card>
        <Card variant="outline" className="p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-semibold">İki adımlı doğrulama</h2>
          <p className="mt-2 text-sm text-muted">{user.mfaEnabledAt ? 'Etkin — girişte doğrulayıcı uygulamadaki kod istenir.' : 'Kapalı. Parolanız ele geçse bile hesabınızı korumak için etkinleştirin.'}</p>
          <Link href="/panel/guvenlik" className="mt-4 inline-flex min-h-11 items-center font-semibold text-neon hover:underline">{user.mfaEnabledAt ? 'Ayarları gör' : 'Etkinleştir'}</Link>
        </Card>
        <Card variant="outline" className="p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-semibold">İletişim izinleri</h2>
          <p className="mt-2 text-sm text-muted">Hizmet duyuruları (bakım, güvenlik, yeni özellik) Mesajlarım bölümüne her zaman gelir. Kampanya ve tanıtım duyuruları yalnızca izin verirseniz gönderilir; izninizi istediğiniz zaman geri alabilirsiniz.</p>
          <form action={marketingConsentAction} className="mt-4 flex flex-wrap items-center gap-3">
            <input type="hidden" name="on" value={user.marketingConsentAt ? '0' : '1'} />
            <span className="text-sm">Kampanya duyuruları: <strong className={user.marketingConsentAt ? 'text-ok' : 'text-muted'}>{user.marketingConsentAt ? `Açık (${new Date(user.marketingConsentAt).toLocaleDateString('tr-TR')})` : 'Kapalı'}</strong></span>
            <button type="submit" className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-4 text-sm font-semibold hover:border-neon/60">{user.marketingConsentAt ? 'İzni geri al' : 'İzin ver'}</button>
          </form>
        </Card>
        <Card variant="outline" className="border-danger/30 p-6 lg:col-span-2" id="hesap-sil">
          <h2 className="font-display text-lg font-semibold text-danger">Hesabı sil</h2>
          <p className="mt-2 text-sm text-muted">Hesabınız, oturumlarınız, araçlarınız, kayıtlı rotalarınız, filo kayıtlarınız, mesajlarınız ve aynı e-postayla verdiğiniz erken erişim talepleri <strong className="text-fg">kalıcı olarak silinir</strong>; demo rezervasyonlar sizinle ilişkisi kaldırılarak anonimleştirilir. Bu işlem geri alınamaz.</p>
          <div className="mt-5 max-w-md"><DeleteAccountForm /></div>
        </Card>
      </div>
    </>
  );
}
