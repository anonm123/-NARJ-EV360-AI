import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { FounderShell } from '@/components/founder/shell';
import { read } from '@/lib/server/db';
import { requireFounder } from '@/lib/server/founder';

export const metadata: Metadata = {
  title: { default: 'Founder Control Center', template: '%s · NARJ FCC' },
  description: 'Executive Intelligence & Operations Management',
  robots: { index: false, follow: false, nocache: true },
};
export const dynamic = 'force-dynamic';

export default async function FounderLayout({ children }: { children: React.ReactNode }) {
  const me = await requireFounder(); // kurucu değilse 404 (sunucu tarafı)
  const theme = (await cookies()).get('fcc_theme')?.value === 'light' ? 'light' : 'dark';
  const counts = await read((db) => ({ tickets: db.tickets.filter((t) => !t.readAt).length, alerts: db.alerts.filter((a) => !a.readAt).length }));
  return <FounderShell name={me.name} theme={theme} counts={counts}>{children}</FounderShell>;
}
