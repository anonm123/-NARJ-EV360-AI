// NAR-J uçtan uca duman testi. Kullanım: BASE_URL=http://localhost:3000 node tests/e2e/smoke.mjs [--shots]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'))); }

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const SHOTS = process.argv.includes('--shots');
const OUT = 'docs/screenshots';
const WIDTHS = [320, 360, 390, 430, 768, 1024, 1440];
const PUBLIC = ['/', '/harita', '/rota', '/hesaplayici', '/garaj', '/operatorler', '/rfid', '/rezervasyon', '/filo', '/analitik', '/asistan', '/mobil', '/is-ortakligi', '/abonelik', '/yatirimci', '/hakkimizda', '/iletisim', '/privacy', '/privacy/en', '/yasal/kvkk', '/yasal/kullanim-kosullari', '/veri-kaynaklari', '/hesap-silme', '/giris', '/kayit'];
const ADMIN_PAGES = ['/panel/yonetim/kullanicilar', '/panel/yonetim/talepler', '/panel/yonetim/sistem'];
const PANEL = ['/panel', '/panel/garaj', '/panel/rotalar', '/panel/rezervasyonlar', '/panel/profil', '/panel/filo', '/panel/yonetim'];

const results = [];
const fail = (name, detail) => results.push({ ok: false, name, detail });
const pass = (name, detail = '') => results.push({ ok: true, name, detail });
// Harita karoları bu test ortamında ağa kapalı olabilir; bu hatalar uygulama hatası sayılmaz.
const ignorable = (t) => /basemaps\.cartocdn|tile\.openstreetmap|ERR_TUNNEL|ERR_NAME_NOT_RESOLVED|net::ERR_/.test(t);

async function audit(page, url, width, label) {
  const errors = [];
  const onConsole = (m) => m.type() === 'error' && !ignorable(m.text()) && errors.push(m.text());
  const onErr = (e) => errors.push(e.message);
  page.on('console', onConsole);
  page.on('pageerror', onErr);
  const res = await page.goto(BASE + url, { waitUntil: 'networkidle' });
  // tembel yüklenen içerik ve reveal animasyonları için sayfayı kaydır
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const offenders = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      if (r.right > vw + 1 || r.left < -1) {
        // overflow-x clip / scroll konteyneri içindeyse sorun değil
        let p = el.parentElement, clipped = false;
        while (p && p !== document.body) {
          const s = getComputedStyle(p);
          if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) { const pr = p.getBoundingClientRect(); if (pr.right <= vw + 1 && pr.left >= -1) { clipped = true; break; } }
          p = p.parentElement;
        }
        if (!clipped && getComputedStyle(el).position !== 'fixed') offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} (${Math.round(r.left)}→${Math.round(r.right)})`);
      }
    }
    const imgs = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && !/basemaps|openstreetmap/.test(i.src)).map((i) => i.src);
    const small = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, [role=radio]')]
      .filter((el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && s.visibility !== 'hidden' && !el.closest('.leaflet-container') && !el.classList.contains('sr-only') && (r.height < 36 || r.width < 36) && !(el.tagName === 'A' && el.closest('p, label')) && !(el.tagName === 'INPUT' && el.closest('label') && el.closest('label').getBoundingClientRect().height >= 44); })
      .map((el) => `${el.tagName.toLowerCase()}:${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
    const links = [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href').split('#')[0].split('?')[0]);
    // Çalışmayan düğme/bağlantı belirtileri
    const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').trim();
    const unnamed = [...document.querySelectorAll('button, a[href], [role=button]')].filter((el) => visible(el) && !name(el) && !el.closest('.leaflet-container')).map((el) => el.outerHTML.slice(0, 80));
    const deadLinks = [...document.querySelectorAll('a')].filter((a) => visible(a) && !a.closest('.leaflet-container') && (!a.getAttribute('href') || a.getAttribute('href') === '#' || /^javascript:/i.test(a.getAttribute('href')))).map((a) => name(a).slice(0, 40));
    const missingAnchors = [...document.querySelectorAll('a[href^="#"], a[href^="/#"]')].map((a) => a.getAttribute('href').split('#')[1]).filter((id) => id && (location.pathname === '/' || true) && !document.getElementById(decodeURIComponent(id)));
    return { scroll: document.documentElement.scrollWidth - vw, offenders: offenders.slice(0, 5), imgs, small: small.slice(0, 6), links, h1: document.querySelectorAll('h1').length, unnamed: unnamed.slice(0, 4), deadLinks: deadLinks.slice(0, 4), missingAnchors };
  });
  page.off('console', onConsole);
  page.off('pageerror', onErr);
  const tag = `${label} ${url} @${width}`;
  if (!res || res.status() >= 400) fail(tag, `HTTP ${res?.status()}`);
  if (info.scroll > 0) fail(`${tag} yatay taşma`, `${info.scroll}px ${info.offenders.join(' | ')}`);
  if (info.imgs.length) fail(`${tag} bozuk görsel`, info.imgs.join(', '));
  if (errors.length) fail(`${tag} konsol`, errors.slice(0, 3).join(' | '));
  if (info.h1 !== 1) fail(`${tag} h1 sayısı`, String(info.h1));
  if (info.unnamed.length) fail(`${tag} adsız düğme/bağlantı`, info.unnamed.join(' | '));
  if (info.deadLinks.length) fail(`${tag} hedefsiz bağlantı`, info.deadLinks.join(' | '));
  if (info.missingAnchors.length) fail(`${tag} hedefi olmayan çapa`, info.missingAnchors.join(', '));
  if (width <= 430 && info.small.length) fail(`${tag} küçük dokunma alanı`, info.small.join(' | '));
  return info;
}

