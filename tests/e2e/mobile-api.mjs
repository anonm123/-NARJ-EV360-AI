// Mobil kimlik doğrulama API'sinin uçtan uca testi (yalnızca yerel / test sunucusunda çalıştırın).
// Kullanım: BASE_URL=http://localhost:3000 node tests/e2e/mobile-api.mjs
const BASE = process.env.BASE_URL || 'http://localhost:3000';
const API = `${BASE}/api/mobile/v1/auth`;
const results = [];
const check = (name, cond, detail = '') => results.push({ ok: !!cond, name, detail });

const call = async (path, { method = 'GET', body, token, headers = {} } = {}) => {
  const res = await fetch(API + path, {
    method,
    headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json, headers: res.headers };
};

const email = `mobil-test-${Date.now()}@example.com`;
const password = 'MobilTest2026x';

// Kayıt doğrulaması
let r = await call('/register', { method: 'POST', body: { name: 'Mobil Test', email, password, confirm: password, role: 'driver' } });
check('kayıt: koşullar onaysız reddedilir', r.status === 400 && r.json?.errors?.terms, r.status);
r = await call('/register', { method: 'POST', body: { name: 'Mobil Test', email, password: 'zayif', confirm: 'zayif', role: 'driver', terms: true } });
check('kayıt: zayıf parola reddedilir', r.status === 400 && r.json?.errors?.password, r.status);
r = await call('/register', { method: 'POST', body: { name: 'Mobil Test', email, password, confirm: password, role: 'admin', terms: true } });
check('kayıt: admin rolü seçilemez', r.status === 400, r.status);
r = await call('/register', { method: 'POST', body: 'not-json', headers: { 'content-type': 'text/plain' } });
check('kayıt: JSON olmayan gövde reddedilir', r.status === 400, r.status);

r = await call('/register', { method: 'POST', body: { name: 'Mobil Test', email, password, confirm: password, role: 'driver', terms: true } });
check('kayıt: başarılı (201) + belirteç', r.status === 201 && /^nm_/.test(r.json?.token ?? '') && r.json?.user?.email === email, r.status);
check('kayıt: parola özeti dönmez', !JSON.stringify(r.json).includes('scrypt') && !('passwordHash' in (r.json?.user ?? {})));
check('kayıt: no-store başlığı', r.headers.get('cache-control')?.includes('no-store'));
const regToken = r.json?.token;

r = await call('/register', { method: 'POST', body: { name: 'Mobil Test', email, password, confirm: password, role: 'driver', terms: true } });
check('kayıt: aynı e-posta 409', r.status === 409, r.status);

// Giriş
r = await call('/login', { method: 'POST', body: { email, password: 'YanlisParola1' } });
check('giriş: yanlış parola 401', r.status === 401 && r.json?.message === 'E-posta veya parola hatalı.', r.status);
r = await call('/login', { method: 'POST', body: { email: 'yok-' + email, password } });
check('giriş: olmayan kullanıcı aynı mesaj', r.status === 401 && r.json?.message === 'E-posta veya parola hatalı.', r.status);
r = await call('/login', { method: 'POST', body: { email: email.toUpperCase(), password } });
check('giriş: başarılı (e-posta büyük/küçük harf duyarsız)', r.status === 200 && /^nm_/.test(r.json?.token ?? ''), r.status);
const token = r.json?.token;

// Oturum
r = await call('/me', { token });
check('me: geçerli belirteç', r.status === 200 && r.json?.user?.email === email, r.status);
r = await call('/me');
check('me: belirteçsiz 401', r.status === 401, r.status);
r = await call('/me', { token: 'nm_' + 'x'.repeat(43) });
check('me: sahte belirteç 401', r.status === 401, r.status);

// Mobil belirteç web çerezi olarak kabul edilmemeli
const cookieRes = await fetch(`${BASE}/api/me`, { headers: { cookie: `narj_session=${token}` } });
const cookieJson = await cookieRes.json();
check('mobil belirteç çerez olarak geçersiz', cookieJson.user === null);

// Çıkış
r = await call('/logout', { method: 'POST', token: regToken });
check('çıkış: 200', r.status === 200, r.status);
r = await call('/me', { token: regToken });
check('çıkış sonrası belirteç geçersiz', r.status === 401, r.status);

// Hesap silme
r = await call('/account', { method: 'DELETE', token, body: { password, confirm: 'evet' } });
check('silme: onay metni zorunlu', r.status === 400 && r.json?.errors?.confirm, r.status);
r = await call('/account', { method: 'DELETE', token, body: { password: 'YanlisParola1', confirm: 'HESABIMI SİL' } });
check('silme: yanlış parola reddedilir', r.status === 400 && r.json?.errors?.password, r.status);
r = await call('/account', { method: 'DELETE', body: { password, confirm: 'HESABIMI SİL' } });
check('silme: belirteçsiz 401', r.status === 401, r.status);
r = await call('/account', { method: 'DELETE', token, body: { password, confirm: 'hesabımı sil' } });
check('silme: başarılı', r.status === 200 && r.json?.ok === true, r.status);
r = await call('/me', { token });
check('silme sonrası belirteç geçersiz', r.status === 401, r.status);
r = await call('/login', { method: 'POST', body: { email, password } });
check('silme sonrası giriş yapılamaz', r.status === 401, r.status);

// Erken erişim talebi
const leadUrl = `${BASE}/api/mobile/v1/leads`;
const lead = (body) => fetch(leadUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async (x) => ({ status: x.status, json: await x.json().catch(() => null) }));
const leadEmail = `erken-${Date.now()}@example.com`;
r = await lead({ name: 'Erken Test', email: leadEmail, interest: 'surucu' });
check('talep: KVKK onayı zorunlu', r.status === 400 && r.json?.errors?.consent, r.status);
r = await lead({ name: 'Erken Test', email: leadEmail, interest: 'gecersiz', consent: true });
check('talep: geçersiz ilgi alanı reddedilir', r.status === 400 && r.json?.errors?.interest, r.status);
r = await lead({ name: 'Erken Test', email: leadEmail, interest: 'filo', company: 'Test AŞ', message: 'Merhaba', consent: true });
check('talep: kaydedildi (201)', r.status === 201 && r.json?.ok && r.json?.duplicate === false, r.status);
r = await lead({ name: 'Erken Test', email: leadEmail, interest: 'filo', consent: true });
check('talep: aynı e-posta tekrar kaydedilmez', r.status === 200 && r.json?.duplicate === true, r.status);
const health = await fetch(`${BASE}/api/health`).then((x) => x.json());
check('sağlık: depolama türü bildiriliyor', health.storage === 'file' || health.storage === 'redis', health.storage);

let failed = 0;
for (const x of results) {
  if (!x.ok) failed++;
  console.log(`${x.ok ? '✓' : '✗'} ${x.name}${x.ok ? '' : ` (${x.detail})`}`);
}
console.log(`\n${results.length - failed}/${results.length} geçti`);
process.exit(failed ? 1 : 0);
