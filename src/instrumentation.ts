/**
 * Uyanık tutma (Render ücretsiz plan): servis 15 dk dış trafik almazsa uyur.
 * GitHub zamanlanmış işleri saatlerce gecikebildiği için sunucu kendi genel adresine
 * 10 dakikada bir hafif /api/health isteği atar. İstek Render'ın genel ağ geçidinden
 * geçtiği için dış trafik sayılır. Yalnızca Render'ın otomatik verdiği RENDER_EXTERNAL_URL
 * varken çalışır (yerelde, testte ve CI'da çalışmaz). Kapatmak için: NARJ_KEEPALIVE=0.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const base = process.env.RENDER_EXTERNAL_URL;
  if (!base || process.env.NARJ_KEEPALIVE === '0') return;
  const g = globalThis as typeof globalThis & { __narjKeepalive?: ReturnType<typeof setInterval> };
  if (g.__narjKeepalive) return;
  const url = new URL('/api/health', base).toString();
  const ping = async () => {
    try {
      await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(30_000), headers: { 'user-agent': 'narj-keepalive' } });
    } catch {
      // Ağ hatası önemsiz; bir sonraki turda tekrar denenir.
    }
  };
  g.__narjKeepalive = setInterval(ping, 10 * 60 * 1000);
  g.__narjKeepalive.unref?.();
}
