# Mobil uygulama güncellemeleri (OTA)

NARJ mobil uygulaması, JavaScript ve görsel değişikliklerini mağaza veya APK olmadan buradan alır
(`GET /api/mobile/updates/manifest`, Expo Updates protokolü v1).

- `<platform>-<runtimeVersion>.json`: yayımlanmış güncellemenin bildirimi ve imzası.
- `public/mobile-updates/assets/`: güncelleme dosyaları (içerik SHA-256 özetiyle adlandırılır).

Bu dosyalar elle düzenlenmez; mobil depodaki `scripts/publish-update.mjs` üretir. Bildirim, yalnızca
yayımlayan kişide bulunan özel anahtarla imzalanır; uygulama gömülü sertifikayla doğrulayamadığı
güncellemeyi reddeder. Özel anahtar bu depoya girmez.
