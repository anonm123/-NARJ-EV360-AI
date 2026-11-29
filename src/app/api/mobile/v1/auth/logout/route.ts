import { json, revokeBearer } from '@/lib/server/mobile-auth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  await revokeBearer(req);
  return json({ ok: true });
}
