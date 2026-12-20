// Browser test of "Find a Nakshatra" on /hora-muhurat (LOCAL MOCK server only).
//   npm run dev:mock -- --port 5199   then   node scripts/test-nakshatra-finder-ui.mjs
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'file:///C:/Users/sresq/AppData/Local/npm-cache/_npx/420ff84f11983ee5/node_modules/playwright/index.mjs');
const BASE = process.env.BASE_URL || 'http://localhost:5199';
if (!['localhost', '127.0.0.1'].includes(new URL(BASE).hostname)) throw new Error('Local mock server only.');
mkdirSync('artifacts/finder-ui', { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || 'C:/Users/sresq/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe' });
let n = 0; const ok = (m) => { n++; console.log('ok  ', m); };
async function open(lang, vp, uid = 'mock-family') {
  const ctx = await browser.newContext({ viewport: vp }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(([l, u]) => { localStorage.setItem('nv_mock_session', JSON.stringify({ uid: u, email: 'family@namevibes.test', displayName: 'F' })); localStorage.setItem('nv_lang', l); }, [lang, uid]);
  await p.goto(BASE + '/hora-muhurat'); await p.getByTestId('finder').waitFor({ timeout: 20000 });
  return { p, errs, ctx };
}
const settle = async (p) => { await p.getByTestId('finder-working').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {}); };
// the mock database lives in this page's memory and localStorage: save, then reload so the app reads it back
const saveBirth = async (p, birth) => { await p.evaluate(async (b) => { const { doc, setDoc } = await import('/src/mock/firestore.js'); const { db } = await import('/src/firebase.js'); await setDoc(doc(db, 'users', 'mock-family', 'diarySettings', 'main'), { birth: b }); }, birth); await p.reload(); await p.getByTestId('finder').waitFor({ timeout: 20000 }); };
const place = { name: 'Chennai, India', lat: 13.0827, lon: 80.2707, tz: 'Asia/Kolkata' };

