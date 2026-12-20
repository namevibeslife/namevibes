// Browser test (mock build or dev:mock only) for early renewal, the no-end-date rule and the Settings wording.
//   BASE_URL=http://localhost:5300 node scripts/test-renewal-ui.mjs
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'file:///C:/Users/sresq/AppData/Local/npm-cache/_npx/420ff84f11983ee5/node_modules/playwright/index.mjs');
const BASE = process.env.BASE_URL || 'http://localhost:5300';
if (!['localhost', '127.0.0.1'].includes(new URL(BASE).hostname)) throw new Error('Local mock build only.');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || 'C:/Users/sresq/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe' });
const DAY = 864e5;
const year = (ms) => { const d = new Date(ms); d.setFullYear(d.getFullYear() + 1); return d.getTime(); };
const fmt = (ms) => new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms));
let n = 0; const ok = (m) => { n++; console.log('ok  ', m); };

async function userWith(plan, lang = 'en') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage(); const errs = [];
  p.on('dialog', (d) => d.accept().catch(() => {})); p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(([l]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('nv_mock_session', JSON.stringify({ uid: 'mock-new', email: 'newuser@namevibes.test', displayName: 'New User' })); localStorage.setItem('nv_lang', l); } }, [lang]);
  await p.goto(BASE + '/profile-complete'); await p.getByPlaceholder(/./).first().waitFor();
  await p.locator('input[type=text]').first().fill('Renewal Tester'); await p.locator('input[type=date]').fill('1990-05-05'); await p.locator('select').nth(1).selectOption('female');
  await p.locator('input[type=text]').nth(1).fill('India'); await p.getByText('India', { exact: true }).first().click();
  await p.locator('input[type=text]').nth(2).fill('Tamil'); await p.waitForTimeout(300); await p.getByText('Tamil Nadu', { exact: true }).first().click();
  await p.locator('button[type=submit]').first().click(); await p.waitForURL(/pricing/, { timeout: 10000 });
  // The app may still be saving the profile; make sure the test plan really sticks before going on.
  await p.waitForTimeout(1500);
  for (let attempt = 1; ; attempt++) {
    await p.evaluate((plan) => { const db = JSON.parse(localStorage.getItem('nv_mock_db')); Object.assign(db['users/mock-new'], plan); localStorage.setItem('nv_mock_db', JSON.stringify(db)); localStorage.removeItem('nv_profile_mock-new'); }, plan);
    await p.reload(); await p.waitForTimeout(1500);
    const stuck = await p.evaluate((plan) => { const u = JSON.parse(localStorage.getItem('nv_mock_db'))['users/mock-new']; return Object.keys(plan).every((k) => JSON.stringify(u[k]) === JSON.stringify(plan[k])); }, plan);
    if (stuck) { if (attempt > 1) console.log('   (test setup re-applied the plan ' + (attempt - 1) + 'x)'); break; }
    if (attempt === 3) throw new Error('test setup: plan fields did not stick');
  }
  return { p, ctx, errs };
}
async function pay(p) {
  await p.goto(BASE + '/pricing'); await p.getByRole('button', { name: /Get the Annual Plan/ }).click(); await p.waitForURL(/payment/);
  await p.getByText('Mock mode: no real payment gateway is used.').waitFor({ timeout: 10000 });
  await p.getByRole('button', { name: /Simulate successful payment/ }).click();
  const shown = await p.getByTestId('paid-until').innerText({ timeout: 10000 });
  await p.waitForURL(/dashboard/, { timeout: 10000 }); await p.getByText(/Analyses Used/).first().waitFor({ timeout: 10000 });
  const stored = await p.evaluate(() => { const u = JSON.parse(localStorage.getItem('nv_mock_db'))['users/mock-new']; return { e: u.planExpiry?.__ts, r: u.renewalDate?.__ts }; });
  assert.equal(stored.e, stored.r, 'planExpiry and renewalDate must be equal');
  return { shown, stored: stored.e, dashboard: await p.locator('body').innerText() };
}

