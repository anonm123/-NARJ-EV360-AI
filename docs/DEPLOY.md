# Yayına alma (telefondan yapılabilir)

İki seçenek var. **Türkiye'de bazı internet sağlayıcıları `*.vercel.app` adreslerine erişimi kesebiliyor** (tarayıcıda `ERR_CONNECTION_RESET`; site VPN ile açılıyor). Bu yüzden herkese açık bir demo için önce **Render** önerilir. Vercel'de kalmak isterseniz kendi alan adınızı bağlayın (bkz. en alttaki bölüm).

## A. Render (ücretsiz, önerilen)
Gerekenler: GitHub hesabı. Ücretsiz planda kredi kartı istenmez.

1. Telefonun tarayıcısında şu bağlantıyı açın: **https://render.com/deploy?repo=https://github.com/anonm123/-NARJ-EV360-AI**
2. **GitHub** ile giriş yapın / kaydolun, Render'a depoya erişim izni verin.
3. Açılan ekranda depodaki `render.yaml` dosyası okunur: servis adı `narj-ev360-ai`, ücretsiz plan, Frankfurt bölgesi, gerekli ortam değişkenleri hazırdır. Hiçbir şeyi değiştirmeden **Deploy Blueprint** / **Apply** düğmesine basın.
4. İlk derleme 5–10 dakika sürer. Bitince adres `https://narj-ev360-ai.onrender.com` gibi olur (ad doluysa sonuna ek gelir; adresi servis sayfasının üstünde görürsünüz).

Ücretsiz planın özellikleri:
- 15 dakika kimse girmezse servis uyur; ilk açılış yaklaşık 1 dakika sürer ("SERVICE WAKING UP" ekranı).
  Bunu önlemek için `.github/workflows/keepalive.yml` 10 dakikada bir `/api/health` adresine istek atar (ücretsiz).
  GitHub zamanlanmış işleri bazen gecikebildiği için nadiren yine uyuyabilir; kesin çözüm Render'ın ücretli Starter planıdır.
  Durdurmak için: GitHub → Actions → "Siteyi uyanık tut" → ⋯ → Disable workflow.
- Kayıtlar ve rezervasyonlar sunucu yeniden başlayınca silinir. Kalıcı olması için bu belgedeki Upstash Redis adımını Render'da da kullanabilirsiniz: Upstash'te ücretsiz bir veritabanı açın, `KV_REST_API_URL` ve `KV_REST_API_TOKEN` değerlerini Render → **Environment** bölümüne ekleyin.
- `main` dalına her birleştirmede otomatik yeniden yayınlanır.

### Gerçek istasyon verisi kaynakları
Harita ve rota planlayıcı istasyonları üç kaynaktan canlı alır ve birleştirir:

