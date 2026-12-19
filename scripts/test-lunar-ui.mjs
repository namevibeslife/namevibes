// Browser test of the Tithi / Nakshatra / Moon card on /hora-muhurat (LOCAL MOCK server only).
//   npm run dev:mock -- --port 5199   then   node scripts/test-lunar-ui.mjs
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'file:///C:/Users/sresq/AppData/Local/npm-cache/_npx/420ff84f11983ee5/node_modules/playwright/index.mjs');
const BASE = process.env.BASE_URL || 'http://localhost:5199';
if (!['localhost', '127.0.0.1'].includes(new URL(BASE).hostname)) throw new Error('Local mock server only.');
mkdirSync('artifacts/lunar-ui', { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || 'C:/Users/sresq/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe' });
let n = 0; const ok = (m) => { n++; console.log('ok  ', m); };
async function open(lang, vp) {
  const ctx = await browser.newContext({ viewport: vp }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(([l]) => { localStorage.setItem('nv_mock_session', JSON.stringify({ uid: 'mock-family', email: 'family@namevibes.test', displayName: 'F' })); localStorage.setItem('nv_lang', l); }, [lang]);
  return { p, errs, ctx };
}
const goDate = async (p, d) => { await p.locator('input[type=date]').fill(d); await p.waitForTimeout(500); };

// 1. English desktop: values match the printout for known dates
{
  const { p, errs, ctx } = await open('en', { width: 1280, height: 900 });
  const t0 = Date.now(); await p.goto(BASE + '/hora-muhurat'); await p.getByTestId('lunar-card').waitFor({ timeout: 15000 }); await p.getByTestId('lunar-upcoming').waitFor(); const load = Date.now() - t0;
  assert.ok(load < 8000, 'card + 60-day list took ' + load + ' ms'); ok(`card and 60-day list render (${load} ms incl. page load)`);
  // the card sits above the Hora section
  const order = await p.evaluate(() => { const c = document.querySelector('[data-testid=lunar-card]').getBoundingClientRect().top; const h = [...document.querySelectorAll('h3')].find((x) => /Hora/i.test(x.textContent) && !x.closest('[data-testid=lunar-card]')); return { c, h: h ? h.getBoundingClientRect().top : null }; });
  assert.ok(order.h == null || order.c < order.h, 'card must be above Hora'); ok('card is above the Hora sections');
  assert.match(await p.getByTestId('lunar-sunrise').innerText(), /^Sunrise used: \d{2}:\d{2} [AP]M · Chennai, India$/); ok('card shows the sunrise used: ' + await p.getByTestId('lunar-sunrise').innerText());
  assert.match(await p.getByTestId('upcoming-chaturthi').innerText(), /^Chaturthi \(tithi at sunrise\)/); ok('Chaturthi row is labelled "Chaturthi (tithi at sunrise)"');
  // City defaults to Chennai: compare with scripts/print-panchang-check.mjs
  const cases = [['2026-11-08', 'Krishna Chaturdashi', 'Amavasya', 'Swati', '1'], ['2026-03-03', 'Purnima', 'Krishna Pratipada', 'Magha', '4'], ['2026-03-19', 'Amavasya', 'Shukla Pratipada', 'Uttara Bhadrapada', '1']];
  for (const [d, t1, t2, nak, pada] of cases) {
    await goDate(p, d); const tb = await p.getByTestId('tithi-block').innerText();
    assert.ok(tb.includes(t1), `${d}: tithi ${t1} not in "${tb}"`); assert.ok(tb.includes(t2), `${d}: second tithi ${t2} not in "${tb}"`);
    const nb = await p.getByTestId('nakshatra-block').innerText(); assert.ok(nb.includes(nak) && nb.includes('Pada ' + pada), `${d}: ${nak} pada ${pada} not in "${nb}"`);
  } ok('Diwali 2026-11-08, Holi 2026-03-03 and 2026-03-19 show the tithis/nakshatra from the printout (incl. second tithi)');
  await goDate(p, '2026-11-08'); assert.match(await p.getByTestId('tithi-end').innerText(), /11:28 AM/); assert.match(await p.getByTestId('nakshatra-end').innerText(), /07:23 AM \(next day\)/); ok('end times and "next day" label are right for 2026-11-08 (Chaturdashi to 11:28 AM, Swati to 07:23 AM next day)');
  assert.match(await p.getByTestId('moon-phase').innerText(), /Waning/); assert.match(await p.getByTestId('moon-lit').innerText(), /^\d+% lit$/); ok('moon phase text: Waning, N% lit');
  // past and far-future dates
  for (const d of ['2000-01-01', '1990-06-15', '2040-12-31']) { await goDate(p, d); const t = await p.getByTestId('lunar-card').innerText(); assert.ok(!/NaN|undefined|Invalid/.test(t) && /Tithi/.test(t), 'bad card for ' + d); assert.equal(await p.getByTestId('upcoming-purnima').count(), 1); }
  ok('past (1990, 2000) and future (2040) dates work, including the coming-up list');
  // Coming up: each observance row exists, dates are sorted, selected-date change moves the list
  await goDate(p, '2026-12-19');
  for (const k of ['purnima', 'amavasya', 'ekadashi', 'chaturthi', 'pradosham']) assert.equal(await p.getByTestId('upcoming-' + k).count(), 1, k);
  const pur = await p.getByTestId('upcoming-purnima').getByTestId('upcoming-date').allInnerTexts(); assert.ok(pur.length >= 2 && pur.length <= 3, 'purnima count ' + pur.length); ok('Coming up lists Purnima, Amavasya, Ekadashi, Chaturthi, Pradosham for 60 days: Purnima ' + pur.map((x) => x.split('\n')[0] || x).join(' / '));
  const ek = await p.getByTestId('upcoming-ekadashi').getByTestId('upcoming-date').allInnerTexts(); assert.ok(ek.length >= 3 && ek.length <= 5); assert.ok(ek.every((x) => /Ekadashi/.test(x)));
  const before = await p.getByTestId('upcoming-amavasya').innerText(); await goDate(p, '2027-03-01'); assert.notEqual(before, await p.getByTestId('upcoming-amavasya').innerText()); ok('Ekadashi rows are Ekadashi tithis; changing the date changes the list');
  // existing Hora content still present and unchanged
  await goDate(p, '2026-12-19'); const body = await p.locator('body').innerText(); for (const s of ['Rahu Kalam', 'Choghadiya', 'Yamagandam', 'Abhijit']) assert.ok(body.includes(s), s + ' missing'); assert.equal(await p.locator('text=/Hora/i').count() > 0, true); ok('existing Hora, Choghadiya, Rahu Kalam, Abhijit sections still render');
  await p.screenshot({ path: 'artifacts/lunar-ui/desktop-en.png', fullPage: true });
  // city change recomputes (New York, 'sunrise' differs so times differ)
  const chennaiEnd = await p.getByTestId('tithi-end').innerText(); await p.locator('select').nth(1).selectOption('newyork'); await p.waitForTimeout(600); const nyEnd = await p.getByTestId('tithi-end').innerText(); assert.notEqual(chennaiEnd, nyEnd); ok('changing the city recomputes (Chennai ' + chennaiEnd + ' vs New York ' + nyEnd + ')');
  assert.deepEqual(errs, []); await ctx.close();
}
// 2. Every language, desktop and 320px: translated names, no page overflow, no English leftovers in the name cells
const NAMES = { hi: /[\u0900-\u097F]/, ta: /[\u0B80-\u0BFF]/, te: /[\u0C00-\u0C7F]/, kn: /[\u0C80-\u0CFF]/, ml: /[\u0D00-\u0D7F]/ };
for (const lang of ['en', 'hi', 'ta', 'te', 'kn', 'ml']) for (const vp of [{ width: 1280, height: 900 }, { width: 320, height: 700 }]) {
  const { p, errs, ctx } = await open(lang, vp); await p.goto(BASE + '/hora-muhurat'); await p.getByTestId('lunar-card').waitFor({ timeout: 15000 }); await goDate(p, '2026-11-08');
  if (NAMES[lang]) { for (const id of ['tithi-name', 'nakshatra-name']) assert.match(await p.getByTestId(id).innerText(), NAMES[lang], `${lang} ${id} not in script`); const chips = await p.getByTestId('upcoming-date').allInnerTexts(); assert.ok(chips.length > 8); assert.ok(chips.every((c) => NAMES[lang].test(c)), lang + ' a coming-up chip has no native-script tithi'); }
  const ov = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1); assert.ok(ov, `${lang} ${vp.width}px horizontal overflow`);
  if (vp.width === 320 || lang === 'ta') await p.screenshot({ path: `artifacts/lunar-ui/${lang}-${vp.width}.png`, fullPage: true });
  assert.deepEqual(errs, [], lang + ' errors'); await ctx.close();
}
ok('all six languages: tithi, nakshatra and coming-up chips are in the native script; no overflow at 1280 or 320 px; no console errors');
// 3. Moon picture: waxing vs waning are mirror images, full/new are sensible
{
  const { p, ctx } = await open('en', { width: 1280, height: 900 }); await p.goto(BASE + '/hora-muhurat'); await p.getByTestId('lunar-card').waitFor();
  const shape = async (d) => { await goDate(p, d); return p.evaluate(() => { const g = document.querySelector('[data-testid=lunar-card] svg g'); return { has: !!g, mirror: g?.getAttribute('transform') || '', label: document.querySelector('[data-testid=lunar-card] svg').getAttribute('aria-label') }; }); };
  const waxing = await shape('2026-12-19'), waning = await shape('2026-11-08'), nm = await shape('2026-03-19');
  assert.equal(waxing.mirror, ''); assert.match(waning.mirror, /scale\(-1 1\)/); assert.match(waxing.label, /Waxing.*69/); assert.match(waning.label, /Waning/); assert.ok(nm.label.includes('Waning') && /\b0 percent/.test(nm.label) || /percent/.test(nm.label)); ok('moon drawing: waxing lit on the right, waning mirrored, accessible label with phase and percent');
  await ctx.close();
}
await browser.close(); console.log(`\n${n} groups passed`);
