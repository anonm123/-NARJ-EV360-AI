import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Hesap ve Veri Silme',
  description: 'NAR-J EV360-AI hesabınızı ve kişisel verilerinizi nasıl silebileceğinizi açıklar (KVKK ve Google Play hesap silme gereklilikleri).',
};

/** Google Play "hesap silme" bağlantısı olarak da kullanılacak herkese açık sayfa. */
export default async function Page({ searchParams }: { searchParams: Promise<{ durum?: string }> }) {
  const { durum } = await searchParams;
  return (
    <article className="shell max-w-3xl pb-10 pt-28 sm:pt-36">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon">KVKK · Hesap silme</p>
      <h1 className="mt-4 text-[clamp(2rem,1.5rem+2vw,3rem)] font-semibold">Hesap ve veri silme</h1>
      {durum === 'silindi' && (
        <p role="status" className="mt-6 flex items-start gap-3 rounded-2xl border border-ok/40 bg-ok/5 p-4 text-sm text-fg">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden />
          Hesabınız ve ilişkili kişisel verileriniz silindi; tüm oturumlarınız kapatıldı.
        </p>
      )}
      <div className="mt-8 space-y-6 text-[0.98rem] leading-relaxed text-muted [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-fg [&_li]:ml-5 [&_li]:list-decimal [&_ul_li]:list-disc [&_ol]:space-y-2 [&_ul]:space-y-2">
        <h2>Kendiniz silin (önerilen, anında)</h2>
        <ol>
          <li>NAR-J web sitesinde veya mobil uygulamada (<em>Hesabım → Hesabımı sil</em>) hesabınızla giriş yapın.</li>
          <li><Link href="/panel/profil#hesap-sil" prefetch={false} className="inline-flex min-h-11 items-center text-neon underline-offset-2 hover:underline">Panel → Profil &amp; güvenlik → Hesabı sil</Link> bölümüne gidin.</li>
          <li>Parolanızı girin ve onay için <strong className="text-fg">HESABIMI SİL</strong> yazın.</li>
        </ol>
        <h2>Silinen veriler</h2>
        <ul>
          <li>Hesap bilgileri (ad, e-posta, şirket, parola özeti) ve tüm oturumlar</li>
          <li>Garajdaki araçlar, kayıtlı rotalar ve filo kayıtları</li>
          <li>Aynı e-posta adresiyle verilen erken erişim talepleri</li>
        </ul>
        <h2>Silinmeyen / anonimleştirilen veriler</h2>
        <ul>
          <li>Demo rezervasyon kayıtları sizinle ilişkisi kaldırılarak anonimleştirilir (kişisel veri içermez).</li>
          <li>Güvenlik işlem kaydında yalnızca &quot;bir kullanıcı hesabını sildi&quot; bilgisi kalır; e-posta veya ad tutulmaz.</li>
          <li>Barındırma sağlayıcısının teknik yedeklerinde bulunan veriler, yedek saklama süresi dolunca kendiliğinden silinir (bkz. Veri Saklama Politikası).</li>
        </ul>
        <h2>Mobil uygulamadaki veriler</h2>
        <p>Mobil uygulama cihazınızda yalnızca seçtiğiniz varsayılan araç gibi arayüz tercihlerini şifreli olarak saklar. Bunları <em>Hesabım → Uygulama tercihlerini sıfırla</em> ile ya da uygulamayı kaldırarak silebilirsiniz.</p>
        <h2>Giriş yapamıyorsanız</h2>
        <p>
          <Link href="/iletisim" className="inline-flex min-h-11 items-center text-neon underline-offset-2 hover:underline">İletişim formu</Link> üzerinden hesabınıza kayıtlı e-posta adresiyle silme talebi gönderin. Kimliğinizi doğruladıktan sonra talebiniz KVKK m.13 uyarınca en geç 30 gün içinde sonuçlandırılır.
        </p>
        <p>
          Hangi verilerin işlendiği ve saklama süreleri:{' '}
          <Link href="/privacy" className="inline-flex min-h-11 items-center text-neon underline-offset-2 hover:underline">Gizlilik Politikası</Link> ·{' '}
          <Link href="/privacy/en" hrefLang="en" className="inline-flex min-h-11 items-center text-neon underline-offset-2 hover:underline">Privacy Policy (English)</Link>
        </p>
        <p className="text-xs text-subtle">Taslak metin — yayın öncesi hukuk danışmanı tarafından gözden geçirilmelidir.</p>
      </div>
    </article>
  );
}
