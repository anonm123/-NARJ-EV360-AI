import type { Metadata } from 'next';
import { PanelShell } from '@/components/panel/panel-shell';
import { requireUser } from '@/lib/server/auth';
import { getAppConfig } from '@/lib/server/config';
import { isFounder } from '@/lib/server/founder';

export const metadata: Metadata = { title: 'Panel', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const cfg = await getAppConfig();
  return (
    <PanelShell user={{ name: user.name, email: user.email, role: user.role, company: user.company, founder: isFounder(user) }}>
      {cfg.maintenance.on && <p role="status" className="mb-4 rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-warn">Bakım: {cfg.maintenance.message}</p>}
      {children}
    </PanelShell>
  );
}
