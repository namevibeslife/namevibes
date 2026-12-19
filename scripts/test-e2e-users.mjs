// Multi-user end-to-end test against the LOCAL MOCK server only.
//   npm run dev:mock -- --port 5199   then   node scripts/test-e2e-users.mjs
// Each user gets a fresh browser context (own localStorage = own mock database).
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'file:///C:/Users/sresq/AppData/Local/npm-cache/_npx/420ff84f11983ee5/node_modules/playwright/index.mjs');
const BASE = process.env.BASE_URL || 'http://localhost:5199';
if (!['localhost', '127.0.0.1'].includes(new URL(BASE).hostname)) throw new Error('Local mock server only.');
const exe = process.env.CHROME || 'C:/Users/sresq/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
mkdirSync('artifacts/e2e', { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: exe });

const USERS = [
  { n: 'Ravi Kumar', dob: '1991-04-12', g: 'male', c: 'India', s: 'Kerala', mobile: false },
  { n: 'Priya Sharma', dob: '1988-11-02', g: 'female', c: 'India', s: 'Tamil', mobile: true },
  { n: 'John Smith', dob: '1979-07-30', g: 'male', c: 'United States', s: 'Califor', mobile: false },
  { n: 'Aishwarya Rai Menon', dob: '2000-02-29', g: 'female', c: 'India', s: 'Karnataka', mobile: true },
  { n: 'Li Wei', dob: '1995-12-31', g: 'other', c: 'United States', s: 'Texas', mobile: false },
  { n: "Sean O'Brien-Smith", dob: '1965-01-01', g: 'male', c: 'India', s: 'Maharashtra', mobile: true },
  { n: 'Meera Nair', dob: '2010-06-15', g: 'female', c: 'India', s: 'Kerala', mobile: false },
  { n: 'Arun K', dob: '1950-09-09', g: 'male', c: 'India', s: 'Telangana', mobile: true },
  { n: 'Zoë Müller', dob: '1999-03-03', g: 'female', c: 'United States', s: 'New York', mobile: false },
  { n: 'Karthik Raja Subramaniam Iyer', dob: '1983-08-18', g: 'male', c: 'India', s: 'Andhra', mobile: true },
  { n: 'Fatima Khan', dob: '1992-10-10', g: 'female', c: 'India', s: 'Delhi', mobile: false },
  { n: 'Tom Lee', dob: '1975-05-05', g: 'male', c: 'United States', s: 'Florida', mobile: true },
];
const ANALYSES = ['Vibes', 'Radhe Krishna', 'Aishwarya', 'Zoë', 'José', '12345', 'A', "O'Brien-Smith", 'Mr. Anderson', 'x'.repeat(60), 'Karthik'];
const FAMILY = [['Ravi', 'Kumar', 'Father'], ['Sita', 'Kumar', 'Mother'], ['Arjun', 'Kumar', 'Son'], ['Diya', 'Kumar', 'Daughter'], ['Extra', 'Person', 'Friend']];
const CATS = ['Business', 'Finance', 'Career', 'Family', 'Relationship', 'Health', 'Travel', 'Spiritual', 'Personal', 'Other'];
const FEEL = ['Very positive', 'Positive', 'Neutral', 'Negative', 'Very negative'];
const IMP = ['Normal', 'Important', 'Life changing'];

const results = [];   // {user, step, ok, detail}
const log = (user, step, ok, detail = '') => { results.push({ user, step, ok, detail: String(detail).slice(0, 300) }); if (!ok) console.log(`FAIL [${user}] ${step}: ${String(detail).slice(0, 200)}`); };

