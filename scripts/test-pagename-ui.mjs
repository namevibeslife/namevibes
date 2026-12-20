// Checks the page name "Hora, Muhurat & Nakshatra" in the Menu, Dashboard card and page heading at 320px, all six languages.
//   npm run dev:mock -- --port 5199   then   node scripts/test-pagename-ui.mjs      (LOCAL MOCK server only)
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'file:///C:/Users/sresq/AppData/Local/npm-cache/_npx/420ff84f11983ee5/node_modules/playwright/index.mjs');
const BASE = process.env.BASE_URL || 'http://localhost:5199';
if (!['localhost', '127.0.0.1'].includes(new URL(BASE).hostname)) throw new Error('Local mock server only.');
mkdirSync('artifacts/pagename', { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || 'C:/Users/sresq/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe' });
const loc = (l) => JSON.parse(readFileSync(`src/locales/${l}.json`, 'utf8'));
for (const lang of ['en', 'hi', 'ta', 'te', 'kn', 'ml']) {
  const L = loc(lang); const navName = L.nav.hora, cardName = L.dashboard.horaTitle;
  const ctx = await browser.newContext({ viewport: { width: 320, height: 700 } }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(([l]) => { localStorage.setItem('nv_mock_session', JSON.stringify({ uid: 'mock-family', email: 'family@namevibes.test', displayName: 'F' })); localStorage.setItem('nv_lang', l); }, [lang]);
  const noScroll = async (what) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${lang}: sideways scroll on ${what}`);
  // Menu
  await p.goto(BASE + '/dashboard'); await p.locator('.site-menu-toggle').click();
  const link = p.locator('#site-navigation-menu a[href="/hora-muhurat"]'); await link.waitFor(); assert.equal((await link.innerText()).trim(), navName);
  const fits = await link.evaluate((a) => { const m = document.getElementById('site-navigation-menu').getBoundingClientRect(); const r = a.getBoundingClientRect(); return r.left >= m.left - 1 && r.right <= m.right + 1 && a.scrollWidth <= a.clientWidth + 1; });
  assert.ok(fits, lang + ': menu link is cut off'); await noScroll('menu');
  if (['en', 'ta'].includes(lang)) await p.screenshot({ path: `artifacts/pagename/menu-${lang}-320.png` });
  await p.locator('.site-menu-toggle').click();
  // Dashboard card
  const h3 = p.locator('h3', { hasText: cardName }); await h3.waitFor(); assert.ok(await h3.evaluate((h) => h.scrollWidth <= h.clientWidth + 1 && h.getBoundingClientRect().right <= innerWidth), lang + ': dashboard card heading is cut off'); await noScroll('dashboard');
  if (['en', 'ta'].includes(lang)) { await h3.scrollIntoViewIfNeeded(); await p.locator('.kb-card', { has: h3 }).screenshot({ path: `artifacts/pagename/card-${lang}-320.png` }); }
  // Page heading
  await p.goto(BASE + '/hora-muhurat'); const h2 = p.locator('h2', { hasText: cardName }); await h2.waitFor();
  assert.ok(await h2.evaluate((h) => h.scrollWidth <= h.clientWidth + 1 && h.getBoundingClientRect().right <= innerWidth), lang + ': page heading is cut off'); await noScroll('page');
  if (['en', 'ta'].includes(lang)) await p.screenshot({ path: `artifacts/pagename/heading-${lang}-320.png`, clip: { x: 0, y: 0, width: 320, height: 420 } });
  assert.deepEqual(errs, [], lang + ' errors'); await ctx.close(); console.log('ok  ', lang, '|', navName, '|', cardName);
}
await browser.close();