function report() {
  const failed = results.filter((r) => !r.ok);
  for (const r of results) console.log(`${r.ok ? '✔' : '✘'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`);
  console.log(`\n${results.length - failed.length}/${results.length} kontrol geçti`);
  fs.writeFileSync('docs/e2e-results.json', JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2));
  return failed.length;
}
process.on('uncaughtException', (e) => { fail('beklenmeyen hata', e.message.split('\n')[0]); report(); process.exit(1); });

const browser = await chromium.launch();
const allLinks = new Set();

// 1) Herkese açık sayfalar × genişlikler
for (const w of WIDTHS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 768 ? 844 : 900 } });
  const page = await ctx.newPage();
  for (const url of PUBLIC) {
    const info = await audit(page, url, w, 'public');
    info.links.forEach((l) => allLinks.add(l));
    if (SHOTS && [390, 1440].includes(w)) {
      const name = `${url === '/' ? 'home' : url.slice(1).replace(/\//g, '-')}-${w}.png`;
      await page.screenshot({ path: path.join(OUT, name), fullPage: false });
    }
  }
  await ctx.close();
}
pass('herkese açık sayfa denetimi', `${PUBLIC.length} sayfa × ${WIDTHS.length} genişlik`);

// 2) İç bağlantılar
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const broken = [];
  for (const l of allLinks) {
    if (l.startsWith('/panel')) continue;
    const r = await page.request.get(BASE + l);
    if (r.status() >= 400) broken.push(`${l} (${r.status()})`);
  }
  if (broken.length) fail('iç bağlantılar', broken.join(', '));
  else pass('iç bağlantılar', `${allLinks.size} benzersiz bağlantı`);
  await ctx.close();
}

// 2b) Ana sayfa CTA düğmeleri (mobil + masaüstü)
for (const w of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 768 ? 844 : 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/');
  await page.locator('main').getByRole('link', { name: 'Şarj haritası' }).first().click();
  await page.waitForURL('**/harita');
  await page.goto(BASE + '/');
  await page.locator('main').getByRole('link', { name: /Rotanı planla/ }).first().click();
  await page.waitForURL('**/rota');
  await page.goto(BASE + '/klasik');
  await page.getByRole('link', { name: 'Rota Planla' }).first().click();
  await page.waitForURL('**/rota');
  await page.goto(BASE + '/hesaplayici');
  await page.getByRole('link', { name: /Erken erişim/ }).first().click();
  await page.waitForURL('**/iletisim');
  pass(`ana sayfa CTA düğmeleri çalışıyor @${w}`);
  await ctx.close();
}

// 2c) Erken erişim formu (doğrulama + başarılı gönderim)
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/iletisim');
  await page.getByRole('button', { name: 'Erken erişime katıl' }).click();
  await page.getByText('KVKK aydınlatma metnini onaylamalısınız.').waitFor();
  await page.fill('#ld-name', 'Test Kişi');
  await page.fill('#ld-email', `lead+${Date.now()}@example.com`);
  await page.check('input[name=consent]');
  await page.getByRole('button', { name: 'Erken erişime katıl' }).click();
  await page.getByText('Talebiniz alındı').waitFor();
  pass('erken erişim formu: KVKK onayı zorunlu, gönderim çalışıyor');
  await ctx.close();
}

