/** Uygulama yapılandırması: özellik bayrakları, bakım modu, minimum sürüm (saf işlevler). */
import type { AlertKind, AppConfig } from '@/lib/server/db';

export const FLAGS: { key: string; label: string; description: string }[] = [
  { key: 'registration', label: 'Yeni kayıt', description: 'Web ve uygulamada yeni hesap oluşturma.' },
  { key: 'tickets', label: 'İletişim / destek formları', description: 'Kullanıcıların kurucuya mesaj göndermesi.' },
  { key: 'leads', label: 'Erken erişim formu', description: 'Bekleme listesine kayıt.' },
  { key: 'analytics', label: 'Anonim kullanım istatistiği', description: 'Uygulamanın (izin veren kullanıcılarda) anonim olay göndermesi.' },
  { key: 'stations', label: 'Canlı istasyon servisi', description: 'Haritanın EPDK/OCM/OSM verisi.' },
  { key: 'roadRoute', label: 'Gerçek karayolu rotası', description: 'OSRM rota servisi.' },
  { key: 'assistant', label: 'NARJ Asistan', description: 'Uygulamadaki kural tabanlı asistan.' },
];

export const ALERT_LABEL: Record<AlertKind, string> = {
  yeni_kullanici: 'Yeni kullanıcı kaydı',
  yeni_mesaj: 'Yeni destek mesajı',
  yatirimci: 'Yeni yatırımcı başvurusu',
  operator: 'Yeni operatör başvurusu',
  isbirligi: 'Yeni iş birliği teklifi',
  kritik_hata: 'Kritik sistem hatası',
  supheli_giris: 'Şüpheli giriş denemesi',
  kesinti: 'Sunucu / servis kesintisi',
  api_sorunu: 'API bağlantı sorunu',
  odeme_hatasi: 'Ödeme hatası',
  olagan_disi: 'Olağan dışı kullanıcı hareketi',
};

export function defaultConfig(now = new Date().toISOString()): AppConfig {
  return {
    version: 1,
    maintenance: { on: false, message: 'Planlı bakım çalışması yapılıyor. Kısa süre içinde normale döneceğiz.' },
    flags: Object.fromEntries(FLAGS.map((f) => [f.key, true])),
    minAppVersion: '0.5.0',
    alertPrefs: Object.fromEntries(Object.keys(ALERT_LABEL).map((k) => [k, true])) as Record<AlertKind, boolean>,
    updatedAt: now,
    updatedBy: 'sistem',
  };
}

/** Eksik alanları varsayılanla tamamlar (yeni bayrak eklendiğinde eski kayıtlar bozulmaz). */
export function normalizeConfig(c: AppConfig | null | undefined): AppConfig {
  const d = defaultConfig();
  if (!c) return d;
  return { ...d, ...c, maintenance: { ...d.maintenance, ...c.maintenance }, flags: { ...d.flags, ...c.flags }, alertPrefs: { ...d.alertPrefs, ...c.alertPrefs } };
}

export const VERSION_RE = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;
export function compareVersions(a: string, b: string) {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/** İki yapılandırma arasındaki insan tarafından okunabilir farklar. */
export function diffConfig(a: AppConfig, b: AppConfig): string[] {
  const out: string[] = [];
  if (a.maintenance.on !== b.maintenance.on) out.push(`Bakım modu: ${a.maintenance.on ? 'açık' : 'kapalı'} → ${b.maintenance.on ? 'açık' : 'kapalı'}`);
  if (a.maintenance.message !== b.maintenance.message) out.push('Bakım mesajı değişti');
  if (a.minAppVersion !== b.minAppVersion) out.push(`Minimum uygulama sürümü: ${a.minAppVersion} → ${b.minAppVersion}`);
  for (const f of FLAGS) if ((a.flags[f.key] ?? true) !== (b.flags[f.key] ?? true)) out.push(`${f.label}: ${a.flags[f.key] ? 'açık' : 'kapalı'} → ${b.flags[f.key] ? 'açık' : 'kapalı'}`);
  for (const k of Object.keys(ALERT_LABEL) as AlertKind[]) if (a.alertPrefs[k] !== b.alertPrefs[k]) out.push(`Uyarı “${ALERT_LABEL[k]}”: ${b.alertPrefs[k] ? 'açıldı' : 'kapatıldı'}`);
  return out;
}

/** Uygulamaya ve herkese açık uca gönderilen bölüm — iç bilgi (uyarı tercihleri, kim değiştirdi) içermez. */
export const publicConfig = (c: AppConfig) => ({ maintenance: c.maintenance, flags: c.flags, minAppVersion: c.minAppVersion, version: c.version });
