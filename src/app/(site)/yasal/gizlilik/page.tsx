import type { Metadata } from 'next';
import { LegalPage } from '../legal-page';
import { ControllerBlock } from '../controller';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Gizlilik Politikası' };
export default function Page() {
  return (
    <LegalPage title="Gizlilik Politikası" updated="12 Aralık 2026">
      <p>NAR-J EV360-AI (“NAR-J”), platformu kullanırken paylaştığınız bilgileri korumayı taahhüt eder. Bu politika, web sitesi ve NARJ Android/iOS uygulaması (<code>com.narj.ev360ai</code>) için hangi verileri neden topladığımızı açıklar.</p>
      <ControllerBlock />
      <h2>Topladığımız veriler</h2>
      <ul>
        <li>Hesap verileri: ad, e-posta, hesap türü, isteğe bağlı şirket adı.</li>
        <li>Araç verileri: kullanıcı tarafından girilen batarya kapasitesi, tüketim, şarj gücü ve isteğe bağlı plaka.</li>
        <li>Kullanım verileri: kaydettiğiniz rotalar ve demo rezervasyonlar.</li>
        <li>İletişim verileri: erken erişim formunda paylaştığınız bilgiler.</li>
        <li>Destek ve kurucuya ulaş mesajları: seçtiğiniz konu, başlık, mesaj metni ve (giriş yapmadıysanız) yanıt için ad/e-posta.</li>
        <li>Güvenlik kayıtları: giriş denemeleri ve oturum bilgisi (tarayıcı/uygulama ailesi ve IP adresinin geri döndürülemez takma adı — IP adresinin kendisi saklanmaz), 90 gün.</li>
        <li>Anonim kullanım sayaçları: sayfa/uç nokta istek sayıları ve süreleri gibi kimliksiz günlük toplamlar; mobil uygulamada ekran ve arama sayaçları yalnızca izin verirseniz. 90 gün.</li>
      </ul>
      <h2>Toplamadığımız veriler</h2>
      <ul>
        <li>Kart numarası, CVC veya son kullanma tarihi saklanmaz; demo ödeme formu yalnızca doğrulama yapar.</li>
        <li>Konum geçmişi tutulmaz. Hesaplamalar çoğunlukla tarayıcınızda yapılır.</li>
        <li>Üçüncü taraf reklam veya izleme çerezi kullanılmaz.</li>
      </ul>
      <h2>Mobil uygulama</h2>
      <ul>
        <li>Uygulama konum, kamera, mikrofon, rehber, SMS, arama kaydı, galeri veya dosya izni istemez; yalnızca internet ve ağ durumu erişimi kullanır.</li>
        <li>Oturum belirteci ve uygulama tercihleri yalnızca cihazınızın şifreli deposunda (Android Keystore / iOS Keychain) tutulur; parolanız cihazda saklanmaz.</li>
        <li>Şarj Defterim kayıtları yalnızca cihazınızda tutulur ve sunucuya gönderilmez.</li>
        <li>Harita altlığı uygulamanın içine gömülüdür; harita için üçüncü taraf karo sunucusuna istek yapılmaz. Şarj noktası verisi NARJ sunucusu üzerinden açık kaynaklardan (EPDK, Open Charge Map, OpenStreetMap) alınır; cihaz konumunuz gönderilmez.</li>
        <li>Uygulama açılışında güncelleme kontrolü için platform ve uygulama sürümü bilgisi gönderilir; kişisel veri içermez.</li>
        <li>Anonim kullanım istatistiği varsayılan olarak kapalıdır; yalnızca Keşfet sekmesinden açarsanız ekran ve arama sayaçları hesap veya cihaz kimliği olmadan gönderilir.</li>
        <li>Reklam, reklam kimliği veya üçüncü taraf izleme aracı kullanılmaz.</li>
      </ul>
      <h2>Paylaşım ve yurt dışı aktarım</h2>
      <p>Kişisel veriler satılmaz ve reklam amacıyla paylaşılmaz. Veriler yalnızca hizmetin çalışması için kullanılan altyapı sağlayıcılarında (barındırma: Render, veri deposu: Upstash; sunucular Frankfurt, Almanya) işlenir. Bu nedenle verileriniz yurt dışındaki sunucularda saklanır; aktarım KVKK m.9 kapsamında yapılır.</p>
      <h2>Saklama süreleri</h2>
      <p>Hesap verileri hesabınız açık olduğu sürece; erken erişim talepleri en fazla 24 ay; güvenlik kayıtları ve anonim sayaçlar 90 gün; destek mesajları hesabınız silinene veya silme talebinize kadar saklanır.</p>
      <h2>Çerezler</h2>
      <p>Yalnızca oturumunuzu sürdürmek için zorunlu, HttpOnly ve SameSite korumalı bir oturum çerezi kullanılır.</p>
      <h2>Güvenlik</h2>
      <p>Parolalar scrypt ile tek yönlü özetlenir, oturum belirteçleri sunucuda özet olarak tutulur, tüm trafik üretimde HTTPS ile şifrelenir.</p>
      <h2>Ticari ileti</h2>
      <p>Kampanya ve tanıtım duyuruları yalnızca açık izin verdiyseniz (Panel → Profil veya uygulamada Mesajlarım) gönderilir; izni istediğiniz zaman geri alabilirsiniz. Bakım ve güvenlik bildirimleri bu izinden bağımsızdır.</p>
      <h2>Haklarınız ve iletişim</h2>
      <p>KVKK m.11 kapsamındaki haklarınız (bilgi talep etme, düzeltme, silme, itiraz) için yukarıdaki iletişim adresine veya iletişim sayfasındaki “Kurucuya mesaj” formuna başvurabilirsiniz; başvurular en geç 30 gün içinde yanıtlanır.</p>
      <h2>Hesap ve veri silme</h2>
      <p>Hesabınızı ve kişisel verilerinizi istediğiniz an uygulamada <strong>Hesabım → Hesabımı sil</strong> ya da web panelinden silebilirsiniz. Giriş yapamıyorsanız <a className="text-neon underline" href="/hesap-silme">hesap silme sayfasındaki</a> adımları izleyin. Hesabınızı silerseniz araçlarınız, rotalarınız ve destek mesajlarınız da silinir; rezervasyon kayıtları anonimleştirilir.</p>
      <h2>Çocuklar</h2>
      <p>Hizmet 18 yaş altındaki kişilere yönelik değildir ve bilerek çocuklardan veri toplanmaz.</p>
      <h2>Değişiklikler</h2>
      <p>Bu politika değiştiğinde güncel sürüm bu sayfada yayımlanır ve “Son güncelleme” tarihi değiştirilir.</p>
    </LegalPage>
  );
}