// 2d) Gizlilik politikası: üyeliksiz erişim, TR/EN, eski adres yönlendirmesi, alt bilgiden erişim
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); // çerezsiz, oturumsuz
  const page = await ctx.newPage();
  const tr = await page.goto(BASE + '/privacy');
  const trText = await page.locator('main').innerText();
  const lang = await page.locator('article').first().getAttribute('lang');
  if (tr?.status() === 200 && lang === 'tr' && /Gizlilik Politikası/.test(trText) && /Veri sorumlusu/.test(trText) && /Konum verisi/.test(trText) && /Hesap ve veri silme/.test(trText)) pass('gizlilik: /privacy üyeliksiz açılıyor (TR, tüm bölümler)');
  else fail('gizlilik: /privacy', `HTTP ${tr?.status()} lang=${lang}`);
  await page.getByRole('link', { name: 'English', exact: true }).click();
  await page.waitForURL('**/privacy/en');
  const enText = await page.locator('main').innerText();
  if ((await page.locator('article').first().getAttribute('lang')) === 'en' && /Privacy Policy/.test(enText) && /Account and data deletion/.test(enText)) pass('gizlilik: İngilizce sürüm ve dil geçişi');
  else fail('gizlilik: /privacy/en', 'içerik veya lang eksik');
  const old = await page.goto(BASE + '/yasal/gizlilik');
  if (new URL(page.url()).pathname === '/privacy' && old?.status() === 200) pass('gizlilik: eski /yasal/gizlilik adresi /privacy’ye yönleniyor');
  else fail('gizlilik: yönlendirme', page.url());
  await page.goto(BASE + '/');
  if ((await page.locator('footer a[href="/privacy"]').count()) > 0) pass('gizlilik: alt bilgide bağlantı var');
  else fail('gizlilik: alt bilgi bağlantısı', 'yok');
  await ctx.close();
}

// 3) Mobil menü (drawer)
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await ctx.newPage();
  // Yeni ana sayfa menüsü
  await page.goto(BASE + '/');
  await page.getByRole('button', { name: 'Menüyü aç' }).click();
  await page.locator('#vitrin-menu').getByRole('link', { name: 'AI Rota Planlayıcı' }).click();
  await page.waitForURL('**/rota');
  // Diğer sayfaların drawer menüsü
  await page.goto(BASE + '/hakkimizda');
  await page.getByRole('button', { name: 'Menüyü aç' }).click();
  await page.getByRole('dialog').waitFor();
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (SHOTS) await page.screenshot({ path: path.join(OUT, 'mobile-menu-360.png') });
  await page.getByRole('dialog').getByRole('link', { name: 'AI Rota Planlayıcı' }).click();
  await page.waitForURL('**/rota');
  if (ov === 0) pass('mobil drawer menü açılıyor ve gezinme çalışıyor');
  else fail('mobil drawer taşma', String(ov));
  await ctx.close();
}

// 4) Masaüstü mega menü
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/hakkimizda');
  await page.getByRole('button', { name: 'Çözümler' }).click();
  await page.getByRole('link', { name: /Filo & Lojistik/ }).first().click();
  await page.waitForURL('**/filo');
  pass('masaüstü açılır menü gezinmesi');
  await ctx.close();
}