// 1. English desktop: pick a star and a month
{
  const { p, errs, ctx } = await open('en', { width: 1280, height: 900 });
  assert.equal(await p.getByTestId('finder-star').locator('option').count(), 27); ok('star list has all 27 names');
  await p.getByTestId('finder-star').selectOption('3'); await p.getByTestId('finder-month').selectOption('12'); await p.getByTestId('finder-year').selectOption('2026'); await settle(p);
  const vs = p.getByTestId('finder-visit'); const c = await vs.count(); assert.ok(c === 1 || c === 2, 'visits ' + c);
  const text = await vs.first().innerText(); assert.match(text, /From .*\d{2}:\d{2} [AP]M/); assert.match(text, /To .*\d{2}:\d{2} [AP]M/); ok('Rohini in Dec 2026 lists ' + c + ' visit(s): ' + text.replace(/\n/g, ' | '));
  const s0 = Number(await vs.first().getAttribute('data-start')), e0 = Number(await vs.first().getAttribute('data-end'));
  assert.ok(e0 > s0 && e0 - s0 < 28 * 3600000);
  const first = await p.getByTestId('finder-visit-dates').first().innerText(); assert.ok(/Dec|Nov|Jan/.test(first)); ok('date chips with weekday: ' + first);
  await p.getByTestId('finder-month').selectOption('next12'); await settle(p); const n12 = await p.getByTestId('finder-visit').count(); assert.ok(n12 >= 13 && n12 <= 14, 'next12 ' + n12); assert.equal(await p.getByTestId('finder-year').count(), 0); ok('Next 12 months gives ' + n12 + ' visits');
  // today highlighted: choose the star running now (nakshatra card's own name) over the current month
  await p.getByTestId('finder-month').selectOption(String(new Date().getMonth() + 1)); await p.getByTestId('finder-year').selectOption(String(new Date().getFullYear()));
  const nowName = (await p.getByTestId('nakshatra-name').innerText()).trim();
  // the card shows the star at sunrise; use any star whose visit holds "now" by trying all
  let found = false; for (let i = 0; i < 27 && !found; i++) { await p.getByTestId('finder-star').selectOption(String(i)); await settle(p); if (await p.getByTestId('finder-now').count()) { found = true; assert.ok(await p.getByTestId('finder-visit').filter({ has: p.getByTestId('finder-now') }).count() === 1); } }
  assert.ok(found, 'no visit marked as running now'); void nowName; ok('the visit that holds this moment is marked "Running now"');
  await p.screenshot({ path: 'artifacts/finder-ui/desktop-en.png', fullPage: true });
  // changing the city changes the times
  await p.getByTestId('finder-star').selectOption('3'); await p.getByTestId('finder-month').selectOption('12'); await p.getByTestId('finder-year').selectOption('2026'); await settle(p);
  const chennai = await p.getByTestId('finder-visit').first().innerText(); await p.locator('select').nth(1).selectOption('newyork'); await p.waitForTimeout(800); await settle(p);
  const ny = await p.getByTestId('finder-visit').first().innerText(); assert.notEqual(chennai, ny); assert.match(await p.getByTestId('finder').innerText(), /New York/); ok('changing the city re-works the times');
  assert.deepEqual(errs, []); await ctx.close();
}
// 2. My Birth Star: without details, with unknown time, then with details
{
  const { p, errs, ctx } = await open('en', { width: 1280, height: 900 });
  await p.getByTestId('finder-mystar').click(); const msg = p.getByTestId('finder-birth-message'); await msg.waitFor();
  assert.match(await msg.innerText(), /Add your birth details in DiarySUTRA to use your birth star/); assert.match(await msg.locator('a').getAttribute('href'), /^\/diary/); assert.equal(await p.getByTestId('finder-star').inputValue(), '0'); ok('no birth details: plain message with a DiarySUTRA link, star is not guessed');
  await saveBirth(p, { date: '1990-01-09', time: '', timeKnown: false, place });
  await p.getByTestId('finder-mystar').click(); await p.getByText(/birth time is not saved/).waitFor(); assert.match(await p.getByTestId('finder-birth-message').innerText(), /birth time is not saved/); assert.equal(await p.getByTestId('finder-birth-star').count(), 0); ok('birth time unknown: no guess, asks for the time');
  await saveBirth(p, { date: '1990-01-09', time: '10:30', timeKnown: true, place });
  await p.getByTestId('finder-mystar').click(); await p.getByTestId('finder-birth-star').waitFor();
  const { birthChart } = await import('../src/diary/context.js'); const chart = birthChart({ date: '1990-01-09', time: '10:30', timeKnown: true, place });
  assert.equal(await p.getByTestId('finder-star').inputValue(), String(chart.nakshatra.index)); assert.equal(await p.getByTestId('finder-birth-next').count(), 3);
  const head = await p.getByTestId('finder-birth-star').innerText(); assert.match(head, /Your birth star: /); assert.equal(await p.getByTestId('finder-birth-message').count(), 0);
  ok(`birth details saved: star picked for them (${chart.nakshatra.name}, index ${chart.nakshatra.index}, same as My Dasha) and next 3 dates shown`);
  await p.screenshot({ path: 'artifacts/finder-ui/birth-star.png', fullPage: true });
  assert.deepEqual(errs, []); await ctx.close();
}
// 3. All six languages at 320px (and desktop): no sideways scroll, native script, My Birth Star works
const SCRIPT = { hi: /[\u0900-\u097F]/, ta: /[\u0B80-\u0BFF]/, te: /[\u0C00-\u0C7F]/, kn: /[\u0C80-\u0CFF]/, ml: /[\u0D00-\u0D7F]/ };
for (const lang of ['en', 'hi', 'ta', 'te', 'kn', 'ml']) for (const vp of [{ width: 320, height: 700 }, { width: 1280, height: 900 }]) {
  const { p, errs, ctx } = await open(lang, vp); await saveBirth(p, { date: '1990-01-09', time: '10:30', timeKnown: true, place });
  await p.getByTestId('finder-mystar').click(); await p.getByTestId('finder-birth-star').waitFor(); await p.getByTestId('finder-month').selectOption('next12'); await settle(p);
  if (SCRIPT[lang]) { const f = await p.getByTestId('finder').innerText(); assert.match(f, SCRIPT[lang]); assert.match(await p.getByTestId('finder-birth-star').innerText(), SCRIPT[lang]); }
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${lang} ${vp.width}px: sideways scroll`);
  assert.ok(await p.getByTestId('finder').evaluate((el) => el.scrollWidth <= el.clientWidth + 1), `${lang} ${vp.width}px: finder wider than itself`);
  if (vp.width === 320) await p.screenshot({ path: `artifacts/finder-ui/${lang}-320.png`, fullPage: true });
  assert.deepEqual(errs, [], lang + ' errors'); await ctx.close();
}
ok('six languages x 320px and desktop: native script, no sideways scrolling, My Birth Star and Next 12 months work, no console errors');
await browser.close(); console.log(`\n${n} groups passed`);
