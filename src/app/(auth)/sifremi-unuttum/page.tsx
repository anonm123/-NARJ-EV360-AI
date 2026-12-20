import type { Metadata } from 'next';
import { ForgotForm } from '@/components/panel/reset-forms';

export const metadata: Metadata = { title: 'Şifremi unuttum', robots: { index: false } };

export default function Page() {
  return (
    <>
      <h1 className="text-[clamp(1.9rem,1.5rem+1.6vw,2.6rem)] font-semibold">Şifremi unuttum</h1>
      <p className="mb-8 mt-2 text-muted">Hesabınızın e-posta adresini yazın. Talebiniz kurucu ekibimize iletilir; doğrulandıktan sonra size tek kullanımlık bir parola sıfırlama bağlantısı gönderilir.</p>
      <ForgotForm />
    </>
  );
}
