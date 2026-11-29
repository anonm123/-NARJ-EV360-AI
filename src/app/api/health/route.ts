import { NextResponse } from 'next/server';
import { STORAGE_BACKEND } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

/**
 * Hafif sağlık kontrolü: veritabanına veya dış servislere dokunmaz (Render healthcheck + uyanık tutma).
 * `storage`: kayıtların kalıcı olup olmadığı (redis = kalıcı, file = sunucu yeniden başlayınca silinir).
 */
export function GET() {
  return NextResponse.json({ ok: true, storage: STORAGE_BACKEND, time: new Date().toISOString() }, { headers: { 'Cache-Control': 'no-store' } });
}
