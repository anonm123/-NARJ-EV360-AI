// İki adımlı doğrulama (TOTP) uçtan uca testi — yalnızca yerel/test sunucusunda.
// Sunucu NARJ_ADMIN_SETUP_CODE ile başlatılmalı. Kullanım:
//   BASE_URL=http://localhost:3000 SETUP_CODE=... node tests/e2e/mfa.mjs
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL || 'http://localhost:3000';
const SETUP = process.env.SETUP_CODE;
if (!SETUP) throw new Error('SETUP_CODE gerekli');

const results = [];
const check = (name, cond, detail = '') => results.push({ ok: !!cond, name, detail });

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32 = (s) => {
  let bits = 0, v = 0; const out = [];
  for (const c of s.replace(/\s/g, '')) { v = (v << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
};
const totp = (secret, step) => {
  const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', b32(secret)).update(m).digest(); const o = h[h.length - 1] & 15;
  return String((((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0');
};
const nowStep = () => Math.floor(Date.now() / 30000);
let used = -1;
// Sunucu ±1 adım kabul eder ve kullanılmış adımı reddeder: gerekirse bir sonraki 30 sn'lik pencereyi bekle.
const nextCode = async (secret) => {
  while (nowStep() + 1 <= used) await new Promise((r) => setTimeout(r, 1000));
  const s = Math.max(nowStep(), used + 1);
  used = s;
  return totp(secret, s);
};

const email = `mfa-${Date.now()}@example.com`;
const password = 'MfaTest2026x';
const browser = await chromium.launch();
const ctx = await browser.newContext();
const page = await ctx.newPage();

// Kayıt + yönetici kurulumu
await page.goto(BASE + '/kayit');
await page.fill('#rg-name', 'MFA Test');
await page.fill('#rg-email', email);
await page.fill('#rg-pw', password);
await page.fill('#rg-pw2', password);
await page.check('input[name=terms]');
await page.click('button[type=submit]');
await page.waitForURL('**/panel**');
await page.goto(BASE + '/panel/yonetici-kurulum');
await page.fill('#as-code', SETUP);
await page.click('form:has(#as-code) button[type=submit]');
await page.waitForURL('**/panel/guvenlik**');
check('yeni yönetici MFA kurulumuna yönlendirilir', page.url().includes('/panel/guvenlik') && page.url().includes('zorunlu=1'), page.url());

const exp = await ctx.request.get(BASE + '/api/admin/export?type=users');
check('MFA olmadan CSV dışa aktarma reddedilir', exp.status() === 404 || exp.status() === 403, exp.status());

const secret = (await page.textContent('[data-testid=mfa-secret]')).trim();
check('kurulum anahtarı gösteriliyor', /^[A-Z2-7 ]{30,}$/.test(secret), secret.length);
const uri = await page.getAttribute('a[href^="otpauth://"]', 'href');
check('otpauth bağlantısı (issuer NARJ)', uri?.includes('issuer=NARJ') && uri.includes(secret.replace(/\s/g, '')));

await page.fill('#mfa-setup', '000000');
await page.click('form:has(#mfa-setup) button[type=submit]');
await page.waitForSelector('#mfa-setup-error, [role=alert]', { timeout: 10000 }).catch(() => {});
check('yanlış kurulum kodu reddedilir', page.url().includes('/panel/guvenlik') && !page.url().includes('m=etkin'));
await page.fill('#mfa-setup', await nextCode(secret));
await page.click('form:has(#mfa-setup) button[type=submit]');
await page.waitForURL('**m=etkin**', { timeout: 15000 }).catch(() => {});
check('doğru kod ile MFA etkinleşir', page.url().includes('m=etkin'), page.url());

await page.goto(BASE + '/panel/yonetim');
check('MFA sonrası yönetim paneli açılır', new URL(page.url()).pathname === '/panel/yonetim', page.url());
const exp2 = await ctx.request.get(BASE + '/api/admin/export?type=users');
check('MFA sonrası CSV dışa aktarma çalışır', exp2.status() === 200, exp2.status());
const html = await page.content();
check('gizli anahtar panel sayfalarına sızmaz', !html.includes(secret.replace(/\s/g, '')));

// Yeni tarayıcıda giriş: parola + kod
const ctx2 = await browser.newContext();
const p2 = await ctx2.newPage();
await p2.goto(BASE + '/giris');
await p2.fill('#lg-email', email);
await p2.fill('#lg-pw', password);
await p2.click('form:has(#lg-email) button[type=submit]');
await p2.waitForURL('**/giris/dogrulama**');
check('parola sonrası kod sayfasına yönlendirilir', p2.url().includes('/giris/dogrulama'));
const panelEarly = await ctx2.request.get(BASE + '/api/me').then((r) => r.json());
check('kod girilmeden oturum açılmaz', panelEarly.user === null);
await p2.fill('#mfa-code', '123456');
await p2.click('form:has(#mfa-code) button[type=submit]');
await p2.waitForSelector('#mfa-code-error', { timeout: 10000 }).catch(() => {});
check('yanlış giriş kodu reddedilir', p2.url().includes('/giris/dogrulama'));
await p2.fill('#mfa-code', totp(secret.replace(/\s/g, ''), used)); // aynı kod tekrar → reddedilmeli
await p2.click('form:has(#mfa-code) button[type=submit]');
await p2.waitForTimeout(1500);
check('kullanılmış kod tekrar kabul edilmez (replay)', p2.url().includes('/giris/dogrulama'), p2.url());
await p2.fill('#mfa-code', await nextCode(secret.replace(/\s/g, '')));
await p2.click('form:has(#mfa-code) button[type=submit]');
await p2.waitForURL('**/panel**', { timeout: 15000 }).catch(() => {});
check('doğru kodla giriş tamamlanır', new URL(p2.url()).pathname.startsWith('/panel'), p2.url());

// Mobil API
const api = (body) => fetch(`${BASE}/api/mobile/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, json: await r.json() }));
let r = await api({ email, password });
check('mobil: kod olmadan mfaRequired', r.status === 401 && r.json.mfaRequired === true && !r.json.token, r.status);
r = await api({ email, password: 'YanlisParola1', code: '123456' });
check('mobil: yanlış parolada kod sorulmaz', r.status === 401 && !r.json.mfaRequired, r.status);
r = await api({ email, password, code: '000000' });
check('mobil: yanlış kod reddedilir', r.status === 401 && r.json.errors?.code, r.status);
r = await api({ email, password, code: await nextCode(secret.replace(/\s/g, '')) });
check('mobil: doğru kodla belirteç', r.status === 200 && /^nm_/.test(r.json.token ?? ''), r.status);

await browser.close();
let failed = 0;
for (const x of results) {
  if (!x.ok) failed++;
  console.log(`${x.ok ? '✓' : '✗'} ${x.name}${x.ok ? '' : ` (${x.detail})`}`);
}
console.log(`\n${results.length - failed}/${results.length} geçti`);
process.exit(failed ? 1 : 0);