| Kaynak | Anahtar | Durum |
|---|---|---|
| **EPDK Şarj İstasyonları web servisi** (resmî) | Gerekmez | Varsayılan açık. Tüm liste saatte en fazla 1 kez alınır, 6 saat bellekte tutulur. |
| **OpenStreetMap / Overpass** | Gerekmez | Varsayılan açık. Bölgesel sorgu, 6 saat önbellek. |
| **Open Charge Map** | Ücretsiz anahtar gerekir | Anahtar yoksa devre dışı. Anahtarsız istekler HTTP 403 alır (23.11.2026'da doğrulandı). |

#### Open Charge Map anahtarı (isteğe bağlı)
1. openchargemap.org'a giriş yapın.
2. Sağ üstteki profil menüsünden **My Profile → My Apps → Register an application** yolunu izleyip anahtarı kopyalayın.
3. Yeni arayüzde bu menü görünmüyorsa iki yol var: OCM'nin topluluk forumunda (community.openchargemap.org) "API key" başlıklı duyurulara bakın, ya da OCM'ye iletişim sayfasından yazın. Anahtar gelene kadar site EPDK ve OSM ile çalışmaya devam eder.
4. Anahtarı Render → servis → **Environment** → `OPENCHARGEMAP_API_KEY` olarak ekleyin. Bu ekran telefondan da açılır. Anahtarı asla GitHub'a, sohbete veya koda yazmayın.

#### İsteğe bağlı ortam değişkenleri
| Değişken | Varsayılan | Not |
|---|---|---|
| `NARJ_DISABLE_EPDK` | — | `1` yapılırsa EPDK kaynağı kapanır (ör. EPDK'dan ticari kullanım teyidi alınmadıysa). |
| `EPDK_SARJ_URL` | `https://apigateway.epdk.gov.tr/sarjIstasyonlari` | EPDK uç noktası değişirse. |
| `OSRM_URL` | `https://router.project-osrm.org` | OSRM'nin **demo** sunucusu, üretim trafiği için değildir. Yoğun veya ticari kullanımda kendi OSRM sunucunuzu yazın. |
| `OVERPASS_URL` | `https://overpass-api.de/api/interpreter` | Virgülle ayrılmış birden fazla izinli Overpass sunucusu yazılabilir; sırayla denenir. |
| `NARJ_DISABLE_OSM` | — | `1` yapılırsa OSM sorgusu kapanır. |

#### Canlı veri denetimi (telefondan çalıştırılabilir)
GitHub uygulaması veya tarayıcı → depo → **Actions** → **Canlı veri denetimi** → **Run workflow**.

İş, uygulamayı derleyip gerçek EPDK, Overpass ve OSRM (anahtar sırrı varsa OCM) kaynaklarıyla Konya, İstanbul ve Ankara için sınar. Sonuç tablosu çalışmanın **Summary** sayfasında görünür. Haftada bir de kendiliğinden çalışır.

OCM'yi de denetlemek için: Settings → Secrets and variables → Actions → `OPENCHARGEMAP_API_KEY`.

Kaynakların lisansları ve kullanım koşulları sitede **/veri-kaynaklari** sayfasındadır.

### Gizlilik politikası (Google Play)
Herkese açık, üyelik gerektirmeyen adresler: **https://narj-ev360-ai.onrender.com/privacy** (Türkçe) ve **/privacy/en** (İngilizce). Play Console → *App content → Privacy policy* alanına `/privacy` adresini girin; hesap silme bağlantısı için `/hesap-silme`.

Veri sorumlusu bilgileri koda yazılmaz; Render → Environment'tan okunur (değiştirince servis yeniden başlar):
| Değişken | Örnek | Not |
|---|---|---|
| `NARJ_CONTROLLER_NAME` | Ad Soyad veya şirket unvanı | Boşsa "Barış İlbaşımız (NARJ kurucusu)" gösterilir |
| `NARJ_CONTACT_EMAIL` | iletisim@alanadiniz.com | Google Play için önerilir; boşsa yalnızca iletişim formu gösterilir |
| `NARJ_CONTROLLER_ADDRESS` | Tebligat adresi | İsteğe bağlı |

Metin `src/lib/legal/privacy.ts` dosyasındadır; kodun veri işleme davranışı değişirse metni ve tarihini güncelleyin.

### Yönetim paneli (site sahibi)
Kayıt olan kullanıcıları görmek ve yönetmek için **/panel/yonetim** kullanılır: genel bakış, kullanıcı arama/filtre, rol değiştirme, askıya alma, oturum kapatma, kalıcı silme (KVKK), erken erişim talepleri, CSV dışa aktarma ve yönetici işlem kaydı.

Üretimde hazır bir yönetici hesabı yoktur (demo yönetici güvenlik nedeniyle kapalıdır). Kendinizi yönetici yapmak için, telefondan:
1. Render → `narj-ev360-ai` → **Environment** → **Add Environment Variable**: `NARJ_ADMIN_SETUP_CODE` = en az 16 karakterlik, tahmin edilemez bir kod (ör. parola yöneticisinin ürettiği rastgele metin) → **Save Changes**.
2. Servis yeniden başlayınca sitede kendi e-postanızla **kayıt olun** (veya giriş yapın).
3. **https://narj-ev360-ai.onrender.com/panel/yonetici-kurulum** adresini açıp kodu girin → hesabınız yönetici olur, menüde **Yönetim** görünür.
4. Yönetim paneli açılmadan önce **iki adımlı doğrulama** kurulur (zorunlu): telefona Google Authenticator / Microsoft Authenticator kurun, sayfadaki "Doğrulayıcı uygulamada aç" düğmesine dokunun ve gösterilen kodu girin. Telefonu kaybederseniz Render → Environment'a `NARJ_MFA_RESET_EMAIL` = e-postanız ekleyin, bir kez giriş yapıp yeniden kurun, sonra değişkeni silin.
5. Başka yöneticileri panelden rol değiştirerek ekleyin. Kurulumdan sonra kodu Render'dan silebilir veya değiştirebilirsiniz.

> **Önemli:** Upstash Redis bağlanmadıysa kayıtlar sunucunun geçici diskindedir; her yeniden yayında **tüm kullanıcılar (sizin yönetici hesabınız dahil) silinir**. Gerçek kullanıcı toplamadan önce aşağıdaki ücretsiz Upstash adımını yapın: upstash.com → ücretsiz Redis veritabanı → REST URL ve Token → Render Environment'a `KV_REST_API_URL` ve `KV_REST_API_TOKEN`.

## B. Vercel

Gerekenler: GitHub hesabı. Vercel'in **Hobby** planı ücretsizdir ve kredi kartı istemez.

### 1. Siteyi yayına al (~5 dakika)
1. Telefonun tarayıcısında **vercel.com/signup** adresini açın → **Continue with GitHub** → GitHub'a giriş yapıp izin verin. Plan sorulursa **Hobby** seçin.
2. **Add New… → Project** (veya **Import Git Repository**) → `anonm123/-NARJ-EV360-AI` deposunun yanında **Import**.
   - Depo listede yoksa **Adjust GitHub App Permissions** ile Vercel'e bu depoya erişim verin.
3. Ayarlar ekranında:
   - **Framework Preset:** Next.js (otomatik seçilir). Build ve Output ayarlarına dokunmayın.
   - **Environment Variables** bölümünü açıp bir satır ekleyin (isteğe bağlı ama önerilir):
     | Key | Value |
     |---|---|
     | `NARJ_SEED_DEMO` | `0` (demo hesaplar kapalı; kurucu paneli yalnızca gerçek kayıtları sayar) |

     Bu, demo **sürücü** ve **filo** hesaplarını açar (parola `NarjDemo!2026`). Yönetici demo hesabı güvenlik nedeniyle yayında açılmaz.
4. **Deploy** düğmesine basın. 1–2 dakika sonra `https://<proje-adı>.vercel.app` adresli siteniz hazır olur.

Bundan sonra `main` dalına birleştirilen her değişiklik otomatik olarak yeniden yayına alınır; PR'lar için ayrı önizleme adresleri oluşur.

### 2. Kayıtların kalıcı olması (isteğe bağlı, ücretsiz)
Varsayılan olarak veriler sunucunun geçici `/tmp` klasöründe tutulur. Site çalışır, ama yeni kayıtlar, rezervasyonlar ve oturumlar sunucu yenilenince silinebilir ve bazen yeniden giriş gerekebilir. Kalıcı yapmak için:

1. Vercel'de projenize girin → **Storage** sekmesi → **Upstash for Redis** (Marketplace) → **Create** → ücretsiz planı seçin → projeye bağlayın.
2. Entegrasyon `KV_REST_API_URL` ve `KV_REST_API_TOKEN` değişkenlerini projeye otomatik ekler. Kod bunları kendiliğinden tanır, ek ayar gerekmez.
3. **Deployments** sekmesinde son yayının **⋯ → Redeploy** seçeneğiyle yeniden yayına alın.

Upstash'in ücretsiz planı bu demo için yeterlidir. Ücretli bir plana geçmeyin; sınır aşılırsa yalnızca yeni yazma istekleri reddedilir.

### 3. Kendi alan adı (Türkiye'den VPN'siz erişim için)
`*.vercel.app` engelini aşmanın kalıcı yolu, projeye kendi alan adınızı bağlamaktır (yıllık ücretli). Vercel → proje → **Settings → Domains → Add** ile alan adını yazın ve gösterilen DNS kayıtlarını alan adı sağlayıcınızda girin.

## Notlar
- Ödeme sayfası **demodur**; gerçek ödeme alınmaz ve kart bilgisi saklanmaz.
- Harita altlığı CARTO'nun ücretsiz karolarını kullanır; ticari kullanımda koşulları gözden geçirin.
- Redis arka ucu demo içindir: tüm veri tek bir anahtarda JSON olarak tutulur. Gerçek kullanıcılı bir yayında PostgreSQL'e geçilmesi önerilir (bkz. `SECURITY.md`).
