import type { Metadata } from 'next';
import { PrivacyDocument } from '@/components/legal/privacy-document';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Privacy policy for the NARJ website and Android app: what data is processed, why and for how long; location, device, payments, third parties, security and account deletion.',
  alternates: { canonical: '/privacy/en', languages: { tr: '/privacy', en: '/privacy/en' } },
};

export default function Page() {
  return <PrivacyDocument lang="en" />;
}
