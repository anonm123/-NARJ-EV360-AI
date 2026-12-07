// Gizli bilgi sızıntısı testi: sunucu SAHTE "kanarya" gizli değerlerle başlatılır; bu değerlerin
// tarayıcıya giden hiçbir dosyada (.next/static) ve hiçbir herkese açık yanıtta görünmediği doğrulanır.
// Kullanım (CI): sunucuyu NARJ_* kanarya değerleriyle başlatın, sonra:
//   BASE_URL=http://localhost:3000 node scripts/secret-leak-check.mjs
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const NAMES = ['NARJ_ADMIN_SETUP_CODE', 'NARJ_DATA_KEY', 'NARJ_FOUNDER_EMAIL', 'NARJ_MFA_RESET_EMAIL'];
const canaries = NAMES.map((n) => [n, process.env[n]]).filter(([, v]) => v && v.length >= 12);
if (!canaries.length) {
  console.error('Kanarya değeri yok: sunucuyu ve bu betiği NARJ_* sahte değerleriyle çalıştırın.');
  process.exit(1);
}
const variants = (v) => [v, encodeURIComponent(v), Buffer.from(v).toString('base64'), Buffer.from(v).toString('base64url')];
const findings = [];
const scan = (where, text) => {
  for (const [name, v] of canaries) for (const x of variants(v)) if (text.includes(x)) findings.push(`${name} → ${where}`);
};

// 1) Tarayıcıya gönderilen derlenmiş dosyalar
let files = 0;
const walk = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|css|html|json|txt|map)$/.test(e.name)) { files++; scan(p, fs.readFileSync(p, 'utf8')); }
  }
};
walk('.next/static');

// 2) Herkese açık sayfa ve API yanıtları (gövde + başlıklar)
const PATHS = ['/', '/giris', '/kayit', '/iletisim', '/yasal/gizlilik', '/yasal/kvkk', '/panel/yonetici-kurulum', '/kurucu', '/kurucu/sistem', '/api/health', '/api/mobile/v1/config', '/api/kurucu/export?type=users', '/robots.txt', '/sitemap.xml', '/bulunmayan-sayfa'];
for (const p of PATHS) {
  const r = await fetch(BASE + p, { redirect: 'manual' });
  scan(`GET ${p}`, (await r.text()) + JSON.stringify([...r.headers]));
}
// Hatalı istekler de gizli değer döndürmemeli
for (const [p, body] of [['/api/mobile/v1/auth/login', '{"email":"x@example.com","password":"x"}'], ['/api/mobile/v1/tickets', '{bozuk'], ['/api/mobile/v1/events', '{"events":[{"type":"search","key":"a"}]}']]) {
  const r = await fetch(BASE + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  scan(`POST ${p}`, (await r.text()) + JSON.stringify([...r.headers]));
}

console.log(`${files} istemci dosyası ve ${PATHS.length + 3} yanıt, ${canaries.length} gizli değer için tarandı.`);
if (findings.length) {
  console.error('✗ SIZINTI:\n' + findings.join('\n'));
  process.exit(1);
}
console.log('✓ Gizli değerler hiçbir istemci dosyasında veya yanıtta görünmüyor.');
