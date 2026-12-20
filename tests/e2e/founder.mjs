// Founder Control Center uçtan uca + yetki testleri — yalnızca yerel/test sunucusunda, sahte (test) hesaplarla.
// Sunucu NARJ_ADMIN_SETUP_CODE ile ve BOŞ veri klasörüyle başlatılmalı (kurucu henüz atanmamış olmalı).
//   BASE_URL=http://localhost:3000 SETUP_CODE=... [SHOTS=klasör] node tests/e2e/founder.mjs
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE_URL || 'http://localhost:3000';
const SETUP = process.env.SETUP_CODE;
const SHOTS = process.env.SHOTS;
if (!SETUP) throw new Error('SETUP_CODE gerekli');

const results = [];
const check = (name, cond, detail = '') => results.push({ ok: !!cond, name, detail: String(detail) });
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32 = (s) => { let bits = 0, v = 0; const out = []; for (const c of s.replace(/\s/g, '')) { v = (v << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); };
const totp = (secret, step) => { const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(step)); const h = crypto.createHmac('sha1', b32(secret)).update(m).digest(); const o = h[h.length - 1] & 15; return String((((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0'); };
const nowStep = () => Math.floor(Date.now() / 30000);
let used = -1;
const nextCode = async (secret) => { while (nowStep() + 1 <= used) await new Promise((r) => setTimeout(r, 1000)); const s = Math.max(nowStep(), used + 1); used = s; return totp(secret, s); };

const browser = await chromium.launch();
const stamp = Date.now();
async function register(ctx, name, email, pw) {
  const p = await ctx.newPage();
  await p.goto(BASE + '/kayit');
  await p.fill('#rg-name', name); await p.fill('#rg-email', email); await p.fill('#rg-pw', pw); await p.fill('#rg-pw2', pw);
  await p.check('input[name=terms]');
  await p.click('button[type=submit]');
  await p.waitForURL('**/panel**');
  return p;
}
const status = async (ctx, path) => (await ctx.request.get(BASE + path, { maxRedirects: 0 })).status();

/* 1) Normal kullanıcı: kurucu alanının varlığı bile doğrulanmaz */
const userCtx = await browser.newContext();
const userEmail = `kullanici-${stamp}@example.com`;
const up = await register(userCtx, 'Test Kullanıcı', userEmail, 'Kullanici2026x');
for (const p of ['/kurucu', '/kurucu/sistem', '/kurucu/kullanicilar', '/kurucu/gelen-kutusu', '/kurucu/dogrula']) check(`normal kullanıcı ${p} → 404`, (await status(userCtx, p)) === 404, await status(userCtx, p));
check('normal kullanıcı dışa aktarma → 404', (await status(userCtx, '/api/kurucu/export?type=users')) === 404);
check('normal kullanıcı eski yönetim paneli → 404', (await status(userCtx, '/panel/yonetim')) === 404, await status(userCtx, '/panel/yonetim'));
const anonCtx = await browser.newContext();
const anonK = await status(anonCtx, '/kurucu');
check('giriş yapmamış ziyaretçi /kurucu → 404', anonK === 404, anonK);
await up.goto(BASE + '/panel');
check('normal kullanıcının menüsünde kurucu bağlantısı yok', !(await up.content()).includes('/kurucu'));

// Yanlış kurulum kodu kendini yükseltemez
await up.goto(BASE + '/panel/yonetici-kurulum');
await up.fill('#as-code', 'yanlis-kod-0000000000');
await up.click('form:has(#as-code) button[type=submit]');
await up.waitForTimeout(1500);
check('yanlış kurulum koduyla yetki yükseltilemez', (await status(userCtx, '/kurucu')) === 404);

// Kullanıcı kurucuya mesaj gönderir (web formu)
await up.goto(BASE + '/iletisim?konu=oneri#mesaj');
await up.fill('#tk-subject', 'Harita filtresi önerisi');
await up.fill('#tk-body', 'Haritada yalnızca DC hızlı istasyonları gösteren bir filtre olsun.');
await up.click('form:has(#tk-body) button[type=submit]');
await up.waitForSelector('text=/#\\d+/', { timeout: 10000 }).catch(() => {});
check('kullanıcı web formundan mesaj gönderir', /#\d+/.test(await up.content()));

/* 2) Kurucu kurulumu: kayıt → kurulum kodu → zorunlu 2FA */
const fCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const fEmail = `kurucu-${stamp}@example.com`;
const fp = await register(fCtx, 'Test Kurucu', fEmail, 'Kurucu2026xx');
await fp.goto(BASE + '/panel/yonetici-kurulum');
await fp.fill('#as-code', SETUP);
await fp.click('form:has(#as-code) button[type=submit]');
await fp.waitForURL('**/panel/guvenlik**');
check('kurucu kurulumu 2FA kurulumuna yönlendirir', fp.url().includes('zorunlu=1'), fp.url());
const k0 = await fCtx.request.get(BASE + '/kurucu', { maxRedirects: 0 });
check('2FA olmadan /kurucu açılmaz (yönlendirme)', k0.status() >= 300 && k0.status() < 400, k0.status());
const secret = (await fp.textContent('[data-testid=mfa-secret]')).trim().replace(/\s/g, '');
await fp.fill('#mfa-setup', await nextCode(secret));
await fp.click('form:has(#mfa-setup) button[type=submit]');
await fp.waitForURL('**m=etkin**', { timeout: 15000 }).catch(() => {});
check('kurucu 2FA etkin', fp.url().includes('m=etkin'), fp.url());

// İkinci kişi kurulum koduyla kurucu olamaz
await up.goto(BASE + '/panel/yonetici-kurulum');
check('kurucu atandıktan sonra kurulum sayfası başkasına 404', (await status(userCtx, '/panel/yonetici-kurulum')) === 404);

/* 3) Kurucu merkezi sayfaları */
const pages = ['/kurucu', '/kurucu/gelen-kutusu', '/kurucu/kullanicilar', '/kurucu/crm', '/kurucu/crm?tab=erken', '/kurucu/crm?tab=yeni', '/kurucu/duyurular', '/kurucu/analitik', '/kurucu/ai', '/kurucu/finans', '/kurucu/istasyonlar', '/kurucu/uyarilar', '/kurucu/sistem', '/kurucu/guvenlik', '/kurucu/rapor'];
const errors = [];
fp.on('pageerror', (e) => errors.push(e.message));
for (const p of pages) {
  const r = await fp.goto(BASE + p);
  check(`kurucu ${p} açılır`, r.status() === 200 && (await fp.locator('h1').count()) > 0, r.status());
  if (SHOTS) await fp.screenshot({ path: `${SHOTS}/masaustu${p.replace(/[/?=]/g, '_')}.png`, fullPage: true });
}
check('kurucu sayfalarında istemci hatası yok', errors.length === 0, errors.join(' | '));
await fp.goto(BASE + '/kurucu');
check('genel bakış gerçek kullanıcı sayısını gösterir (2)', (await fp.locator('text=Toplam kullanıcı').locator('..').textContent()).includes('2'));
const dau = await fp.locator('text=DAU / WAU / MAU').locator('..').textContent();
check('DAU/WAU/MAU giriş yapan kullanıcıları sayar (2/2/2)', dau.includes('2 / 2 / 2'), dau);

// Gelen kutusu → yanıt → kullanıcının Mesajlarım kutusu
await fp.goto(BASE + '/kurucu/gelen-kutusu');
await fp.click('text=Harita filtresi önerisi');
await fp.waitForURL('**/kurucu/gelen-kutusu/**');
await fp.fill('textarea[name=body]', 'Teşekkürler, yol haritasına ekledik.');
await fp.click('form:has(textarea[name=body]) button[type=submit]');
await fp.waitForSelector('text=Teşekkürler, yol haritasına ekledik.', { timeout: 10000 }).catch(() => {});
check('kurucu yanıtı yazışmada görünür', (await fp.content()).includes('Teşekkürler, yol haritasına ekledik.'));
await up.goto(BASE + '/panel/mesajlar');
check('kurucu yanıtı kullanıcının Mesajlarım kutusuna düşer', (await up.content()).includes('Harita filtresi önerisi'));

// Kritik işlem: yeniden doğrulama olmadan sistem ayarı değişmez
await fp.goto(BASE + '/kurucu/sistem');
await fp.check('input[name=maintenance]');
await fp.fill('input[name=maintenanceMessage]', 'Test bakımı');
await fp.click('form:has(input[name=minAppVersion]) button');
await fp.waitForURL('**/kurucu/dogrula**', { timeout: 10000 }).catch(() => {});
check('kritik değişiklik yeniden doğrulama ister', fp.url().includes('/kurucu/dogrula'), fp.url());
let cfg = await (await fetch(BASE + '/api/mobile/v1/config')).json();
check('doğrulamasız değişiklik uygulanmadı', cfg.maintenance.on === false);
await fp.fill('input[name=code]', '000000');
await fp.click('form:has(input[name=code]) button[type=submit]');
await fp.waitForTimeout(1200);
check('yanlış kodla yeniden doğrulama reddedilir', fp.url().includes('/kurucu/dogrula'));
await fp.fill('input[name=code]', await nextCode(secret));
await fp.click('form:has(input[name=code]) button[type=submit]');
await fp.waitForURL('**/kurucu/sistem**', { timeout: 10000 }).catch(() => {});
await fp.check('input[name=maintenance]');
await fp.fill('input[name=maintenanceMessage]', 'Test bakımı');
await fp.click('form:has(input[name=minAppVersion]) button');
await fp.waitForURL('**m=saved**', { timeout: 10000 }).catch(() => {});
cfg = await (await fetch(BASE + '/api/mobile/v1/config')).json();
check('doğrulamadan sonra bakım modu açılır (uygulama yapılandırması)', cfg.maintenance.on === true && cfg.maintenance.message === 'Test bakımı', JSON.stringify(cfg.maintenance));
await fp.click('form:has(input[name=version]) button >> nth=0');
await fp.waitForURL('**m=reverted**', { timeout: 10000 }).catch(() => {});
cfg = await (await fetch(BASE + '/api/mobile/v1/config')).json();
check('yapılandırma geri alma çalışır', cfg.maintenance.on === false, JSON.stringify(cfg.maintenance));

// Duyuru: taslak → önizleme → onay → kullanıcı gelen kutusu (mobil API)
await fp.goto(BASE + '/kurucu/duyurular');
await fp.selectOption('select[name=kind]', 'ozellik');
await fp.fill('input[name=title]', 'Yeni filtre');
await fp.fill('textarea[name=body]', 'DC filtresi yayında.');
await fp.click('form:has(input[name=title]) button[type=submit]');
await fp.waitForURL(/\/kurucu\/duyurular\/ann_/);
await fp.fill('input[name=confirm]', 'gönder');
await fp.click('form:has(input[name=confirm]) button');
await fp.waitForURL('**m=confirm**', { timeout: 10000 }).catch(() => {});
check('yanlış onay metniyle duyuru gönderilmez', fp.url().includes('m=confirm'));
await fp.fill('input[name=confirm]', 'GÖNDER');
await fp.click('form:has(input[name=confirm]) button');
await fp.waitForURL('**m=sent**', { timeout: 10000 }).catch(() => {});
check('duyuru gönderildi', fp.url().includes('m=sent'), fp.url());
const login = await (await fetch(BASE + '/api/mobile/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: userEmail, password: 'Kullanici2026x' }) })).json();
const inbox = await (await fetch(BASE + '/api/mobile/v1/inbox', { headers: { authorization: `Bearer ${login.token}` } })).json();
check('duyuru ve yanıt mobil gelen kutusunda', inbox.announcements?.some((a) => a.title === 'Yeni filtre') && inbox.tickets?.some((t) => t.messages.some((m) => m.from === 'founder')), JSON.stringify(inbox).slice(0, 200));
check('normal kullanıcının mobil oturumunda kurucu bayrağı yok', login.user && !('founder' in login.user), JSON.stringify(login.user));
const meU = await (await fetch(BASE + '/api/mobile/v1/auth/me', { headers: { authorization: `Bearer ${login.token}` } })).json();
check('normal kullanıcı /me yanıtında kurucu bayrağı yok', meU.user && !('founder' in meU.user), JSON.stringify(meU.user));
const fNoCode = await fetch(BASE + '/api/mobile/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: fEmail, password: 'Kurucu2026xx' }) });
check('kurucu mobil girişi 2FA kodu ister', fNoCode.status === 401 && (await fNoCode.json()).mfaRequired === true, fNoCode.status);
const fLogin = await (await fetch(BASE + '/api/mobile/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: fEmail, password: 'Kurucu2026xx', code: await nextCode(secret) }) })).json();
check('kurucu mobil oturumunda kurucu bayrağı var', fLogin.user?.founder === true, JSON.stringify(fLogin.user));
const meF = await (await fetch(BASE + '/api/mobile/v1/auth/me', { headers: { authorization: `Bearer ${fLogin.token}` } })).json();
check('kurucu /me yanıtında kurucu bayrağı var', meF.user?.founder === true, JSON.stringify(meF.user));
const loc = async (ctx, path) => { const r = await ctx.request.get(BASE + path, { maxRedirects: 0 }); return `${r.status()} ${r.headers()['location'] ?? ''}`; };
const g1 = await loc(fCtx, '/giris?next=%2Fkurucu%2Fgelen-kutusu');
check('giriş yapmış kurucu /giris?next=/kurucu/... → doğrudan panele', /^30\d .*\/kurucu\/gelen-kutusu$/.test(g1), g1);
const g2 = await loc(fCtx, '/giris?next=%2F%2Fevil.example');
check('dış adrese yönlendirme yok', /^30\d .*\/panel$/.test(g2), g2);
const anonG = await anonCtx.request.get(BASE + '/giris?next=%2Fkurucu');
check('giriş yapmamış ziyaretçiye giriş formu açılır', anonG.status() === 200 && (await anonG.text()).includes('/kurucu'), anonG.status());
// Uygulamadaki kısayolun açtığı akış: /giris?next=/kurucu → parola → 6 haneli kod → panel
{
  const sc = await browser.newContext();
  const sp = await sc.newPage();
  await sp.goto(BASE + '/giris?next=%2Fkurucu%2Fgelen-kutusu');
  await sp.fill('#lg-email', fEmail); await sp.fill('#lg-pw', 'Kurucu2026xx');
  await sp.click('form:has(#lg-pw) button[type=submit]');
  await sp.waitForURL('**/giris/dogrulama**', { timeout: 15000 }).catch(() => {});
  await sp.fill('#mfa-code', await nextCode(secret));
  await sp.click('form:has(#mfa-code) button[type=submit]');
  await sp.waitForURL('**/kurucu/gelen-kutusu**', { timeout: 15000 }).catch(() => {});
  check('kısayol akışı: giriş + 2FA sonrası doğrudan kurucu gelen kutusu', new URL(sp.url()).pathname === '/kurucu/gelen-kutusu', sp.url());
  await sc.close();
}
const noAuth = await fetch(BASE + '/api/mobile/v1/inbox');
check('gelen kutusu belirteçsiz 401', noAuth.status === 401, noAuth.status);

// Güvenlik kaydı: yetkisiz denemeler görünür; parola/anahtar sızmaz
await fp.goto(BASE + '/kurucu/guvenlik?t=founder_denied');
check('yetkisiz kurucu denemeleri güvenlik kaydında', (await fp.content()).includes('Kurucu alanına yetkisiz erişim'));
await fp.goto(BASE + '/kurucu/kullanicilar');
const html = await fp.content();
check('kullanıcı listesinde parola özeti / 2FA anahtarı yok', !html.includes('scrypt') && !html.includes(secret) && !html.includes('passwordHash'));
const csv = await fCtx.request.get(BASE + '/api/kurucu/export?type=users');
check('kurucu CSV dışa aktarır', csv.status() === 200 && (await csv.text()).includes('E-posta'));

// Şifremi unuttum → kurucu gelen kutusu → tek kullanımlık bağlantı → yeni parola
{
  const rc = await browser.newContext();
  const rp = await rc.newPage();
  await rp.goto(BASE + '/giris');
  await rp.click('a[href="/sifremi-unuttum"]');
  await rp.waitForURL('**/sifremi-unuttum', { timeout: 10000 }).catch(() => {});
  check('girişte “Şifremi unuttum” bağlantısı çalışır', rp.url().endsWith('/sifremi-unuttum'), rp.url());
  await rp.fill('#fp-email', userEmail);
  await rp.fill('#fp-note', 'Telefonu değiştirdim');
  await rp.click('button[type=submit]');
  await rp.waitForSelector('[data-testid=forgot-done]', { timeout: 10000 }).catch(() => {});
  const doneKnown = await rp.locator('[data-testid=forgot-done]').textContent().catch(() => '');
  // Kayıtsız adres: aynı yanıt (hesap varlığı sızmaz)
  await rp.goto(BASE + '/sifremi-unuttum');
  await rp.fill('#fp-email', `yok-${stamp}@example.com`);
  await rp.click('button[type=submit]');
  await rp.waitForSelector('[data-testid=forgot-done]', { timeout: 10000 }).catch(() => {});
  const doneUnknown = await rp.locator('[data-testid=forgot-done]').textContent().catch(() => '');
  check('kayıtlı/kayıtsız adreste aynı yanıt', !!doneKnown && doneKnown === doneUnknown);
  await fp.goto(BASE + '/kurucu/gelen-kutusu?q=' + encodeURIComponent('Parola sıfırlama'));
  const inboxHtml = await fp.content();
  check('sıfırlama talebi kurucunun gelen kutusuna düştü', inboxHtml.includes('Parola sıfırlama talebi') && inboxHtml.includes('Test Kullanıcı'));
  await fp.locator('a', { hasText: 'Parola sıfırlama talebi' }).filter({ hasText: 'Test Kullanıcı' }).first().click();
  await fp.waitForURL('**/kurucu/gelen-kutusu/tkt**', { timeout: 10000 }).catch(() => {});
  check('talepte kullanıcının notu görünür', (await fp.content()).includes('Telefonu değiştirdim'));
  await fp.click('button:has-text("Parola sıfırlama bağlantısı oluştur")');
  await fp.waitForSelector('[data-testid=reset-url]', { timeout: 10000 }).catch(() => {});
  const link = await fp.inputValue('[data-testid=reset-url]').catch(() => '');
  check('kurucu tek kullanımlık bağlantı oluşturdu', /\/parola-sifirla\?t=[A-Za-z0-9_-]{43}$/.test(link), link);
  const path = link.replace(/^https?:\/\/[^/]+/, '');
  await rp.goto(BASE + '/parola-sifirla?t=' + 'x'.repeat(43));
  check('sahte bağlantı reddedilir', (await rp.locator('[data-testid=reset-invalid]').count()) === 1);
  await rp.goto(BASE + path);
  await rp.fill('#rp-pw', 'kisa');
  await rp.fill('#rp-confirm', 'kisa');
  await rp.click('button[type=submit]');
  await rp.waitForTimeout(1000);
  check('zayıf yeni parola reddedilir', rp.url().includes('/parola-sifirla'));
  await rp.fill('#rp-pw', 'YeniParola2027x');
  await rp.fill('#rp-confirm', 'YeniParola2027x');
  await rp.click('button[type=submit]');
  await rp.waitForURL('**/giris?m=parola', { timeout: 10000 }).catch(() => {});
  check('parola değişti, girişe yönlendirildi', (await rp.locator('[data-testid=reset-ok]').count()) === 1, rp.url());
  await rp.goto(BASE + path);
  check('bağlantı ikinci kez kullanılamaz', (await rp.locator('[data-testid=reset-invalid]').count()) === 1);
  const meOld = await fetch(BASE + '/api/mobile/v1/auth/me', { headers: { authorization: `Bearer ${login.token}` } });
  check('sıfırlamada eski mobil oturum kapandı', meOld.status === 401, meOld.status);
  check('sıfırlamada eski web oturumu kapandı', (await status(userCtx, '/panel')) !== 200);
  const oldPw = await fetch(BASE + '/api/mobile/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: userEmail, password: 'Kullanici2026x' }) });
  check('eski parola artık geçmez', oldPw.status === 401, oldPw.status);
  const newPw = await fetch(BASE + '/api/mobile/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: userEmail, password: 'YeniParola2027x' }) });
  check('yeni parolayla giriş', newPw.status === 200, newPw.status);
  await fp.goto(BASE + '/kurucu/guvenlik');
  check('sıfırlama güvenlik kaydında', (await fp.content()).includes('Parola sıfırlandı'));
  // Normal kullanıcı bağlantı üretemez (kurucu eylemi 404)
  const fakeUid = await userCtx.request.get(BASE + '/kurucu/kullanicilar').then((r) => r.status());
  check('normal kullanıcı kurucu kullanıcı sayfasına erişemez', fakeUid === 404, fakeUid);
  await rc.close();
}

// Mobil görünüm
if (SHOTS) {
  const mCtx = await browser.newContext({ ...devices['Pixel 7'], storageState: await fCtx.storageState() });
  const mp = await mCtx.newPage();
  for (const p of ['/kurucu', '/kurucu/gelen-kutusu', '/kurucu/sistem']) {
    await mp.goto(BASE + p);
    const over = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    check(`mobil ${p} yatay taşma yok`, !over);
    await mp.screenshot({ path: `${SHOTS}/mobil${p.replace(/[/?=]/g, '_')}.png`, fullPage: false });
  }
}

await browser.close();
let failed = 0;
for (const x of results) { if (!x.ok) failed++; console.log(`${x.ok ? '✓' : '✗'} ${x.name}${x.ok ? '' : ` (${x.detail})`}`); }
console.log(`\n${results.length - failed}/${results.length} geçti`);
process.exit(failed ? 1 : 0);
