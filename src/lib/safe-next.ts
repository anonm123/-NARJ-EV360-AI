/** Giriş sonrası yalnızca site içi panel/kurucu adreslerine dönülür (açık yönlendirme yok). */
export function safeNextPath(v: unknown): string {
  const s = typeof v === 'string' ? v : '';
  if (s.startsWith('//') || s.includes('\\')) return '/panel';
  return /^\/(panel|kurucu)(\/|\?|$)/.test(s) ? s : '/panel';
}