// 5) Kayıt → panel → araç ekle → çıkış → yetkisiz panel erişimi
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const email = `test+${Date.now()}@example.com`;
  await page.goto(BASE + '/kayit');
  await page.getByRole('button', { name: 'Hesap oluştur' }).click();
  const errCount = await page.locator('[role=alert]').count();
  if (errCount > 0) pass('kayıt formu boş gönderimde doğrulama hatası gösteriyor', `${errCount} hata`);
  else fail('kayıt doğrulama', 'hata gösterilmedi');
  await page.fill('#rg-name', 'Test Kullanıcı');
  await page.fill('#rg-email', email);
  await page.fill('#rg-pw', 'zayif');
  await page.fill('#rg-pw2', 'zayif');
  await page.check('input[name=terms]');
  await page.getByRole('button', { name: 'Hesap oluştur' }).click();
  await page.getByText('Parola en az 10 karakter').waitFor();
  await page.waitForTimeout(500); // React 19 form sıfırlamasının tamamlanmasını bekle
  pass('zayıf parola reddediliyor');
  await page.fill('#rg-pw', 'GucluParola2026');
  await page.fill('#rg-pw2', 'GucluParola2026');
  await page.check('input[name=terms]');
  await page.getByRole('button', { name: 'Hesap oluştur' }).click();
  try {
    await page.waitForURL('**/panel?hosgeldin=1', { timeout: 15000 });
  } catch {
    await page.screenshot({ path: 'docs/e2e-failure.png' });
    throw new Error(`kayıt yönlendirmesi olmadı: ${page.url()} | ${(await page.locator('[role=alert]').allInnerTexts()).join(' / ')}`);
  }
  pass('kayıt sonrası kişisel panele yönlendirme');
  const cookies = await ctx.cookies();
  const c = cookies.find((x) => x.name === 'narj_session');
  if (c?.httpOnly && c.sameSite === 'Lax') pass('oturum çerezi HttpOnly + SameSite=Lax');
  else fail('oturum çerezi bayrakları', JSON.stringify(c));
  for (const url of PANEL.slice(0, 5)) await audit(page, url, 390, 'panel');
  await page.goto(BASE + '/panel/garaj');
  await page.fill('#vf-n', 'Test aracı');
  await page.getByRole('button', { name: 'Garaja ekle' }).click();
  await page.getByText('Araç garajınıza eklendi.').waitFor();
  if ((await page.getByText('Test aracı').count()) > 0) pass('panelde araç ekleme');
  else fail('araç ekleme', 'liste güncellenmedi');
  if (SHOTS) await page.screenshot({ path: path.join(OUT, 'panel-garaj-390.png'), fullPage: false });
  // Yönetim alanları yalnızca kurucuya açıktır; diğer herkese varlığı doğrulanmadan 404 döner.
  const adminRes = await page.goto(BASE + '/panel/yonetim');
  if (adminRes?.status() === 404 || page.url().includes('yetki=yok')) pass('sürücü rolü yönetim sayfasına erişemiyor');
  else fail('rol yetkisi', `${adminRes?.status()} ${page.url()}`);
  const fccRes = await page.goto(BASE + '/kurucu');
  if (fccRes?.status() === 404) pass('sürücü rolü kurucu merkezine erişemiyor (404)');
  else fail('kurucu merkezi yetkisi', `${fccRes?.status()} ${page.url()}`);
  await page.goto(BASE + '/panel');
  await page.getByRole('button', { name: 'Çıkış yap' }).first().click();
  await page.waitForURL(BASE + '/');
  await page.goto(BASE + '/panel');
  if (page.url().includes('/giris')) pass('çıkış sonrası panel korumalı');
  else fail('panel koruması', page.url());
  // aynı e-posta ile ikinci kayıt reddedilmeli
  await page.goto(BASE + '/kayit');
  await page.fill('#rg-name', 'Test Kullanıcı');
  await page.fill('#rg-email', email);
  await page.fill('#rg-pw', 'GucluParola2026');
  await page.fill('#rg-pw2', 'GucluParola2026');
  await page.check('input[name=terms]');
  await page.getByRole('button', { name: 'Hesap oluştur' }).click();
  await page.getByText('Bu e-posta ile kayıtlı bir hesap var.').waitFor();
  pass('aynı e-posta ile tekrar kayıt reddediliyor');
  // aynı kullanıcı tekrar giriş yapabilmeli
  await page.goto(BASE + '/giris');
  await page.fill('#lg-email', email);
  await page.fill('#lg-pw', 'GucluParola2026');
  await page.getByRole('button', { name: 'Giriş yap' }).click();
  await page.waitForURL('**/panel');
  if ((await page.getByText('Test aracı').count()) > 0) pass('yeniden giriş: kullanıcının kendi verisi korunuyor');
  else fail('yeniden giriş verisi', 'araç görünmüyor');
  // başka kullanıcının verisi görünmemeli
  const other = await page.evaluate(() => document.body.innerText.includes('34 NRJ 360'));
  if (!other) pass('kullanıcı alanları ayrık (başka kullanıcının aracı görünmüyor)');
  else fail('veri izolasyonu', 'demo sürücünün aracı göründü');
  // KVKK / Google Play: kullanıcı kendi hesabını silebilmeli
  await page.goto(BASE + '/panel/profil');
  await page.fill('#del-p', 'YanlisParola2026');
  await page.fill('#del-c', 'HESABIMI SİL');
  await page.getByRole('button', { name: /kalıcı olarak sil/ }).click();
  await page.getByText('Parola hatalı.').waitFor();
  pass('hesap silme: yanlış parola reddediliyor');
  await page.waitForTimeout(500);
  await page.fill('#del-p', 'GucluParola2026');
  await page.fill('#del-c', 'hesabımı sil');
  await page.getByRole('button', { name: /kalıcı olarak sil/ }).click();
  await page.waitForURL('**/hesap-silme?durum=silindi', { timeout: 15000 });
  pass('hesap silme: hesap silindi ve bilgilendirme sayfasına yönlendirildi');
  await page.goto(BASE + '/panel');
  if (page.url().includes('/giris')) pass('hesap silme: oturum sonlandırıldı');
  else fail('hesap silme oturumu', page.url());
  await page.fill('#lg-email', email);
  await page.fill('#lg-pw', 'GucluParola2026');
  await page.getByRole('button', { name: 'Giriş yap' }).click();
  await page.getByText('E-posta veya parola hatalı.').waitFor();
  pass('hesap silme: silinen hesapla giriş yapılamıyor');
  await ctx.close();
}

