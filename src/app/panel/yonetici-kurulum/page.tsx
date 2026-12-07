import { notFound, redirect } from 'next/navigation';
import { PanelHeader } from '@/components/panel/panel-shell';
import { AdminSetupForm } from '@/components/panel/admin-setup-form';
import { Card } from '@/components/ui/card';
import { requireUser } from '@/lib/server/auth';
import { read } from '@/lib/server/db';
import { isFounder } from '@/lib/server/founder';

export default async function Page() {
  const user = await requireUser();
  if (isFounder(user)) redirect('/kurucu');
  const founderExists = await read((db) => db.users.some((u) => u.founderAt && !u.disabledAt));
  if (founderExists) notFound(); // kurulum tamamlandıktan sonra bu sayfa yoktur
  const configured = (process.env.NARJ_ADMIN_SETUP_CODE ?? '').length >= 16;
  return (
    <>
      <PanelHeader title="Kurucu hesabı kurulumu" description="Site sahibinin kendi hesabını kurucu hesabı yapması için tek seferlik adım." />
      <Card className="max-w-xl p-6">
        {configured ? (
          <>
            <p className="mb-5 text-sm text-muted">Render → Environment bölümüne eklediğiniz <code>NARJ_ADMIN_SETUP_CODE</code> değerini girin. Doğruysa <strong className="text-fg">{user.email}</strong> hesabı NARJ kurucu (super admin) hesabı olur ve ardından iki adımlı doğrulama kurulumu istenir. Kurulum bir kez yapılır; sonra bu sayfa kapanır.</p>
            <AdminSetupForm />
          </>
        ) : (
          <p className="text-sm text-muted">Kurulum kodu sunucuda tanımlı değil. Render → servis → Environment bölümüne en az 16 karakterlik rastgele bir <code>NARJ_ADMIN_SETUP_CODE</code> ekleyin, servis yeniden başlayınca bu sayfaya dönün.</p>
        )}
      </Card>
    </>
  );
}
