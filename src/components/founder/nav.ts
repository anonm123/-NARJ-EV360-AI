import type { LucideIcon } from 'lucide-react';
import { Activity, BarChart3, Bell, Bot, Building2, Cog, Crown, Inbox, Megaphone, PlugZap, ShieldCheck, Users, Wallet } from 'lucide-react';

export interface FccItem { href: string; label: string; icon: LucideIcon; keys: string; badge?: 'tickets' | 'alerts' }
export const FCC_NAV: { group: string; items: FccItem[] }[] = [
  { group: 'Yönetim', items: [
    { href: '/kurucu', label: 'Genel bakış', icon: Crown, keys: 'dashboard özet ana sayfa kpi' },
    { href: '/kurucu/gelen-kutusu', label: 'Gelen kutusu', icon: Inbox, keys: 'mesaj destek talep şikayet hata öneri', badge: 'tickets' },
    { href: '/kurucu/kullanicilar', label: 'Kullanıcılar', icon: Users, keys: 'kullanıcı hesap askıya al oturum' },
    { href: '/kurucu/crm', label: 'CRM · Ortaklar', icon: Building2, keys: 'operatör yatırımcı iş ortağı başvuru görüşme' },
    { href: '/kurucu/duyurular', label: 'Duyurular', icon: Megaphone, keys: 'bildirim duyuru kampanya bakım' },
  ] },
  { group: 'Analiz', items: [
    { href: '/kurucu/analitik', label: 'Kullanım analitiği', icon: BarChart3, keys: 'arama şehir özellik saat analiz' },
    { href: '/kurucu/ai', label: 'Founder AI', icon: Bot, keys: 'yapay zeka öneri rapor analiz içgörü' },
    { href: '/kurucu/finans', label: 'Finans', icon: Wallet, keys: 'gelir gider kâr ödeme' },
    { href: '/kurucu/istasyonlar', label: 'İstasyon & operatör', icon: PlugZap, keys: 'istasyon operatör veri kaynağı epdk ocm osm entegrasyon' },
  ] },
  { group: 'Sistem', items: [
    { href: '/kurucu/uyarilar', label: 'Uyarılar', icon: Bell, keys: 'bildirim uyarı alarm', badge: 'alerts' },
    { href: '/kurucu/sistem', label: 'Sistem kontrolü', icon: Cog, keys: 'bakım modu özellik bayrak sürüm yedek hata sunucu' },
    { href: '/kurucu/guvenlik', label: 'Güvenlik', icon: ShieldCheck, keys: 'oturum giriş güvenlik denetim kaydı' },
    { href: '/kurucu/rapor', label: 'Kurucu raporu', icon: Activity, keys: 'rapor pdf günlük haftalık aylık' },
  ] },
];
