import type { Metadata } from 'next';
import { PrivacyDocument } from '@/components/legal/privacy-document';

// Veri sorumlusu bilgileri çalışma anında ortam değişkenlerinden okunur.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Gizlilik Politikası',
  description: 'NARJ web sitesi ve Android uygulaması için gizlilik politikası: hangi veriler, neden, ne kadar süre işlenir; konum, cihaz, ödeme, üçüncü taraflar, güvenlik ve hesap silme.',
  alternates: { canonical: '/privacy', languages: { tr: '/privacy', en: '/privacy/en' } },
};

export default function Page() {
  return <PrivacyDocument lang="tr" />;
}
