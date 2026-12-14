/**
 * NARJ Gizlilik Politikası — tek kaynak (Türkçe + İngilizce).
 *
 * Bu metin kaynak koddaki GERÇEK veri işleme davranışından çıkarılmıştır (Aralık 2026):
 *  - Web: src/lib/server/db.ts (kayıt türleri), auth.ts (7 günlük çerez oturumu), mobile-auth.ts (30 günlük
 *    Bearer belirteci), account.ts (hesap silme), actions/panel.ts (demo rezervasyon: kart saklanmaz),
 *    components/map (tarayıcı konumu yalnızca haritayı ortalar; CARTO harita karoları).
 *  - Mobil (BarisAI-Android/mobile, paket narj.ev360): app.json (konum/kamera/mikrofon/depolama izinleri
 *    engelli, allowBackup=false), lib/auth.ts + prefs.ts + charge-log.ts + my-vehicles.ts (cihazda şifreli
 *    depo), lib/support.ts (destek mesajları, varsayılan KAPALI anonim istatistik), gömülü harita (dış karo yok),
 *    expo-updates (imzalı OTA, yalnızca platform/sürüm bilgisi).
 * Kod davranışı değişirse bu metin de güncellenmelidir (tarih + sürüm).
 *
 * Kişisel bilgiler (veri sorumlusu adı/adresi/e-postası) depoya yazılmaz; ortam değişkenlerinden okunur
 * (bkz. controllerInfo).
 */

export type Lang = 'tr' | 'en';
export type Block = { p: string } | { ul: string[] } | { table: { head: string[]; rows: string[][] } } | { note: string };
export interface Section {
  id: string;
  title: string;
  blocks: Block[];
}
export interface ControllerInfo {
  name: string;
  address: string | null;
  email: string | null;
}

export const PRIVACY_VERSION = '2.0';
export const PRIVACY_UPDATED = { tr: '14 Aralık 2026', en: '14 December 2026' } as const;
export const SITE_HOST = 'narj-ev360-ai.onrender.com';
export const ANDROID_PACKAGE = 'narj.ev360';

const clean = (v?: string) => (v ?? '').trim().slice(0, 300) || null;

/** Veri sorumlusu bilgileri Render ortam değişkenlerinden okunur (KVKK m.10; Google Play iletişim şartı). */
export function controllerInfo(env: Record<string, string | undefined> = process.env): ControllerInfo {
  return {
    name: clean(env.NARJ_CONTROLLER_NAME) ?? 'Barış İlbaşımız (NARJ kurucusu)',
    address: clean(env.NARJ_CONTROLLER_ADDRESS),
    email: clean(env.NARJ_CONTACT_EMAIL),
  };
}

export const UI = {
  tr: {
    eyebrow: 'Yasal · Gizlilik',
    title: 'Gizlilik Politikası',
    updated: 'Son güncelleme',
    version: 'Sürüm',
    toc: 'İçindekiler',
    switchLabel: 'English',
    switchHref: '/privacy/en',
    contactForm: 'iletişim formu',
    draft: 'Bu metin, NARJ kaynak kodundaki gerçek veri işleme davranışına göre hazırlanmıştır. Türkçe ve İngilizce sürümler arasında farklılık olursa Türkçe metin esas alınır.',
    controllerLabels: { name: 'Veri sorumlusu', address: 'Adres', contact: 'Başvuru ve iletişim', deletion: 'Hesap silme sayfası' },
  },
  en: {
    eyebrow: 'Legal · Privacy',
    title: 'Privacy Policy',
    updated: 'Last updated',
    version: 'Version',
    toc: 'Contents',
    switchLabel: 'Türkçe',
    switchHref: '/privacy',
    contactForm: 'contact form',
    draft: 'This policy is based on how the NARJ source code actually processes data. If the Turkish and English versions differ, the Turkish version prevails.',
    controllerLabels: { name: 'Data controller', address: 'Address', contact: 'Requests and contact', deletion: 'Account deletion page' },
  },
} as const;