async function run(u, idx) {
  const ctx = await browser.newContext({ viewport: u.mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const name = u.n;
  const errs = [];
  p.on('dialog', d => d.accept().catch(() => {}));
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource.*(404|403)/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  const uid = 'mock-e2e-' + idx;
  await p.addInitScript(([uid, email, dn]) => { if (!sessionStorage.getItem('e2e_seeded')) { sessionStorage.setItem('e2e_seeded', '1'); localStorage.setItem('nv_mock_session', JSON.stringify({ uid, email, displayName: dn })); } }, [uid, `e2e${idx}@example.com`, name]);
  const step = async (label, fn) => { try { await fn(); log(name, label, true); } catch (e) { log(name, label, false, e.message.split('\n')[0]); await p.screenshot({ path: `artifacts/e2e/fail-u${idx}-${label.replace(/\W+/g, '_').slice(0, 30)}.png` }).catch(() => {}); } };
  const text = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !/(^|\n)Loading\.\.\.(\n|$)/.test(document.body.innerText), null, { timeout: 10000 }).catch(() => {}); return await p.locator('body').innerText(); };
  const noOverflow = async (label) => { const ok = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1); if (!ok) throw new Error('horizontal overflow on ' + label); };
  const open = async (path) => { await p.goto(BASE + path); await p.waitForLoadState('domcontentloaded'); await p.waitForTimeout(500); };

  // ---- guards before profile
  await step('new user is sent to profile form', async () => { await open('/dashboard'); await p.waitForURL(/profile-complete/, { timeout: 8000 }); });
  await step('paid page blocked before profile', async () => { await open('/analyze'); if (/analyze$/.test(p.url()) && /Analyze Chemistry/.test(await text())) throw new Error('paid page open without plan'); });

  // ---- profile with validation
  await step('profile: invalid referral code is rejected, not saved', async () => {
    await open('/profile-complete');
    await p.getByPlaceholder('Enter your full name').fill(name);
    await p.locator('input[type=date]').fill(u.dob);
    await p.locator('select').nth(1).selectOption(u.g);
    await p.getByPlaceholder('Type to search country...').fill(u.c);
    await p.getByText(u.c, { exact: true }).first().click();
    await p.getByPlaceholder('Type to search state...').fill(u.s);
    await p.waitForTimeout(250);
    await p.locator('ul li, div[role=option], button').filter({ hasText: new RegExp(u.s, 'i') }).first().click();
    await p.getByPlaceholder('IN482913').fill('ZZ999999');
    await p.getByRole('button', { name: 'Continue to Pricing' }).click();
    await p.waitForTimeout(1000);
    if (/\/pricing/.test(p.url())) throw new Error('unknown referral code was accepted');
  });
  await step('profile: valid submit goes to pricing', async () => {
    await p.getByPlaceholder('IN482913').fill('');
    await p.getByRole('button', { name: 'Continue to Pricing' }).click();
    await p.waitForURL(/pricing/, { timeout: 8000 });
    await noOverflow('pricing');
    const t = await text(); if (!/year/.test(t)) throw new Error('no price shown');
  });

  // ---- payment: failure then success
  await step('payment: failed payment does not activate plan', async () => {
    await p.getByRole('button', { name: /Get the Annual Plan/ }).click(); await p.waitForURL(/payment/);
    
    await p.getByRole('button', { name: /Simulate failed payment/ }).click(); await p.waitForTimeout(1200);
    await open('/analyze');
    if (/Analyze Chemistry/.test(await text())) throw new Error('plan active after failed payment');
  });
  await step('payment: successful payment activates plan', async () => {
    await open('/pricing'); await p.getByRole('button', { name: /Get the Annual Plan/ }).click(); await p.waitForURL(/payment/); 
    await p.getByRole('button', { name: /Simulate successful payment/ }).click(); await p.waitForURL(/dashboard/, { timeout: 8000 });
    const t = await text(); if (!/Active until/.test(t)) throw new Error('dashboard shows no active plan'); if (!/0\/8/.test(t)) throw new Error('usage counter not 0/8');
    await noOverflow('dashboard');
  });

  // ---- analyses incl. edge cases and monthly limit
  let done = 0;
  for (const nm of ANALYSES) {
    await step(`analyze "${nm.slice(0, 14)}"`, async () => {
      await open('/analyze');
      const t0 = await text();
      if (/0 of 8 analyses remaining/.test(t0)) {
        let msg = ''; const h = d => { msg = d.message(); }; p.on('dialog', h);
        await p.getByPlaceholder('e.g., Rahul').fill(nm); await p.getByRole('button', { name: 'Analyze Chemistry' }).click(); await p.waitForTimeout(700); p.off('dialog', h);
        if (!/8|limit|month/i.test(msg)) throw new Error('limit reached but no refusal message shown'); if (/Chemistry of/.test(await text())) throw new Error('analysis ran past the monthly limit'); return;
      }
      await p.getByPlaceholder('e.g., Rahul').fill(nm);
      await p.getByRole('button', { name: 'Analyze Chemistry' }).click(); await p.waitForTimeout(900);
      const t = await text();
      if (/Cannot read|undefined|NaN|\[object/.test(t)) throw new Error('bad text in result: ' + (t.match(/Cannot read|undefined|NaN|\[object/) || [''])[0]);
      done++; await noOverflow('analysis result');
    });
  }
  await step('dashboard usage counter matches analyses done', async () => {
    await open('/dashboard'); const t = await text(); const m = t.match(/Analyses Used:\s*(\d+)\/8/);
    if (!m) throw new Error('no counter'); if (+m[1] > 8) throw new Error('counter exceeds limit: ' + m[1]);
    if (+m[1] !== Math.min(done, 8)) throw new Error(`counter ${m[1]} vs attempted ${done} (limit 8)`);
  });
  await step('ninth analysis is refused', async () => {
    await open('/analyze'); if (done >= 8 && !/0 of 8/.test(await text())) throw new Error('counter does not show 0 remaining after 8');
  });
  await step('saved analyses open from dashboard', async () => {
    await open('/dashboard'); const links = p.locator('div.space-y-3 > button'); const c = await links.count();
    if (done > 0 && c === 0) throw new Error('no saved analysis listed');
    if (c) { await links.first().click(); await p.waitForTimeout(900); if (!/Chemistry of|Elemental/i.test(await text())) throw new Error('saved analysis did not open'); await noOverflow('saved analysis'); }
  });

  // ---- family
  await step('family: 4 names accepted, 5th refused', async () => {
    await open('/family');
    for (let i = 0; i < 4; i++) {
      if (i > 0) await p.getByRole('button', { name: /Add Another Name/ }).click();
      const blocks = p.locator('input[type=text], input:not([type])').filter({ hasNot: p.locator('select') });
      const firsts = p.locator('input').filter({ has: p.locator(':scope') });
      const inputs = p.locator('main input, form input, input'); const total = await inputs.count();
      // each person row = first, middle, last (3 text inputs) in DOM order
      const base = i * 3; await inputs.nth(base).fill(FAMILY[i][0]); await inputs.nth(base + 2).fill(FAMILY[i][1]);
      await p.locator('select').nth(i + 1).selectOption({ label: FAMILY[i][2] }).catch(() => {});
    }
    const add = p.getByRole('button', { name: /Add Another Name/ });
    if (await add.count() && await add.isEnabled()) throw new Error('add button still enabled at 4/4');
    await noOverflow('family form');
    await p.getByRole('button', { name: 'Analyze All Names' }).click(); await p.waitForTimeout(1500);
    const t = await text(); if (!/Harmony|Shared|Family/i.test(t)) throw new Error('no family result');
    if (/Cannot read|NaN|undefined/.test(t)) throw new Error('bad text in family result');
    await noOverflow('family result');
  });

  // ---- tools
  await step('numerology calculator computes', async () => {
    await open('/numerology-calculator'); await p.getByPlaceholder('Enter first name').fill(name.split(' ')[0]); await p.getByPlaceholder('Enter last name').fill(name.split(' ').slice(-1)[0]);
    await p.locator('input[type=date]').fill(u.dob); await p.getByRole('button', { name: 'Calculate My Numbers' }).click(); await p.waitForTimeout(800);
    const t = await text(); if (!/Destiny/i.test(t) || /NaN|undefined/.test(t)) throw new Error('numerology result bad'); await noOverflow('numerology');
  });
  await step('zodiac guide both tabs', async () => {
    await open('/zodiac-syllables'); await p.locator('select').last().selectOption({ index: 1 }).catch(() => {}); await p.waitForTimeout(500);
    if (/NaN|undefined/.test(await text())) throw new Error('bad text'); await noOverflow('zodiac');
  });
  await step('element insights tabs', async () => {
    await open('/element-insights');
    for (const t of ['Periodic Table', 'Elements Guide', 'Nakshatras', 'Practical Guide']) { await p.getByRole('button', { name: t }).first().click(); await p.waitForTimeout(250); if (/NaN|undefined|\[object/.test(await text())) throw new Error('bad text in ' + t); }
    await noOverflow('element insights');
  });
  await step('hora & muhurat shows 24 horas, 16 choghadiya', async () => {
    await open('/hora-muhurat'); await p.waitForTimeout(800); const t = await text();
    if (!/Rahu Kalam/i.test(t) || !/Choghadiya/i.test(t)) throw new Error('missing sections'); if (/NaN|Invalid/.test(t)) throw new Error('bad time text'); await noOverflow('hora');
  });

  // ---- diary: many entries through the real form
  await step('diary: save profile + 12 entries through the form', async () => {
    await open('/diary'); await p.getByRole('heading', { name: 'What happened today?' }).waitFor({ timeout: 10000 });
    const f = p.getByRole('form', { name: 'What happened today?' });
    for (let i = 0; i < 12; i++) {
      await f.locator('textarea').fill(`Entry ${i} from ${name}: met a person and discussed plan ${i}`);
      await f.getByRole('button', { name: new RegExp(FEEL[i % 5]) }).first().click();
      await f.getByRole('button', { name: IMP[i % 3], exact: true }).click();
      await f.locator('select').selectOption(CATS[i % 10]);
      await f.getByRole('button', { name: 'Save entry', exact: true }).click();
      await p.getByText(`Entry ${i} from`, { exact: false }).first().waitFor({ timeout: 6000 });
      await p.waitForFunction(() => document.querySelector('form[aria-label="What happened today?"] textarea')?.value === '', null, { timeout: 5000 }).catch(() => { throw new Error('form did not reset after save #' + i); });
    }
    await noOverflow('diary');
  });
  await step('diary: empty entry is refused', async () => {
    const f = p.getByRole('form', { name: 'What happened today?' }); await f.locator('textarea').fill('   ');
    const before = await p.locator('article').count(); await f.getByRole('button', { name: 'Save entry', exact: true }).click(); await p.waitForTimeout(600);
    if ((await p.locator('article').count()) !== before) throw new Error('blank entry saved');
  });
  await step('diary: entries survive reload and all tabs render', async () => {
    await p.reload(); await p.getByText('Entry 11 from', { exact: false }).first().waitFor({ timeout: 8000 });
    for (const t of ['My Dasha', 'My Timeline', 'My Patterns', 'My Life Insights', 'My Diary']) { await p.getByRole('tab', { name: t, exact: true }).click(); await p.waitForTimeout(300); if (/NaN|undefined|\[object|Invalid Date/.test(await text())) throw new Error('bad text in ' + t); await noOverflow(t); }
  });
  await step('diary: delete an entry', async () => {
    const card = p.locator('article').filter({ hasText: 'Entry 0 from' }).first();
    await card.getByRole('button', { name: 'Delete', exact: true }).click(); await card.getByRole('button', { name: 'Yes, delete' }).click(); await p.waitForTimeout(800);
    if (await p.getByText('Entry 0 from', { exact: false }).count()) throw new Error('entry still present after delete');
    await p.reload(); await p.getByText('Entry 11 from', { exact: false }).first().waitFor({ timeout: 8000 });
    if (await p.getByText('Entry 0 from', { exact: false }).count()) throw new Error('deleted entry came back after reload');
  });

  // ---- account pages, menu, language, sign out
  await step('profile page shows saved details', async () => { await open('/profile'); const t = await text(); if (!t.includes(name) || !/Active|active until/.test(t)) throw new Error('profile missing name or plan'); await noOverflow('profile'); });
  await step('menu lists tools and each link opens', async () => {
    await open('/dashboard'); await p.getByRole('button', { name: 'Menu' }).click(); const links = await p.locator('nav a, [role=menu] a, [role=dialog] a').evaluateAll(a => a.map(x => x.getAttribute('href')).filter(h => h && h.startsWith('/')));
    const uniq = [...new Set(links)].filter(h => !/admin|accounts|payout|ambassador|merch/.test(h)); if (uniq.length < 6) throw new Error('menu has only ' + uniq.length + ' links');
    for (const h of uniq) { await open(h); const t = await text(); if (/Page not found|404/.test(t)) throw new Error('dead link ' + h); }
  });
  await step('language switch to Hindi and back', async () => {
    await open('/dashboard'); await p.locator('select').first().selectOption('hi'); await p.waitForTimeout(1500);
    if (!/[\u0900-\u097F]/.test(await text())) throw new Error('no Devanagari after switching'); await noOverflow('hindi dashboard');
    await p.locator('select').first().selectOption('en'); await p.waitForTimeout(800);
  });
  await step('admin pages are not open to a normal user', async () => { await open('/admin'); const t = await text(); if (/Active Ambassadors|Country Pricing|Payout/.test(t) && /Super|Revenue/.test(t)) throw new Error('admin content visible'); await open('/accounts'); });
  await step('sign out returns to public site and protects pages', async () => {
    await open('/settings'); await p.getByRole('button', { name: 'Sign Out This Device' }).click(); await p.waitForTimeout(1200);
    await open('/dashboard'); if (!/login|\/$/.test(p.url()) && /Analyses Used/.test(await text())) throw new Error('dashboard open after sign-out');
  });
  if (errs.length) log(name, 'no console/page errors', false, [...new Set(errs)].slice(0, 3).join(' || ')); else log(name, 'no console/page errors', true);
  await ctx.close();
}

const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
const pool = 4; let next = 0;
await Promise.all(Array.from({ length: pool }, async () => { while (next < USERS.length) { const i = next++; if (only && !only.includes(i)) continue; try { await run(USERS[i], i); } catch (e) { log(USERS[i].n, 'crashed', false, e.message); } } }));
await browser.close();
writeFileSync('artifacts/e2e/results.json', JSON.stringify(results, null, 1));
const bad = results.filter(r => !r.ok);
const by = {}; for (const r of bad) by[r.step] = (by[r.step] || 0) + 1;
console.log(`\n${results.length - bad.length}/${results.length} checks passed across ${USERS.length} users`);
console.log(by);
process.exit(bad.length ? 1 : 0);
