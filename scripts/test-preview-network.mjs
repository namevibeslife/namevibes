// Network proof for a mock PREVIEW build: walks a real user flow and records every request the browser makes.
//   CF_PAGES_BRANCH=feature/x npx vite build --outDir <dir>  then  npx vite preview --outDir <dir> --port 5300
//   node scripts/test-preview-network.mjs        (BASE_URL defaults to http://localhost:5300)
// Fails if any request goes to Firebase/Google, Razorpay or PayPal, or to the site's own /api or /__ routes.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'file:///C:/Users/sresq/AppData/Local/npm-cache/_npx/420ff84f11983ee5/node_modules/playwright/index.mjs');
const BASE = process.env.BASE_URL || 'http://localhost:5300';
const FORBIDDEN = /firebaseio|googleapis|identitytoolkit|razorpay|paypal|securetoken|firebaseinstallations|gstatic|google-analytics|googletagmanager/i;

const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || 'C:/Users/sresq/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe' });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const requests = []; const blocked = []; const csp = []; const errors = []; const steps = [];
ctx.on('request', (r) => requests.push({ url: r.url(), type: r.resourceType() }));
const p = await ctx.newPage();
p.on('dialog', (d) => d.accept().catch(() => {}));
if (process.env.DEBUG) { p.on('framenavigated', (f) => { if (f === p.mainFrame()) console.log('NAV', f.url()); }); p.on('console', (m) => console.log('CONSOLE', m.text().slice(0, 160))); }
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/Blocked in preview/.test(m.text())) errors.push(m.text()); });
await p.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => { const l = JSON.parse(sessionStorage.getItem('__csp') || '[]'); l.push(e.blockedURI + ' (' + e.violatedDirective + ')'); sessionStorage.setItem('__csp', JSON.stringify(l)); }));
const harvest = async () => { try { blocked.push(...await p.evaluate(() => { const b = window.__previewBlocked || []; window.__previewBlocked = []; return b; })); } catch { /* navigating */ } };
const step = async (name, fn) => { await fn(); await p.waitForTimeout(500); await harvest(); const banner = await p.locator('#preview-banner').isVisible(); assert.ok(banner, 'banner missing on ' + name); steps.push(name + '  [' + new URL(p.url()).pathname + ']'); };
const go = async (path) => { await harvest(); await p.goto(BASE + path); await p.waitForLoadState('networkidle').catch(() => {}); };

await step('landing page, signed out', () => go('/'));
await step('sign in with a mock test account (New User)', async () => {
  await go('/login'); await p.getByRole('button', { name: /google/i }).first().click();
  await p.getByRole('dialog', { name: 'Mock sign-in' }).getByText('New User', { exact: true }).click();
  await p.waitForURL(/profile-complete/, { timeout: 10000 });
});
await step('complete profile', async () => {
  await p.getByPlaceholder('Enter your full name').fill('Preview Tester'); await p.locator('input[type=date]').fill('1990-05-05'); await p.locator('select').nth(1).selectOption('female');
  await p.getByPlaceholder('Type to search country...').fill('India'); await p.getByText('India', { exact: true }).first().click();
  await p.getByPlaceholder('Type to search state...').fill('Tamil'); await p.waitForTimeout(300); await p.getByText('Tamil Nadu', { exact: true }).first().click();
  await p.getByRole('button', { name: 'Continue to Pricing' }).click(); await p.waitForURL(/pricing/);
});
await step('pricing -> payment (simulated) -> dashboard', async () => {
  await p.getByRole('button', { name: /Get the Annual Plan/ }).click(); await p.waitForURL(/payment/);
  await p.getByText('Mock mode: no real payment gateway is used.').waitFor({ timeout: 10000 });
  await p.getByRole('button', { name: /Simulate successful payment/ }).click(); await p.waitForURL(/dashboard/, { timeout: 10000 });
  await p.getByText(/Active until/).first().waitFor({ timeout: 10000 });
});
await step('analyse a name', async () => { await go('/analyze'); await p.getByPlaceholder('e.g., Rahul').fill('Vibes'); await p.getByRole('button', { name: 'Analyze Chemistry' }).click(); await p.getByText('Vanadium').first().waitFor(); });
await step('diary: three entries, all tabs, reload', async () => {
  await go('/diary'); const f = p.getByRole('form', { name: 'What happened today?' }); await f.waitFor({ timeout: 15000 });
  for (let i = 1; i <= 3; i++) { await f.locator('textarea').fill('Preview entry ' + i); await f.getByRole('button', { name: 'Save entry', exact: true }).click(); await p.getByText('Preview entry ' + i, { exact: true }).waitFor(); await p.waitForTimeout(300); }
  for (const tab of ['My Dasha', 'My Timeline', 'My Patterns', 'My Life Insights', 'My Diary']) { await p.getByRole('tab', { name: tab, exact: true }).click(); await p.waitForTimeout(300); }
  await p.reload(); await p.getByText('Preview entry 3', { exact: true }).waitFor({ timeout: 10000 });
});
await step('Hora page with Tithi / Nakshatra card, date change, city change', async () => {
  await go('/hora-muhurat'); await p.getByTestId('lunar-card').waitFor({ timeout: 15000 });
  await p.locator('input[type=date]').fill('2026-11-08'); await p.waitForTimeout(500); assert.match(await p.getByTestId('tithi-block').innerText(), /Krishna Chaturdashi/);
  await p.locator('select').nth(1).selectOption('mumbai'); await p.waitForTimeout(500);
});
await step('sign out', async () => { await go('/settings'); await p.getByRole('button', { name: 'Sign Out This Device' }).click(); await p.waitForTimeout(800); });
await harvest(); csp.push(...await p.evaluate(() => JSON.parse(sessionStorage.getItem('__csp') || '[]')));
const meta = await p.evaluate(() => document.querySelector('meta[name=robots]')?.content);
await browser.close();

const hosts = {}; for (const r of requests) { const u = new URL(r.url); const k = u.origin === new URL(BASE).origin ? `${u.host} (this preview site)` : u.host || u.protocol; hosts[k] = (hosts[k] || 0) + 1; }
const bad = requests.filter((r) => FORBIDDEN.test(new URL(r.url).host));
const ownServer = requests.filter((r) => { const u = new URL(r.url); return u.origin === new URL(BASE).origin && /^\/(api|__)\//.test(u.pathname); });
console.log('Flow walked (banner "PREVIEW - TEST DATA ONLY" visible on every step):'); steps.forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
console.log(`\nrobots meta: ${meta}`);
console.log(`\nAll ${requests.length} requests, by host:`); for (const [h, n] of Object.entries(hosts).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${h}`);
console.log('\nRequests to firebaseio / googleapis / identitytoolkit / razorpay / paypal (and other Google hosts):', bad.length);
console.log('Requests to the site\'s own /api or /__ server routes:', ownServer.length);
console.log('Attempts stopped by the preview guard before reaching the network:', blocked.length ? blocked.join(', ') : 'none');
console.log('CSP violations:', csp.length ? csp.join(', ') : 'none');
console.log('Page errors:', errors.length ? errors.join(' | ') : 'none');
assert.equal(bad.length, 0); assert.equal(ownServer.length, 0); assert.equal(meta, 'noindex, nofollow'); assert.deepEqual(errors, []);
console.log('\nPASS');