// 6) Demo admin & filo hesapları ile tüm panel sayfaları
for (const [email, label] of [['admin@narj.dev', 'admin'], ['filo@narj.dev', 'filo']]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/giris');
  await page.fill('#lg-email', email);
  await page.fill('#lg-pw', 'yanlis-parola');
  await page.getByRole('button', { name: 'Giriş yap' }).click();
  await page.getByText('E-posta veya parola hatalı.').waitFor();
  await page.fill('#lg-pw', 'NarjDemo!2026');
  await page.getByRole('button', { name: 'Giriş yap' }).click();
  await page.waitForURL('**/panel');
  const pages = label === 'admin' ? [...PANEL, ...ADMIN_PAGES] : PANEL.filter((p) => p !== '/panel/yonetim');
  for (const url of pages) {
    await audit(page, url, 1440, label);
    if (SHOTS && ['/panel', '/panel/filo', '/panel/yonetim'].includes(url)) await page.screenshot({ path: path.join(OUT, `${label}${url.replace(/\//g, '-')}-1440.png`) });
  }
  pass(`${label} demo hesabıyla giriş ve panel sayfaları`);
  await ctx.close();
}

// 6b) Yönetim paneli: kullanıcı arama, askıya alma → giriş engeli → yeniden etkinleştirme, CSV ve yetki
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/giris');
  await page.fill('#lg-email', 'admin@narj.dev');
  await page.fill('#lg-pw', 'NarjDemo!2026');
  await page.getByRole('button', { name: 'Giriş yap' }).click();
  await page.waitForURL('**/panel');
  await page.goto(BASE + '/panel/yonetim/kullanicilar?q=surucu%40narj.dev');
  const rows = await page.locator('table tbody tr').count();
  if (rows === 1) pass('yönetim: kullanıcı araması', '1 sonuç');
  else fail('yönetim: kullanıcı araması', `${rows} satır`);
  await page.locator('table tbody tr').first().getByRole('link', { name: 'Yönet' }).click();
  await page.waitForURL('**/panel/yonetim/kullanicilar/**');
  const detailUrl = page.url().split('?')[0];
  await page.getByRole('button', { name: 'Hesabı askıya al' }).click();
  await page.getByText('Hesap askıya alındı').waitFor();
  // askıdaki kullanıcı giriş yapamamalı
  const ctx2 = await browser.newContext();
  const p2 = await ctx2.newPage();
  await p2.goto(BASE + '/giris');
  await p2.fill('#lg-email', 'surucu@narj.dev');
  await p2.fill('#lg-pw', 'NarjDemo!2026');
  await p2.getByRole('button', { name: 'Giriş yap' }).click();
  try {
    await p2.getByText('askıya alındı').waitFor({ timeout: 10000 });
    pass('yönetim: askıya alınan hesap giriş yapamıyor');
  } catch {
    fail('yönetim: askıya alma', p2.url());
  }
  const anon = await ctx2.request.get(BASE + '/api/admin/export?type=users');
  if (anon.status() === 403 || anon.status() === 404) pass('yönetim: CSV dışa aktarma yetkisiz kişiye kapalı (404)');
  else fail('yönetim: CSV yetkisi', `HTTP ${anon.status()}`);
  await ctx2.close();
  await page.goto(detailUrl);
  await page.getByRole('button', { name: 'Hesabı yeniden etkinleştir' }).click();
  await page.getByText('yeniden etkinleştirildi').waitFor();
  pass('yönetim: hesap yeniden etkinleştirildi');
  const csv = await page.request.get(BASE + '/api/admin/export?type=users');
  const body = await csv.text();
  if (csv.ok() && (csv.headers()['content-type'] ?? '').includes('text/csv') && body.includes('surucu@narj.dev')) pass('yönetim: kullanıcı CSV dışa aktarma');
  else fail('yönetim: CSV', `HTTP ${csv.status()}`);
  await page.goto(BASE + '/panel/yonetim/sistem');
  if ((await page.getByText('askıya aldı').count()) > 0 && (await page.getByText('CSV indirdi').count()) > 0) pass('yönetim: işlem kayıt defteri tutuluyor');
  else fail('yönetim: kayıt defteri', 'işlemler görünmüyor');
  await audit(page, '/panel/yonetim', 390, 'admin');
  if (SHOTS) await page.screenshot({ path: path.join(OUT, 'admin-yonetim-390.png'), fullPage: true });
  await ctx.close();
}