const TR: Section[] = [
  {
    id: 'kapsam',
    title: '1. Kapsam',
    blocks: [
      { p: `Bu politika; NARJ EV360-AI web sitesi (https://${SITE_HOST}) ve Google Play'de yayımlanan NARJ Android uygulaması (paket adı: ${ANDROID_PACKAGE}) için geçerlidir. Bu ikisi birlikte “Hizmet” olarak anılır. Hizmet; elektrikli araç şarj istasyonu haritası, rota ve şarj planlama, şarj maliyeti hesaplama ve hesap/araç yönetimi sunar.` },
      { p: 'Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) m.10 kapsamındaki aydınlatma yükümlülüğünü ve Google Play Kullanıcı Verileri politikasını karşılamak için hazırlanmıştır.' },
    ],
  },
  {
    id: 'veri-sorumlusu',
    title: '2. Veri sorumlusu ve iletişim',
    blocks: [{ p: '__CONTROLLER__' }],
  },
  {
    id: 'ozet',
    title: '3. Kısaca',
    blocks: [
      {
        ul: [
          'Kişisel verilerinizi satmayız, reklam için paylaşmayız; reklam, reklam kimliği veya üçüncü taraf izleme aracı kullanmayız.',
          'Android uygulaması konum, kamera, mikrofon, rehber, SMS, arama kaydı, fotoğraf ve dosya izni İSTEMEZ.',
          'Hesap açmadan haritayı, rota planlayıcıyı ve hesaplayıcıları kullanabilirsiniz.',
          'Gerçek ödeme alınmaz; kart bilgisi saklanmaz.',
          'Hesabınızı ve verilerinizi uygulamadan veya web panelinden istediğiniz an kendiniz silebilirsiniz.',
        ],
      },
    ],
  },
  {
    id: 'toplanan',
    title: '4. Hangi verileri işliyoruz?',
    blocks: [
      {
        table: {
          head: ['Veri', 'Ne zaman / nereden', 'Amaç'],
          rows: [
            ['Hesap: ad, e-posta, hesap türü (sürücü/filo/operatör), isteğe bağlı şirket adı', 'Kayıt olduğunuzda (web veya uygulama)', 'Hesap oluşturma, giriş, hizmetin sunulması'],
            ['Parola', 'Kayıt / parola değişikliği', 'Kimlik doğrulama. Parolanın kendisi saklanmaz; yalnızca scrypt ile tek yönlü özeti tutulur.'],
            ['Oturum: kayıt ve son giriş tarihi, oturum belirtecinin özeti', 'Her girişte', 'Oturumu sürdürme ve hesap güvenliği'],
            ['İki adımlı doğrulama anahtarı', 'Yalnızca yönetici hesaplarında, siz etkinleştirirseniz', 'Yönetici hesaplarının korunması'],
            ['Araç bilgileri: takma ad, araç profili, batarya kapasitesi, tüketim, DC şarj gücü, isteğe bağlı plaka', '“Garajım”a araç eklediğinizde', 'Şarj ve rota hesaplarını aracınıza göre yapmak'],
            ['Kayıtlı rotalar: başlangıç/varış şehri, mesafe, süre, tahmini maliyet, durak sayısı', 'Bir rotayı kaydettiğinizde', 'Rotalarınıza daha sonra erişmeniz'],
            ['Demo rezervasyon: istasyon, tarih, saat, süre, tahmini tutar', 'Demo rezervasyon yaptığınızda', 'Rezervasyon akışının gösterimi (gerçek rezervasyon/ödeme yoktur)'],
            ['Filo kayıtları: araç plakası, sürücü adı, şarj durumu', 'Filo yöneticisi hesabı bunları girdiğinde', 'Filo panelinin çalışması'],
            ['Erken erişim / iletişim formu: ad, e-posta, şirket, ilgi alanı, mesaj, KVKK onayı', 'Formu gönderdiğinizde', 'Talebinize dönüş ve erken erişim bilgilendirmesi'],
            ['Destek ve “Kurucuya ulaş” mesajları: konu, başlık, mesaj; giriş yapmadıysanız yanıt için ad ve e-posta', 'Uygulamadan mesaj gönderdiğinizde', 'Talebinizi yanıtlamak'],
            ['Ticari ileti tercihi (açık/kapalı)', 'Siz ayarladığınızda', 'Yalnızca izin verdiyseniz duyuru göndermek'],
            ['Teknik veriler: IP adresi, tarayıcı/uygulama bilgisi, istek zamanı', 'Her bağlantıda, otomatik', 'Hizmeti HTTPS ile ulaştırma, kötüye kullanımı (ör. aşırı istek) önleme'],
          ],
        },
      },
      { note: 'Filo yöneticileri, panele girdikleri sürücülerin kişisel verilerini (ör. ad) kendi sorumluluklarında girer ve bu kişileri bilgilendirmekle yükümlüdür.' },
    ],
  },
  {
    id: 'konum',
    title: '5. Konum verisi',
    blocks: [
      {
        ul: [
          'Android uygulaması: konum izni istemez; ACCESS_FINE_LOCATION ve ACCESS_COARSE_LOCATION izinleri uygulamada bilinçli olarak engellenmiştir. Cihaz konumunuz uygulama tarafından okunmaz ve gönderilmez.',
          'Web sitesi: Haritada “Konumumu kullan” düğmesine basarsanız tarayıcınız sizden izin ister. İzin verirseniz koordinatlar yalnızca tarayıcınızda, haritayı bulunduğunuz yere ortalamak için kullanılır. Koordinatlar sunucuya gönderilmez ve saklanmaz.',
          'Şarj istasyonlarını listelemek için sunucuya yalnızca haritada görüntülediğiniz bölgenin sınırları gönderilir. Rota planlamada seçtiğiniz şehirlerin koordinatları gönderilir. Bu bilgiler hesabınızla ilişkilendirilmez ve konum geçmişi tutulmaz.',
        ],
      },
    ],
  },
  {
    id: 'cihaz',
    title: '6. Cihaz verileri ve mobil uygulama',
    blocks: [
      {
        ul: [
          'Uygulama yalnızca internet ve ağ durumu erişimi kullanır. Cihaz kimliği, reklam kimliği, IMEI, telefon numarası, rehber veya yüklü uygulama listesi toplanmaz.',
          'Cihazınızda, Android Keystore ile şifrelenen depoda yalnızca şunlar tutulur: oturum belirteci (giriş yaptıysanız), varsayılan araç ve tanıtım tercihi, “Araçlarım” listesi (en fazla 5 araç) ve “Şarj Defterim” kayıtları (en fazla 120 şarj). Araçlarım ve Şarj Defterim sunucuya gönderilmez. Parolanız cihazda saklanmaz.',
          'Android yedekleme kapalıdır (allowBackup=false); bu veriler Google hesabınızdaki yedeğe kopyalanmaz.',
          'Harita altlığı uygulamanın içine gömülüdür; harita için üçüncü taraf karo sunucusuna istek yapılmaz.',
          'Güncelleme denetimi: Uygulama açılırken NARJ sunucusundan imzalı güncelleme olup olmadığını sorar. Bu istekte yalnızca platform (Android) ve uygulama sürümü bilgisi gönderilir. Güncellemeler dijital olarak imzalanır; imzası doğrulanamayan güncelleme uygulanmaz.',
          'Anonim kullanım istatistiği VARSAYILAN OLARAK KAPALIDIR. Menü → Gizlilik tercihleri bölümünden açarsanız yalnızca hangi ekranların ve arama ifadelerinin kullanıldığı sayaç olarak gönderilir. Hesap, cihaz kimliği veya konum gönderilmez; e-posta ya da uzun sayı içeren ifadeler gönderilmez. İzni istediğiniz an kapatabilirsiniz.',
          'Bağlantılar (ör. web paneli) sistemin uygulama içi tarayıcısında (Chrome Custom Tabs) açılır. Uygulama, bu sayfalardaki çerez ve parolalara erişemez.',
        ],
      },
    ],
  },
  {
    id: 'odeme',
    title: '7. Ödeme bilgileri',
    blocks: [
      { p: 'NARJ şu an gerçek ödeme almaz; uygulama içi satın alma veya abonelik tahsilatı yoktur. Rezervasyon sayfasındaki ödeme adımı bir demodur. Bu adımda girilen kart numarası, son kullanma tarihi ve CVC yalnızca biçim kontrolü için HTTPS üzerinden sunucuya iletilir; hiçbir yerde saklanmaz veya kayda geçirilmez. Ödeme hizmet sağlayıcısına da aktarılmaz.' },
      { p: 'Gerçek ödeme ileride eklenirse bu işlem lisanslı bir ödeme kuruluşu veya Google Play Faturalandırma üzerinden yapılacaktır. Kart bilgileri NARJ tarafından saklanmayacak ve bu politika önceden güncellenecektir.' },
    ],
  },
  {
    id: 'cerez',
    title: '8. Çerezler',
    blocks: [
      { p: 'Web sitesi yalnızca oturumu sürdürmek için zorunlu tek bir çerez kullanır (narj_session). Bu çerez HttpOnly, Secure ve SameSite=Lax korumalıdır ve 7 gün geçerlidir. Analitik, reklam veya üçüncü taraf izleme çerezi kullanılmaz; bu nedenle çerez onay penceresi gösterilmez. Mobil uygulama çerez kullanmaz.' },
    ],
  },
  {
    id: 'ucuncu-taraf',
    title: '9. Üçüncü taraf hizmetler ve aktarım',
    blocks: [
      { p: 'Kişisel verileriniz satılmaz. Yalnızca hizmetin çalışması için gereken altyapı sağlayıcıları veri işler:' },
      {
        table: {
          head: ['Hizmet', 'Kullanım', 'Paylaşılan veri'],
          rows: [
            ['Render (barındırma, Frankfurt / Almanya)', 'Web sitesi ve API sunucusu', 'Hizmete gönderdiğiniz tüm veriler ve teknik bağlantı bilgileri'],
            ['Upstash (veri deposu, Frankfurt / Almanya)', 'Hesap ve kayıtların kalıcı saklanması', 'Bölüm 4’teki hesap verileri'],
            ['CARTO (harita karoları), yalnızca web sitesi', 'Web haritasının altlığı', 'Tarayıcınızın IP adresi ve görüntülenen harita kareleri (CARTO’nun kendi gizlilik politikasına tabidir)'],
            ['EPDK, Open Charge Map, OpenStreetMap (Overpass), OSRM', 'Şarj istasyonu ve karayolu rota verisi', 'Bu kaynaklara NARJ sunucusu bağlanır. Yalnızca harita bölgesi veya rota koordinatları gönderilir; kimliğiniz, IP adresiniz veya hesap bilginiz gönderilmez.'],
            ['Google Play', 'Uygulamanın dağıtımı', 'Google’ın kendi koşullarına tabi indirme ve mağaza verileri. NARJ bu verilere erişmez.'],
          ],
        },
      },
      { p: 'Sunucular Almanya’da (AB) bulunduğundan verileriniz yurt dışına aktarılır. Bu aktarım hizmetin sunulması için zorunludur ve KVKK m.9’da öngörülen güvencelere uygun olarak yapılır. Firebase, Google Analytics, reklam ağları veya çökme raporlama SDK’ları kullanılmaz.' },
      { p: 'Yasal bir zorunluluk olduğunda (ör. yetkili mahkeme veya kamu kurumu talebi) veriler yalnızca istenen ölçüde ilgili makama verilebilir.' },
    ],
  },
  {
    id: 'hukuki-sebep',
    title: '10. İşleme amaçları ve hukuki sebepler (KVKK m.5)',
    blocks: [
      {
        ul: [
          'Sözleşmenin kurulması ve ifası (m.5/2-c): hesap, araç, rota, filo ve rezervasyon işlemleri; destek taleplerinin yanıtlanması.',
          'Meşru menfaat (m.5/2-f): hizmet güvenliği, kötüye kullanımın önlenmesi, hata giderme.',
          'Hukuki yükümlülük (m.5/2-ç): mevzuattan doğan saklama ve bildirim yükümlülükleri.',
          'Açık rıza (m.5/1): ticari ileti (kampanya/duyuru) gönderimi ve mobil uygulamadaki anonim kullanım istatistiği. Her ikisi de varsayılan olarak kapalıdır ve istediğiniz an geri alınabilir.',
        ],
      },
    ],
  },
  {
    id: 'saklama',
    title: '11. Saklama süreleri',
    blocks: [
      {
        table: {
          head: ['Veri', 'Süre'],
          rows: [
            ['Hesap, araç, rota ve filo kayıtları', 'Hesabınız açık olduğu sürece; hesabı sildiğinizde hemen silinir'],
            ['Web oturumu', '7 gün (çıkış yapınca hemen sona erer)'],
            ['Mobil oturum belirteci', '30 gün (çıkış yapınca veya hesabı silince hemen geçersiz olur)'],
            ['Erken erişim / iletişim formu', 'En fazla 24 ay; süre dolunca otomatik silinir'],
            ['Destek mesajları', 'Talep sonuçlanana ve hesabınız silinene kadar'],
            ['Teknik bağlantı bilgisi (IP)', 'Kötüye kullanımı önlemek için yalnızca kısa süre sunucu belleğinde; kalıcı olarak saklanmaz. Güvenlik kayıtlarında IP adresinin kendisi değil, geri döndürülemez bir takma adı en fazla 90 gün tutulur.'],
            ['Anonim kullanım sayaçları', 'En fazla 90 gün'],
            ['Cihazdaki uygulama verileri', 'Siz silene veya uygulamayı kaldırana kadar'],
          ],
        },
      },
    ],
  },
  {
    id: 'guvenlik',
    title: '12. Veri güvenliği',
    blocks: [
      {
        ul: [
          'Tüm trafik HTTPS (TLS) ile şifrelenir; tarayıcılara HSTS ile yalnızca güvenli bağlantı kullanmaları bildirilir.',
          'Parolalar scrypt ile tek yönlü özetlenir. Oturum belirteçleri sunucuda yalnızca SHA-256 özeti olarak saklanır.',
          'Oturum çerezi HttpOnly, Secure ve SameSite korumalıdır. Giriş, kayıt ve formlarda hız sınırlaması uygulanır.',
          'Yönetici paneline erişim yetkiyle sınırlıdır; yönetici hesaplarında iki adımlı doğrulama (TOTP) zorunludur ve yönetici işlemleri kayıt altına alınır.',
          'İçerik Güvenliği Politikası (CSP), çerçeveleme engeli ve benzeri tarayıcı güvenlik başlıkları kullanılır.',
          'Mobil uygulama verileri cihazın şifreli deposunda tutulur; uzaktan güncellemeler dijital imza ile doğrulanır.',
          'Hiçbir sistem tamamen risksiz değildir. Kişisel verilerinizi etkileyen bir ihlal olursa KVKK m.12 uyarınca Kurul’a ve etkilenen kişilere bildirim yapılır.',
        ],
      },
    ],
  },
  {
    id: 'silme',
    title: '13. Hesap ve veri silme',
    blocks: [
      {
        ul: [
          'Uygulamadan: Menü → Hesabım → “Hesabımı sil”. Parolanızı girip onay metnini yazmanız yeterlidir.',
          'Web’den: Panel → Profil & güvenlik → “Hesabı sil”.',
          'Giriş yapamıyorsanız /hesap-silme sayfasındaki adımları izleyin veya kayıtlı e-postanızla başvurun. Kimlik doğrulamasından sonra talebiniz en geç 30 gün içinde sonuçlandırılır.',
          'Silme anında yapılır. Hesap bilgileriniz, tüm oturumlarınız (web ve mobil), araçlarınız, rotalarınız, filo kayıtlarınız, aynı e-postayla verdiğiniz erken erişim talepleri ve destek mesajlarınız silinir. Demo rezervasyonlar sizinle ilişkisi kaldırılarak anonimleştirilir.',
          'Uygulamada hesabı silmek, cihazdaki tercihleri, Araçlarım listesini ve Şarj Defterim kayıtlarını da siler. Hesap açmadan kullandıysanız bu verileri Hesabım → “Uygulama tercihlerini sıfırla” ile ya da uygulamayı kaldırarak silebilirsiniz.',
        ],
      },
    ],
  },
  {
    id: 'haklar',
    title: '14. KVKK kapsamındaki haklarınız (m.11)',
    blocks: [
      {
        ul: [
          'Kişisel verilerinizin işlenip işlenmediğini öğrenme ve işlenmişse bilgi talep etme',
          'İşlenme amacını ve amaca uygun kullanılıp kullanılmadığını öğrenme',
          'Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme',
          'Eksik veya yanlış işlenmişse düzeltilmesini, KVKK m.7 şartlarıyla silinmesini veya yok edilmesini isteme',
          'Bu işlemlerin, verilerin aktarıldığı üçüncü kişilere bildirilmesini isteme',
          'Münhasıran otomatik sistemlerle analiz sonucu aleyhinize bir sonuç çıkmasına itiraz etme',
          'Kanuna aykırı işleme nedeniyle zarara uğramanız hâlinde zararın giderilmesini talep etme',
        ],
      },
      { p: 'Başvurularınızı Bölüm 2’deki iletişim kanalından yapabilirsiniz. Başvurular en geç 30 gün içinde ücretsiz olarak yanıtlanır. Yanıt alamaz veya yanıtı yeterli bulmazsanız Kişisel Verileri Koruma Kurulu’na şikâyette bulunabilirsiniz.' },
    ],
  },
  {
    id: 'cocuklar',
    title: '15. Çocuklar',
    blocks: [{ p: 'Hizmet 18 yaş altındaki kişilere yönelik değildir ve bilerek çocuklardan kişisel veri toplanmaz. Bir çocuğa ait veri toplandığını fark ederseniz bize bildirin; veriler silinir.' }],
  },
  {
    id: 'degisiklik',
    title: '16. Değişiklikler',
    blocks: [{ p: 'Bu politika değiştiğinde güncel sürüm bu adreste yayımlanır; “Son güncelleme” tarihi ve sürüm numarası değişir. Önemli değişiklikler uygulama veya web sitesi üzerinden ayrıca duyurulur.' }],
  },
];

