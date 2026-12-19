// Role / access test against the LOCAL MOCK server only (seeded accounts in src/mock/seed.js).
//   npm run dev:mock -- --port 5199   then   node scripts/test-e2e-roles.mjs
import { mkdirSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'file:///C:/Users/sresq/AppData/Local/npm-cache/_npx/420ff84f11983ee5/node_modules/playwright/index.mjs');
const BASE = process.env.BASE_URL || 'http://localhost:5199';
if (!['localhost', '127.0.0.1'].includes(new URL(BASE).hostname)) throw new Error('Local mock server only.');
mkdirSync('artifacts/e2e', { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || 'C:/Users/sresq/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe' });
const out = []; const rec = (who, what, ok, d = '') => { out.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} [${who}] ${what}${ok ? '' : ' :: ' + String(d).slice(0, 200)}`); };
const ACC = { new: 'mock-new|newuser@namevibes.test', unpaid: 'mock-unpaid|unpaid@namevibes.test', individual: 'mock-individual|individual@namevibes.test', family: 'mock-family|family@namevibes.test', admin: 'mock-admin|admin@namevibes.test', accounts: 'mock-accounts|accounts@namevibes.test', ambassador: 'mock-ambassador|ambassador@namevibes.test', pending: 'mock-pending|pending@namevibes.test' };

async function as(who, fn, vp = { width: 1280, height: 900 }) {
  const [uid, email] = ACC[who].split('|');
  const ctx = await browser.newContext({ viewport: vp }); const p = await ctx.newPage(); const errs = [];
  p.on('dialog', d => d.accept().catch(() => {}));
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(([u, e, n]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('nv_mock_session', JSON.stringify({ uid: u, email: e, displayName: n })); } }, [uid, email, who]);
  const go = async (path) => { await p.goto(BASE + path); await p.waitForTimeout(700); await p.waitForFunction(() => !/(^|\n)Loading\.\.\.(\n|$)/.test(document.body.innerText), null, { timeout: 10000 }).catch(() => {}); return p.locator('body').innerText(); };
  const chk = async (what, f) => { try { const r = await f(); rec(who, what, r === undefined || r === true, r); } catch (e) { rec(who, what, false, e.message.split('\n')[0]); } };
  await fn({ p, go, chk, errs }); 
  rec(who, 'no console/page errors', errs.length === 0, [...new Set(errs)].slice(0, 2).join(' | '));
  await ctx.close();
}
const sane = t => !/Cannot read|NaN|undefined|\[object Object\]|Invalid Date/.test(t);
const overflow = async p => (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) || 'horizontal overflow';

await as('new', async ({ p, go, chk }) => {
  await chk('redirected to profile form from dashboard', async () => { await go('/dashboard'); return /profile-complete/.test(p.url()) || p.url(); });
  await chk('pricing needs a profile first', async () => { await go('/pricing'); return /profile-complete/.test(p.url()) || p.url(); });
  await chk('/diary blocked', async () => { await go('/diary'); return !/What happened today/.test(await p.locator('body').innerText()); });
});
await as('unpaid', async ({ p, go, chk }) => {
  for (const r of ['/analyze', '/family', '/diary', '/hora-muhurat', '/numerology-calculator', '/zodiac-syllables', '/element-insights'])
    await chk(`${r} sends unpaid user to pricing`, async () => { await go(r); return /pricing/.test(p.url()) || p.url(); });
  await chk('dashboard loads without crash', async () => sane(await go('/dashboard')));
  await chk('profile & settings open with no payment prompt', async () => { const t = await go('/profile'); const s = await go('/settings'); return (/My Profile/.test(t) && !/Complete Payment/.test(t) && /Account Settings/.test(s)) || 'bad'; });
  await chk('merch hidden from normal user path still safe', async () => sane(await go('/merch')));
});
await as('individual', async ({ p, go, chk }) => {
  await chk('analyze open', async () => /Analyze Name/.test(await go('/analyze')));
  await chk('family page is not open on individual plan', async () => { await go('/family'); return !/Analyze All Names/.test(await p.locator('body').innerText()) || 'family form visible on individual plan'; });
  await chk('individual result has no PDF button', async () => { await go('/analyze'); await p.getByPlaceholder('e.g., Rahul').fill('Indira'); await p.getByRole('button', { name: 'Analyze Chemistry' }).click(); await p.waitForTimeout(1000); return !(await p.getByRole('button', { name: /Download Poster PDF/ }).count()) || 'PDF button shown'; });
  await chk('saved seeded analysis opens', async () => { await go('/dashboard'); await p.locator('div.space-y-3 > button').first().click(); await p.waitForTimeout(800); return sane(await p.locator('body').innerText()); });
  await chk('diary opens', async () => /What happened today/.test(await go('/diary')));
});
await as('family', async ({ p, go, chk }) => {
  await chk('family form open', async () => /Analyze All Names/.test(await go('/family')));
  await chk('PDF button present on single analysis', async () => { await go('/analyze'); await p.getByPlaceholder('e.g., Rahul').fill('Farah'); await p.getByRole('button', { name: 'Analyze Chemistry' }).click(); await p.waitForTimeout(1000); return (await p.getByRole('button', { name: /Download Poster PDF/ }).count()) > 0 || 'no PDF'; });
  await chk('PNG poster prepares and PDF downloads', async () => { const d = p.waitForEvent('download', { timeout: 15000 }); await p.getByRole('button', { name: /Download Poster PDF/ }).click(); const dl = await d; return (await dl.failure()) === null || 'download failed'; });
  await chk('Save & Share poster prepares an image', async () => { await p.getByRole('button', { name: /Save & Share Poster/ }).click(); await p.waitForTimeout(2500); return /Save Image/.test(await p.locator('body').innerText()) || 'no Save Image'; });
});
await as('admin', async ({ p, go, chk }) => {
  await chk('admin panel opens', async () => { const t = await go('/admin'); return (sane(t) && /Admin|Dashboard|Payments|Ambassadors/i.test(t)) || t.slice(0, 120); });
  await chk('every admin sidebar/tab button opens without error', async () => {
    const btns = await p.locator('aside button, nav button, [role=tab]').allInnerTexts(); const seen = [];
    for (const label of [...new Set(btns.map(b => b.trim()).filter(Boolean))].slice(0, 40)) { if (/sign out|logout/i.test(label)) continue; await p.getByRole('button', { name: label, exact: true }).first().click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(250); const t = await p.locator('body').innerText(); if (!sane(t)) return 'bad text after opening ' + label; seen.push(label); }
    return seen.length > 3 || 'only ' + seen.length + ' tabs';
  });
  await chk('country pricing lists India & USA', async () => { const t = await go('/admin'); await p.getByText(/Country Pricing|Countries/i).first().click().catch(() => {}); await p.waitForTimeout(500); const b = await p.locator('body').innerText(); return (/India/.test(b) && /United States/.test(b)) || 'countries missing'; });
  await chk('/accounts opens for super admin', async () => sane(await go('/accounts')));
  await chk('admin merch opens', async () => sane(await go('/admin/merch')));
});
await as('accounts', async ({ p, go, chk }) => {
  await chk('accounts dashboard shows payments', async () => { const t = await go('/accounts'); return (sane(t) && /Payment|Revenue|Commission/i.test(t)) || t.slice(0, 120); });
  await chk('accounts-only user cannot use country pricing admin tools', async () => { const t = await go('/admin'); return !/Invite ambassador/i.test(t) || 'invite tool visible to accounts-only admin'; });
});
await as('ambassador', async ({ p, go, chk }) => {
  await chk('ambassador area opens, shows referral code', async () => { const t = await go('/ambassador'); return (/IN KL 00001|IN\d{6}|referral/i.test(t) && sane(t)) || t.slice(0, 150); });
  await chk('My Followers lists a member and commission maths', async () => { await go('/ambassador?tab=followers'); await p.waitForTimeout(800); const t = await p.locator('body').innerText(); return (/Karthik|followers|Commission/i.test(t) && sane(t)) || t.slice(0, 150); });
  await chk('Register tab shows saved profile', async () => { await go('/ambassador?tab=register'); return sane(await p.locator('body').innerText()); });
  await chk('ambassador cannot open admin', async () => { const t = await go('/admin'); return !/Invite ambassador/i.test(t) || 'admin visible'; });
});
await as('pending', async ({ p, go, chk }) => {
  await chk('pending applicant is told they are not invited', async () => { const t = await go('/ambassador'); return !/Your Followers|Home content/i.test(t) || 'ambassador area visible'; });
});
// signed-out visitor
{ const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  for (const r of ['/', '/login', '/learn-more', '/clear-cache', '/no-such-page']) { try { await p.goto(BASE + r); await p.waitForTimeout(800); const t = await p.locator('body').innerText(); rec('visitor', `${r} renders, no overflow`, sane(t) && t.length > 30 && (await overflow(p)) === true, t.slice(0, 80)); } catch (e) { rec('visitor', r, false, e.message); } }
  for (const r of ['/dashboard', '/analyze', '/diary', '/profile', '/admin', '/accounts', '/merch']) { await p.goto(BASE + r); await p.waitForTimeout(700); const t = await p.locator('body').innerText(); rec('visitor', `${r} is protected`, !/Analyses Used|What happened today|Welcome,/.test(t), p.url()); }
  rec('visitor', 'no page errors', errs.length === 0, errs.join('|')); await ctx.close(); }
await browser.close();
const bad = out.filter(x => !x).length; console.log(`\n${out.length - bad}/${out.length} role checks passed`); process.exit(bad ? 1 : 0);