// 7) Rezervasyon demo akışı (misafir)
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/rezervasyon');
  await page.getByRole('radiogroup', { name: 'İstasyonlar' }).getByRole('radio').first().click();
  await page.getByRole('button', { name: 'Devam' }).click();
  await page.getByRole('radiogroup', { name: 'Saat' }).locator('button:not([disabled])').first().click();
  await page.getByRole('button', { name: 'Devam' }).click();
  await page.fill('#rs-card', '4242424242424241');
  await page.fill('#rs-name', 'Test Kullanıcı');
  await page.fill('#rs-exp', '12/30');
  await page.fill('#rs-cvc', '123');
  await page.getByRole('button', { name: /Demo ödemeyi onayla/ }).click();
  await page.getByText(/Kart numarası geçersiz/).waitFor();
  await page.waitForTimeout(500);
  pass('rezervasyon: geçersiz kart (Luhn) reddediliyor');
  await page.fill('#rs-card', '4242424242424242');
  await page.getByRole('button', { name: /Demo ödemeyi onayla/ }).click();
  await page.getByText('Rezervasyon onaylandı').waitFor();
  if (SHOTS) await page.screenshot({ path: path.join(OUT, 'rezervasyon-onay-390.png') });
  pass('rezervasyon demo akışı tamamlanıyor');
  await ctx.close();
}