const EN: Section[] = [
  {
    id: 'scope',
    title: '1. Scope',
    blocks: [
      { p: `This policy covers the NARJ EV360-AI website (https://${SITE_HOST}) and the NARJ Android app on Google Play (package name: ${ANDROID_PACKAGE}), together the “Service”. The Service provides an EV charging station map, route and charging planning, charging cost calculators and account/vehicle management.` },
      { p: 'It is our privacy notice under Turkey’s Personal Data Protection Law No. 6698 (KVKK, Article 10) and the policy required by the Google Play User Data policy.' },
    ],
  },
  { id: 'controller', title: '2. Data controller and contact', blocks: [{ p: '__CONTROLLER__' }] },
  {
    id: 'summary',
    title: '3. In short',
    blocks: [
      {
        ul: [
          'We do not sell your personal data or share it for advertising. We use no ads, no advertising ID and no third-party tracking tools.',
          'The Android app does NOT request location, camera, microphone, contacts, SMS, call log, photo or file permissions.',
          'You can use the map, route planner and calculators without an account.',
          'No real payments are taken and no card data is stored.',
          'You can delete your account and data yourself at any time, in the app or on the web.',
        ],
      },
    ],
  },
  {
    id: 'data',
    title: '4. What data we process',
    blocks: [
      {
        table: {
          head: ['Data', 'When / source', 'Purpose'],
          rows: [
            ['Account: name, email, account type (driver/fleet/operator), optional company name', 'When you sign up (web or app)', 'Creating your account, sign-in, providing the Service'],
            ['Password', 'Sign-up / password change', 'Authentication. The password itself is never stored, only a one-way scrypt hash.'],
            ['Session: sign-up and last sign-in time, hash of the session token', 'Each sign-in', 'Keeping you signed in, account security'],
            ['Two-step verification secret', 'Administrator accounts only, if enabled', 'Protecting administrator accounts'],
            ['Vehicle details: nickname, vehicle profile, battery capacity, consumption, DC charging power, optional licence plate', 'When you add a vehicle to “My garage”', 'Tailoring charging and route calculations to your vehicle'],
            ['Saved routes: origin/destination city, distance, duration, estimated cost, number of stops', 'When you save a route', 'Letting you reopen your routes'],
            ['Demo reservation: station, date, time, duration, estimated amount', 'When you make a demo reservation', 'Demonstrating the reservation flow (no real booking or payment)'],
            ['Fleet records: vehicle plate, driver name, state of charge', 'When a fleet manager enters them', 'Operating the fleet dashboard'],
            ['Early-access / contact form: name, email, company, interest, message, consent', 'When you submit the form', 'Answering your request, early-access updates'],
            ['Support and “Contact the founder” messages: topic, subject, message; name and email if you are not signed in', 'When you send a message from the app', 'Answering your request'],
            ['Marketing message preference (on/off)', 'When you set it', 'Sending announcements only if you opted in'],
            ['Technical data: IP address, browser/app information, request time', 'Automatically, on every connection', 'Delivering the Service over HTTPS, preventing abuse (e.g. excessive requests)'],
          ],
        },
      },
      { note: 'Fleet managers enter their drivers’ personal data (e.g. names) under their own responsibility and must inform those drivers.' },
    ],
  },
  {
    id: 'location',
    title: '5. Location data',
    blocks: [
      {
        ul: [
          'Android app: no location permission is requested. ACCESS_FINE_LOCATION and ACCESS_COARSE_LOCATION are explicitly blocked in the app, so your device location is never read or sent by the app.',
          'Website: if you tap “Use my location” on the map, your browser asks for permission. If you allow it, the coordinates are used only inside your browser to centre the map. They are not sent to or stored on our servers.',
          'To list charging stations, only the boundaries of the map area you are viewing are sent to our server. For route planning, the coordinates of the cities you choose are sent. Neither is linked to your account, and no location history is kept.',
        ],
      },
    ],
  },
  {
    id: 'device',
    title: '6. Device data and the mobile app',
    blocks: [
      {
        ul: [
          'The app uses only internet and network-state access. It does not collect device IDs, the advertising ID, IMEI, phone number, contacts or the list of installed apps.',
          'Only the following is stored on your device, in storage encrypted by Android Keystore: your session token (if signed in), default vehicle and onboarding preference, the “My vehicles” list (up to 5 vehicles) and “Charging log” entries (up to 120 sessions). My vehicles and the charging log are never uploaded. Your password is not stored on the device.',
          'Android backup is disabled (allowBackup=false), so this data is not copied to your Google account backup.',
          'The map base layer is bundled inside the app; no third-party map tile server is contacted.',
          'Update check: when it starts, the app asks the NARJ server whether a signed update is available. Only the platform (Android) and app version are sent. Updates are digitally signed, and an update whose signature cannot be verified is rejected.',
          'Anonymous usage statistics are OFF by default. If you turn them on (Menu → Privacy preferences), only counters of which screens and search terms are used are sent. No account, device ID or location is sent, and terms containing an email address or long numbers are dropped. You can turn this off at any time.',
          'Links (e.g. the web dashboard) open in the system in-app browser (Chrome Custom Tabs). The app cannot access cookies or passwords on those pages.',
        ],
      },
    ],
  },
  {
    id: 'payments',
    title: '7. Payment information',
    blocks: [
      { p: 'NARJ does not currently take real payments, and there are no in-app purchases or subscription charges. The payment step on the reservation page is a demo. The card number, expiry date and CVC you enter there are sent to our server over HTTPS for format validation only; they are never stored, logged or passed to any payment provider.' },
      { p: 'If real payments are added in the future, they will be processed by a licensed payment institution or Google Play Billing. NARJ will not store card details, and this policy will be updated beforehand.' },
    ],
  },
  {
    id: 'cookies',
    title: '8. Cookies',
    blocks: [{ p: 'The website uses a single strictly necessary cookie (narj_session) to keep you signed in. It is HttpOnly, Secure and SameSite=Lax, and it is valid for 7 days. No analytics, advertising or third-party tracking cookies are used, so no cookie banner is shown. The mobile app does not use cookies.' }],
  },
  {
    id: 'third-parties',
    title: '9. Third-party services and transfers',
    blocks: [
      { p: 'We do not sell personal data. Only the infrastructure providers needed to run the Service process data:' },
      {
        table: {
          head: ['Service', 'Used for', 'Data shared'],
          rows: [
            ['Render (hosting, Frankfurt, Germany)', 'Website and API server', 'All data you send to the Service, plus technical connection data'],
            ['Upstash (database, Frankfurt, Germany)', 'Persistent storage of accounts and records', 'The account data in section 4'],
            ['CARTO (map tiles), website only', 'Web map base layer', 'Your browser’s IP address and the map tiles viewed (subject to CARTO’s privacy policy)'],
            ['EPDK, Open Charge Map, OpenStreetMap (Overpass), OSRM', 'Charging station and road route data', 'These sources are queried by the NARJ server. Only map areas or route coordinates are sent; never your identity, IP address or account data.'],
            ['Google Play', 'App distribution', 'Download and store data under Google’s own terms. NARJ has no access to it.'],
          ],
        },
      },
      { p: 'Our servers are in Germany (EU), so your data is transferred abroad. This transfer is necessary to provide the Service and is made with the safeguards required by KVKK Article 9. We do not use Firebase, Google Analytics, ad networks or crash-reporting SDKs.' },
      { p: 'Where the law requires it (e.g. a request from a competent court or public authority), data may be disclosed to that authority, only to the extent required.' },
    ],
  },
  {
    id: 'legal-basis',
    title: '10. Purposes and legal bases (KVKK Article 5)',
    blocks: [
      {
        ul: [
          'Performance of a contract (Art. 5/2-c): accounts, vehicles, routes, fleet and reservations; answering support requests.',
          'Legitimate interest (Art. 5/2-f): security of the Service, abuse prevention, troubleshooting.',
          'Legal obligation (Art. 5/2-ç): retention and notification duties under the law.',
          'Explicit consent (Art. 5/1): marketing messages and anonymous usage statistics in the mobile app. Both are off by default and can be withdrawn at any time.',
        ],
      },
    ],
  },
  {
    id: 'retention',
    title: '11. Retention periods',
    blocks: [
      {
        table: {
          head: ['Data', 'Period'],
          rows: [
            ['Account, vehicle, route and fleet records', 'While your account exists; deleted immediately when you delete your account'],
            ['Web session', '7 days (ends immediately when you sign out)'],
            ['Mobile session token', '30 days (invalidated immediately on sign-out or account deletion)'],
            ['Early-access / contact form', 'Up to 24 months, then deleted automatically'],
            ['Support messages', 'Until the request is resolved and your account is deleted'],
            ['Technical connection data (IP)', 'Kept only briefly in server memory to prevent abuse; never stored permanently. Security logs keep an irreversible pseudonym of the IP address, not the address itself, for up to 90 days.'],
            ['Anonymous usage counters', 'Up to 90 days'],
            ['App data on your device', 'Until you delete it or uninstall the app'],
          ],
        },
      },
    ],
  },
  {
    id: 'security',
    title: '12. Data security',
    blocks: [
      {
        ul: [
          'All traffic is encrypted with HTTPS (TLS), and HSTS tells browsers to use secure connections only.',
          'Passwords are hashed one-way with scrypt. Session tokens are stored on the server only as SHA-256 hashes.',
          'The session cookie is HttpOnly, Secure and SameSite-protected. Sign-in, sign-up and forms are rate-limited.',
          'Access to the admin dashboard is restricted. Administrator accounts must use two-step verification (TOTP), and administrator actions are logged.',
          'A Content Security Policy, frame blocking and similar browser security headers are used.',
          'Mobile app data is kept in the device’s encrypted storage, and remote updates are verified by digital signature.',
          'No system is risk-free. If a breach affects your personal data, the Board and affected people will be notified as required by KVKK Article 12.',
        ],
      },
    ],
  },
  {
    id: 'deletion',
    title: '13. Account and data deletion',
    blocks: [
      {
        ul: [
          'In the app: Menu → My account → “Delete my account”. Enter your password and type the confirmation text.',
          'On the web: Dashboard → Profile & security → “Delete account”.',
          'If you cannot sign in, follow the steps on the /hesap-silme page or contact us from your registered email address. After we verify your identity, your request is completed within 30 days.',
          'Deletion is immediate. It removes your account details, all sessions (web and mobile), vehicles, routes, fleet records, early-access requests made with the same email, and your support messages. Demo reservations are anonymised by removing the link to you.',
          'Deleting your account in the app also deletes the preferences, My vehicles list and Charging log stored on the device. If you used the app without an account, you can delete them with My account → “Reset app preferences”, or by uninstalling the app.',
        ],
      },
    ],
  },
  {
    id: 'rights',
    title: '14. Your rights (KVKK Article 11)',
    blocks: [
      {
        ul: [
          'Learn whether your personal data is processed and, if so, request information about it',
          'Learn the purpose of processing and whether data is used accordingly',
          'Know the third parties in Turkey or abroad to whom data is transferred',
          'Ask for incomplete or inaccurate data to be corrected, and for data to be deleted or destroyed under KVKK Article 7',
          'Ask for those actions to be notified to third parties who received the data',
          'Object to a decision against you that results solely from automated processing',
          'Claim compensation for damage caused by unlawful processing',
        ],
      },
      { p: 'Send your request through the contact channel in section 2. Requests are answered free of charge within 30 days. If you get no answer or are not satisfied with it, you may complain to the Turkish Personal Data Protection Board (KVKK).' },
    ],
  },
  {
    id: 'children',
    title: '15. Children',
    blocks: [{ p: 'The Service is not directed at people under 18, and we do not knowingly collect personal data from children. If you believe a child’s data has been collected, tell us and we will delete it.' }],
  },
  {
    id: 'changes',
    title: '16. Changes',
    blocks: [{ p: 'When this policy changes, the current version is published at this address and the “Last updated” date and version number change. Significant changes are also announced in the app or on the website.' }],
  },
];

export const PRIVACY: Record<Lang, Section[]> = { tr: TR, en: EN };