{ // active with 3 months left
  const end = Date.now() + 91 * DAY; const { p, ctx, errs } = await userWith({ planType: 'family', planActive: true, planExpiry: { __ts: end }, renewalDate: { __ts: end } });
  const r = await pay(p); assert.equal(r.stored, year(end)); assert.equal(r.shown, `Active until ${fmt(year(end))}`); assert.ok(r.dashboard.includes(`Active until ${fmt(year(end))}`));
  ok(`active with 3 months left (ends ${fmt(end)}): success screen says "${r.shown}"; dashboard agrees`); assert.deepEqual(errs, []); await ctx.close();
}
{ // expired
  const end = Date.now() - 10 * DAY; const { p, ctx } = await userWith({ planType: 'family', planActive: true, planExpiry: { __ts: end }, renewalDate: { __ts: end } });
  const before = Date.now(); const r = await pay(p); assert.ok(r.stored >= year(before) - 1000 && r.stored <= year(Date.now()) + 1000); assert.equal(r.shown, `Active until ${fmt(year(before))}`);
  ok(`expired (ended ${fmt(end)}): one year from today, success screen says "${r.shown}"`); await ctx.close();
}
{ // first purchase, then a second payment in a row
  const { p, ctx } = await userWith({});
  const before = Date.now(); const first = await pay(p); assert.ok(Math.abs(first.stored - year(before)) < 60000);
  const second = await pay(p); assert.equal(second.stored, year(first.stored)); assert.equal(second.shown, `Active until ${fmt(year(first.stored))}`);
  ok(`first purchase: "${first.shown}"; second payment in a row: "${second.shown}" (one more year on top)`); await ctx.close();
}
{ // planActive true but no end date
  const { p, ctx } = await userWith({ planType: 'family', planActive: true });
  for (const r of ['/analyze', '/diary', '/hora-muhurat']) { await p.goto(BASE + r); await p.waitForTimeout(800); assert.match(p.url(), /pricing/, r + ' should be locked'); }
  await p.goto(BASE + '/dashboard'); await p.waitForTimeout(800); assert.ok(!/Active until/.test(await p.locator('body').innerText()));
  ok('planActive true but no end date: paid pages locked (sent to pricing), dashboard does not say active'); await ctx.close();
}
{ // Settings wording, all six languages
  const want = { en: /this device only/, hi: /केवल इसी डिवाइस/, ta: /இந்தச் சாதனத்திலிருந்து மட்டும்/, te: /ఈ పరికరం నుండి మాత్రమే/, kn: /ಈ ಸಾಧನದಿಂದ ಮಾತ್ರ/, ml: /ഈ ഉപകരണത്തിൽ നിന്ന് മാത്രം/ };
  const old = /all devices|सभी डिवाइस|எல்லாச் சாதனங்களிலிருந்தும்|అన్ని పరికరాల|ಎಲ್ಲ ಸಾಧನಗಳಿಂದ|എല്ലാ ഉപകരണങ്ങളിൽ/;
  for (const [lang, re] of Object.entries(want)) {
    const ctx = await browser.newContext(); const p = await ctx.newPage();
    await p.addInitScript(([l]) => { localStorage.setItem('nv_mock_session', JSON.stringify({ uid: 'mock-family', email: 'family@namevibes.test', displayName: 'F' })); localStorage.setItem('nv_lang', l); }, [lang]);
    await p.goto(BASE + '/settings'); await p.waitForTimeout(1200); const t = await p.locator('body').innerText();
    assert.match(t, re, lang + ': new wording missing'); assert.doesNotMatch(t, old, lang + ': old "all devices" wording still shown'); await ctx.close();
  }
  ok('Settings: "signs out this device only" in all six languages; no "all devices" text left');
}
await browser.close(); console.log(`\n${n} groups passed`);