// 8) Hesaplayıcı & rota & asistan etkileşimi
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/hesaplayici');
  await page.fill('#cc-b', '60');
  await page.fill('#cc-p', '10');
  await page.waitForTimeout(900);
  const txt = await page.locator('main').innerText();
  // %15→%80, 60 kWh, DC η=0.94 → 39 kWh / 0.94 × 10 ₺ = 414,89 ₺ → "₺415"
  if (txt.includes('₺415')) pass('hesaplayıcı UI doğru sonucu gösteriyor (₺415)');
  else fail('hesaplayıcı UI sonucu', txt.match(/Tahmini maliyet\s*\n?\s*(.*)/)?.[1] ?? '?');
  // Gerçek karayolu rotası (OSRM). Dış servise bağlı: başarı veya açıklayıcı hata beklenir, sessiz sonuç değil.
  await page.goto(BASE + '/rota');
  await page.selectOption('#rp-from', 'istanbul');
  await page.selectOption('#rp-to', 'ankara');
  await page.getByRole('button', { name: 'Rotayı hesapla' }).click();
  await page.waitForFunction(() => /Yol mesafesi|Rota servisine|Rota hesaplanamadı|bulunamadı/.test(document.body.innerText), null, { timeout: 90000 });
  {
    const body = await page.locator('main').innerText();
    const km = body.match(/Yol mesafesi\s*\n?\s*([\d.]+)\s*km/);
    if (km) {
      const v = Number(km[1].replace('.', ''));
      if (v >= 400 && v <= 480) pass('rota: OSRM gerçek karayolu mesafesi (İstanbul→Ankara)', `${v} km`);
      else fail('rota: beklenmeyen mesafe', `${v} km`);
      const planOk = /Şarj planı/.test(body) && (/varış/.test(body) || /bulunamadı/.test(body));
      if (planOk) pass('rota: şarj planı ya gerçek istasyonla kuruldu ya da açıkça "bulunamadı" dedi', /bulunamadı/.test(body) ? 'kaynaklarda uygun DC istasyon yok/erişilemedi' : 'durak(lar) gerçek kayıtlarla');
      else fail('rota: şarj planı', 'ne plan ne açıklayıcı mesaj');
    } else fail('rota: OSRM erişilemedi', body.match(/Rota servisine[^\n]*/)?.[0] ?? 'yanıt yok');
  }
  if (SHOTS) await page.screenshot({ path: path.join(OUT, 'rota-sonuc-1440.png'), fullPage: false });
  await page.goto(BASE + '/asistan');
  await page.fill('#as-in', "Bursa'dan Konya'ya %60 ile gidebilir miyim?");
  await page.getByRole('button', { name: 'Gönder' }).click();
  await page.getByText(/Bursa → Konya için/).waitFor();
  pass('asistan rota sorusunu hesaplayarak yanıtlıyor');
  // Harita: il seçimi → /api/stations (OCM + OSM). Veri yoksa kaynak durumu açıkça gösterilmeli.
  await page.goto(BASE + '/harita');
  await page.locator('.leaflet-container').waitFor({ timeout: 15000 });
  const stationResponses = [];
  page.on('response', (r) => r.url().includes('/api/stations?') && stationResponses.push(r));
  const apiResp = page.waitForResponse((r) => r.url().includes('/api/stations'), { timeout: 60000 });
  await page.selectOption('select[aria-label="İl seç"]', 'konya');
  const resp = await apiResp;
  const api = await resp.json();
  if (resp.ok() && Array.isArray(api.stations) && Array.isArray(api.providers)) {
    pass('harita: /api/stations yanıtı (Konya)', `${api.stations.length} istasyon · ` + api.providers.map((p) => `${p.provider}:${p.ok ? p.count : 'hata (' + p.error + ')'}`).join(', '));
  } else fail('harita: /api/stations', `HTTP ${resp.status()}`);
  // Harita il'e uçarken yeni görünüm istekleri doğabilir: yükleme bitene ve istekler durulana kadar bekle,
  // sonra listeyi EN SON yanıtla karşılaştır (ilk yanıtla karşılaştırmak yarış durumuna yol açıyordu).
  let seen = -1;
  for (let i = 0; i < 40 && seen !== stationResponses.length; i++) {
    seen = stationResponses.length;
    await page.waitForFunction(() => !/Yükleniyor/.test(document.querySelector('aside p[aria-live]')?.textContent ?? ''), null, { timeout: 60000 });
    await page.waitForTimeout(1200);
  }
  const latest = await stationResponses.at(-1).json();
  api.stations = latest.stations;
  const shown = await page.locator('aside ul li button').count();
  const banner = await page.getByText(/Open Charge Map|OpenStreetMap/).count();
  if (shown === api.stations.length || (api.stations.length > 150 && shown === 150)) pass('harita: liste API verisiyle tutarlı', `${shown} satır`);
  else fail('harita: liste/API tutarsız', `liste ${shown}, API ${api.stations.length}`);
  if (banner > 0) pass('harita: kaynak durumu kullanıcıya gösteriliyor');
  else fail('harita: kaynak durumu', 'görünmüyor');
  await page.getByRole('button', { name: 'CHAdeMO', exact: true }).click();
  if ((await page.getByRole('button', { name: 'CHAdeMO', exact: true }).getAttribute('aria-pressed')) === 'true') pass('harita: soket filtresi çalışıyor');
  else fail('harita: soket filtresi', 'aria-pressed değişmedi');
  if (SHOTS) await page.screenshot({ path: path.join(OUT, 'harita-filtre-1440.png') });
  await ctx.close();
}

// 9) Güvenlik başlıkları
{
  const ctx = await browser.newContext();
  const r = await ctx.request.get(BASE + '/');
  const h = r.headers();
  const need = ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'permissions-policy'];
  const missing = need.filter((k) => !h[k]);
  if (missing.length) fail('güvenlik başlıkları', missing.join(', '));
  else pass('güvenlik başlıkları mevcut', need.join(', '));
  if (!h['x-powered-by']) pass('X-Powered-By gizli');
  else fail('X-Powered-By', h['x-powered-by']);
  await ctx.close();
}

await browser.close();
process.exit(report() ? 1 : 0);
