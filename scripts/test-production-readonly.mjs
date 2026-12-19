// READ-ONLY check of the live site. No sign-in, no accounts, no diary entries, no payments, no writes.
//   node scripts/test-production-readonly.mjs            (BASE_URL defaults to https://namasutra.life)
// Only GET requests to public pages and the two public read endpoints (/api/geo, /api/pricing).
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'file:///C:/Users/sresq/AppData/Local/npm-cache/_npx/420ff84f11983ee5/node_modules/playwright/index.mjs');
const BASE = process.env.BASE_URL || 'https://namasutra.life';

// Live config markers, read from src/firebase.js (authDomain is the site domain, so not a marker)
const block = fs.readFileSync(new URL('../src/firebase.js', import.meta.url), 'utf8').match(/firebaseConfig\s*=\s*\{([\s\S]*?)\}/)[1];
const markers = [...block.matchAll(/(\w+)\s*:\s*["']([^"']+)["']/g)].filter(([, k]) => k !== 'authDomain').map(([, , v]) => v);

let n = 0; const ok = (m) => { n++; console.log('ok  ', m); };
const html = await (await fetch(BASE + '/')).text();
const bundle = (html.match(/assets\/index-[^"]+\.js/) || [])[0];
assert.ok(bundle, 'no entry bundle in index.html');
assert.ok(!html.includes('PREVIEW - TEST DATA ONLY'), 'preview banner on production');
assert.ok(!/name="robots"[^>]*noindex/.test(html) && !html.includes('Content-Security-Policy'), 'preview noindex/CSP on production');
ok(`index.html: no preview banner, no noindex, no preview CSP; entry bundle ${bundle}`);
const js = await (await fetch(BASE + '/' + bundle)).text();
const found = markers.filter((m) => js.includes(m));
assert.equal(found.length, markers.length, `live Firebase config incomplete in ${bundle}: ${found.length}/${markers.length}`);
ok(`live Firebase config present in ${bundle} (${found.length}/${markers.length} values)`);

const geo = await fetch(BASE + '/api/geo', { cache: 'no-store' });
const geoJson = await geo.json();
assert.ok(geo.ok && /^[A-Z]{2}$/.test(geoJson.country || ''), 'api/geo: ' + JSON.stringify(geoJson));
ok(`/api/geo answers ${JSON.stringify(geoJson)} (${geo.headers.get('content-type')})`);
const pr = await fetch(`${BASE}/api/pricing?country=${geoJson.country}`, { cache: 'no-store' });
const prJson = await pr.json();
assert.ok(pr.ok && prJson.pricing && Number(prJson.pricing.price) > 0, 'api/pricing: ' + JSON.stringify(prJson));
ok(`/api/pricing?country=${geoJson.country} answers ${prJson.pricing.symbol}${prJson.pricing.price} ${prJson.pricing.currency}`);
const list = await (await fetch(`${BASE}/api/pricing`, { cache: 'no-store' })).json();
ok(`/api/pricing (list) answers ${(list.countries || list.list || []).length || JSON.stringify(list).slice(0, 80)} active countries`);

const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || 'C:/Users/sresq/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage(); const reqs = []; const errors = [];
ctx.on('request', (r) => reqs.push({ method: r.method(), url: r.url() }));
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(BASE + '/'); await page.waitForLoadState('networkidle');
await page.getByText(new RegExp(`${prJson.pricing.price}\\s*/`)).first().waitFor({ timeout: 15000 }).catch(() => {});
const body = await page.locator('body').innerText();
assert.ok(!body.includes('PREVIEW - TEST DATA ONLY') && (await page.locator('#preview-banner').count()) === 0);
assert.ok(body.includes(String(prJson.pricing.price)), 'landing page does not show the country price ' + prJson.pricing.price);
ok(`landing page loads signed out and shows the country price (${prJson.pricing.symbol}${prJson.pricing.price}); no banner`);
for (const [code, script] of [['hi', /[\u0900-\u097F]/], ['ta', /[\u0B80-\u0BFF]/], ['en', /^[\s\S]*Namasutra|NAMASUTRA|name/i]]) {
  await page.locator('select').first().selectOption(code); await page.waitForTimeout(1500);
  assert.match(await page.locator('body').innerText(), script, 'language ' + code);
}
ok('language switch works: Hindi, Tamil, back to English');
assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'horizontal overflow');
await browser.close();

// Known POSTs that do not write to our database: Cloudflare Web Analytics beacon, and the merchandise
// visibility check (reads the setting, answers 404 to non-admins).
const READ_ONLY_POSTS = [/\/cdn-cgi\/rum\b/, /\/api\/merch\/visibility$/];
const nonGet = reqs.filter((r) => r.method !== 'GET' && r.method !== 'HEAD' && r.method !== 'OPTIONS');
const known = nonGet.filter((r) => READ_ONLY_POSTS.some((x) => x.test(new URL(r.url).pathname)));
const writes = nonGet.filter((r) => !known.includes(r));
const pay = reqs.filter((r) => /razorpay|paypal/i.test(new URL(r.url).host));
const hosts = {}; for (const r of reqs) { const h = new URL(r.url).host; hosts[h] = (hosts[h] || 0) + 1; }
console.log('\nBrowser requests by host:'); for (const [h, c] of Object.entries(hosts).sort((a, b) => b[1] - a[1])) console.log(`  ${String(c).padStart(4)}  ${h}`);
console.log('Known read-only POSTs:', known.map((w) => w.method + ' ' + new URL(w.url).pathname).join(' | ') || 'none');
console.log('Other non-GET requests (possible writes):', writes.length ? writes.map((w) => w.method + ' ' + w.url.slice(0, 100)).join(' | ') : 'none');
console.log('Requests to Razorpay/PayPal:', pay.length);
console.log('Page errors:', errors.length ? errors.join(' | ') : 'none');
assert.equal(writes.length, 0); assert.equal(pay.length, 0); assert.deepEqual(errors, []);
console.log(`\n${n} checks passed, read-only`);
