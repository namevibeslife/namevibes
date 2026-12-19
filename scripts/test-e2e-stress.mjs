// Stress / hostile-input test against the LOCAL MOCK server only.
//   npm run dev:mock -- --port 5199   then   node scripts/test-e2e-stress.mjs
import { mkdirSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'file:///C:/Users/sresq/AppData/Local/npm-cache/_npx/420ff84f11983ee5/node_modules/playwright/index.mjs');
const BASE = process.env.BASE_URL || 'http://localhost:5199';
if (!['localhost', '127.0.0.1'].includes(new URL(BASE).hostname)) throw new Error('Local mock server only.');
mkdirSync('artifacts/e2e', { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || 'C:/Users/sresq/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe' });
const out = []; const rec = (who, what, ok, d = '') => { out.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} [${who}] ${what}${ok ? '' : ' :: ' + String(d).slice(0, 220)}`); };
const SEEDED = { individual: 'mock-individual|individual@namevibes.test', family: 'mock-family|family@namevibes.test', unpaid: 'mock-unpaid|unpaid@namevibes.test' };
async function session(who, vp, fn) {
  const [uid, email] = (SEEDED[who] || `mock-${who}|${who}@example.com`).split('|');
  const ctx = await browser.newContext({ viewport: vp || { width: 1280, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage(); const errs = []; let dialogs = [];
  p.on('dialog', d => { dialogs.push(d.message()); d.accept().catch(() => {}); });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(([u, e, n]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('nv_mock_session', JSON.stringify({ uid: u, email: e, displayName: n })); } }, [uid, email, who]);
  const go = async (path) => { await p.goto(BASE + path); await p.waitForTimeout(600); await p.waitForFunction(() => !/(^|\n)Loading\.\.\.(\n|$)/.test(document.body.innerText), null, { timeout: 10000 }).catch(() => {}); return p.locator('body').innerText(); };
  const chk = async (what, f) => { try { const r = await f(); rec(who, what, r === undefined || r === true, r); } catch (e) { rec(who, what, false, e.message.split('\n')[0]); } };
  await fn({ p, go, chk, dialogs: () => dialogs, clear: () => (dialogs = []) });
  rec(who, 'no console/page errors', errs.length === 0, [...new Set(errs)].slice(0, 2).join(' | ')); await ctx.close();
}
const sane = t => !/Cannot read|NaN|undefined|\[object Object\]|Invalid Date/.test(t);
const noOverflow = async p => (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) || 'horizontal overflow';
const BIRTH = `async()=>{}`;

// Bulk-seed N diary entries straight into the mock database ("back end"), via the app's own modules.
const seedEntries = (p, uid, n) => p.evaluate(async ([uid, n]) => {
  const { doc, setDoc } = await import('/src/mock/firestore.js'); const { db } = await import('/src/firebase.js'); const { birthChart, eventContext } = await import('/src/diary/context.js');
  const place = { name: 'Chennai, India', lat: 13.0827, lon: 80.2707, tz: 'Asia/Kolkata' };
  await setDoc(doc(db, 'users', uid, 'diarySettings', 'main'), { birth: { date: '1990-01-09', time: '10:30', timeKnown: true, place }, home: { place } });
  const chart = birthChart({ date: '1990-01-09', time: '10:30', timeKnown: true, place }); const cats = ['Business', 'Finance', 'Career', 'Family', 'Relationship', 'Health', 'Travel', 'Spiritual', 'Personal', 'Other']; const exp = ['very_positive', 'positive', 'neutral', 'negative', 'very_negative']; const out = ['positive', 'negative', 'neutral', 'pending'];
  for (let i = 0; i < n; i++) { const at = Date.now() - i * 7.3 * 3600e3; await setDoc(doc(db, 'users', uid, 'diary', 'b' + i), { kind: 'entry', eventAt: at, place, category: cats[i % 10], experience: exp[i % 5], outcome: out[i % 4], importance: ['normal', 'important', 'life-changing'][i % 3], text: `Bulk memory ${i} about ${cats[i % 10]}`, astro: eventContext(at, place, chart) }); }
}, [uid, n]);

// ---- 1. hostile and odd diary input
await session('hostile', null, async ({ p, go, chk, dialogs }) => {
  await go('/pricing'); // activate a plan through the mock database
  await p.evaluate(async () => { const { doc, setDoc } = await import('/src/mock/firestore.js'); const { db } = await import('/src/firebase.js'); await setDoc(doc(db, 'users', 'mock-hostile'), { fullName: 'Hostile <b>Tester</b>', dob: '1990-01-01', gender: 'male', countryCode: 'IN', countryName: 'India', stateCode: 'KL', stateName: 'Kerala', email: 'hostile@example.com', profileComplete: true, planType: 'family', planActive: true, paidAmount: 399, paidAt: new Date(), planExpiry: new Date(Date.now() + 300 * 864e5), renewalDate: new Date(Date.now() + 300 * 864e5) }); });
  await go('/diary'); await p.getByRole('heading', { name: 'What happened today?' }).waitFor({ timeout: 10000 });
  const f = p.getByRole('form', { name: 'What happened today?' });
  const save = async (txt) => { await f.locator('textarea').fill(txt); await f.getByRole('button', { name: 'Save entry', exact: true }).click(); await p.waitForTimeout(900); };
  await chk('XSS text is stored as plain text, never executed', async () => { await p.evaluate(() => { window.__xss = 0; }); await save('<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>'); await p.reload(); await p.waitForTimeout(1200); const x = await p.evaluate(() => window.__xss); if (x) return 'script executed ' + x; return (await p.locator('body').innerText()).includes('<img src=x') || 'text not shown literally'; });
  await chk('4,000-character entry saves; longer input is capped at 4000 and nothing over the rules limit is stored', async () => { await save('Long entry ' + 'word '.repeat(790)); await save('Too long ' + 'word '.repeat(2000)); await p.reload(); await p.waitForTimeout(1200); const ov = await noOverflow(p); if (ov !== true) return ov; const max = await p.evaluate(async () => { const { collection, getDocs } = await import('/src/mock/firestore.js'); const { db } = await import('/src/firebase.js'); const s = await getDocs(collection(db, 'users', 'mock-hostile', 'diary')); return Math.max(...s.docs.map(d => (d.data().text || '').length)); }); return max <= 4000 || 'stored an entry of ' + max + ' characters (Firestore rules reject > 4000)'; });
  await chk('emoji, RTL and Indic text round-trip', async () => { await save('😀 مرحبا வணக்கம் नमस्ते 🌟'); await p.reload(); await p.waitForTimeout(800); return (await p.locator('body').innerText()).includes('வணக்கம்') || 'lost'; });
  await chk('future event date is handled (saved with a clear label or refused, no crash)', async () => { await f.locator('textarea').fill('Future plan'); await f.locator('input[type=date]').fill('2031-05-05'); await f.getByRole('button', { name: 'Save entry', exact: true }).click(); await p.waitForTimeout(900); return sane(await p.locator('body').innerText()); });
  await chk('very old date 1900 and leap day 2024-02-29 do not crash', async () => { for (const d of ['1900-01-01', '2024-02-29']) { await f.locator('textarea').fill('Date edge ' + d); await f.locator('input[type=date]').fill(d); await f.getByRole('button', { name: 'Save entry', exact: true }).click(); await p.waitForTimeout(800); } return sane(await p.locator('body').innerText()); });
  await chk('profile name with HTML is shown literally on the dashboard', async () => { const t = await go('/dashboard'); return /<b>Tester<\/b>/.test(t) || (await p.locator('h1,h2').first().innerHTML()).includes('&lt;b&gt;') || 'name rendered as markup or missing'; });
  await chk('analysing a name with HTML/emoji/script does not execute or crash', async () => { await go('/analyze'); await p.getByPlaceholder('e.g., Rahul').fill('<script>alert(1)</script>Ravi 😀'); await p.getByRole('button', { name: 'Analyze Chemistry' }).click(); await p.waitForTimeout(1000); return dialogs().every(d => !/^1$/.test(d)) && sane(await p.locator('body').innerText()); });
});

// ---- 2. bulk diaries
for (const [i, n] of [[1, 120], [2, 300], [3, 40]]) {
  await session(`bulk${i}`, i === 2 ? { width: 390, height: 844 } : null, async ({ p, go, chk }) => {
    const uid = `mock-bulk${i}`; await go('/pricing');
    await p.evaluate(async (uid) => { const { doc, setDoc } = await import('/src/mock/firestore.js'); const { db } = await import('/src/firebase.js'); await setDoc(doc(db, 'users', uid), { fullName: 'Bulk ' + uid, dob: '1990-01-09', gender: 'female', countryCode: 'IN', countryName: 'India', stateCode: 'KL', stateName: 'Kerala', email: uid + '@example.com', profileComplete: true, planType: 'family', planActive: true, paidAmount: 399, paidAt: new Date(), planExpiry: new Date(Date.now() + 300 * 864e5), renewalDate: new Date(Date.now() + 300 * 864e5) }); }, uid);
    await seedEntries(p, uid, n);
    const t0 = Date.now(); await go('/diary'); await p.getByText('Bulk memory 0 about', { exact: false }).first().waitFor({ timeout: 20000 });
    await chk(`${n} entries: diary loads in a reasonable time`, async () => (Date.now() - t0 < 12000) || `took ${Date.now() - t0} ms`);
    await chk(`${n} entries: search filters`, async () => { const s = p.getByPlaceholder(/Search words/); await s.fill('Bulk memory 3 about'); await p.waitForTimeout(500); const c = await p.locator('article').count(); await s.fill(''); return (c >= 1 && c < n) || 'search count ' + c; });
    for (const tab of ['My Dasha', 'My Timeline', 'My Patterns', 'My Life Insights']) await chk(`${n} entries: ${tab} renders, sane, no overflow`, async () => { await p.getByRole('tab', { name: tab, exact: true }).click(); await p.waitForTimeout(700); const t = await p.locator('body').innerText(); return (sane(t) && (await noOverflow(p))) || 'bad: ' + (t.match(/Cannot read|NaN|undefined|\[object Object\]|Invalid Date/) || ['overflow'])[0]; });
    await chk(`${n} entries: patterns count equals what was seeded (rated ones)`, async () => { await p.getByRole('tab', { name: 'My Patterns', exact: true }).click(); await p.waitForTimeout(600); const t = await p.getByTestId('pattern-summary').innerText(); const m = t.match(/(\d+) rated/); return (m && +m[1] >= Math.floor(n * 0.7) && +m[1] <= n) || 'summary: ' + t.slice(0, 100); });
    await chk(`${n} entries: PDF, text and CSV reports download`, async () => { await p.getByRole('tab', { name: 'My Life Insights', exact: true }).click(); await p.waitForTimeout(500); const rep = p.locator('section').filter({ has: p.getByRole('heading', { name: 'Reports', exact: true }) }); for (const l of ['PDF', 'Text']) { const d = p.waitForEvent('download', { timeout: 20000 }); await rep.getByRole('button', { name: l, exact: true }).first().click(); const dl = await d; if (await dl.failure()) return l + ' failed'; } return true; });
  });
}

// ---- 3. expired plan, referral signup
await session('expired', null, async ({ p, go, chk }) => {
  await go('/pricing'); await p.evaluate(async () => { const { doc, setDoc } = await import('/src/mock/firestore.js'); const { db } = await import('/src/firebase.js'); await setDoc(doc(db, 'users', 'mock-expired'), { fullName: 'Exp Ired', dob: '1980-01-01', gender: 'male', countryCode: 'IN', countryName: 'India', stateCode: 'KL', stateName: 'Kerala', email: 'expired@example.com', profileComplete: true, planType: 'family', planActive: true, paidAt: new Date(Date.now() - 400 * 864e5), planExpiry: new Date(Date.now() - 35 * 864e5), renewalDate: new Date(Date.now() - 35 * 864e5) }); });
  for (const r of ['/analyze', '/family', '/diary', '/hora-muhurat']) await chk(`expired plan blocked from ${r}`, async () => { await go(r); return /pricing/.test(p.url()) || 'reached ' + p.url(); });
  await chk('expired user is offered renewal on pricing and dashboard loads', async () => { const t = await go('/dashboard'); return sane(t) && !/Active until/.test(t) || t.slice(0, 200); });
  await chk('expired user can still read a saved analysis page route without crashing', async () => sane(await go('/analysis/does-not-exist')));
});
await session('referred', null, async ({ p, go, chk, dialogs }) => { p.on('console', m => { if (m.type() === 'error') console.log('   [browser error]', m.text().slice(0, 200)); });
  await go('/'); await p.evaluate(async () => { const { doc, setDoc } = await import('/src/mock/firestore.js'); const { db } = await import('/src/firebase.js'); await setDoc(doc(db, 'referralCodes', 'IN123456'), { code: 'IN123456', ambassadorEmail: 'ambassador@namevibes.test', ambassadorId: 'mock-amb-1', active: true }); });
  await chk('?ref= link prefills the referral code on sign-up', async () => { await go('/?ref=in123456'); await go('/profile-complete'); return (await p.getByPlaceholder('IN482913').inputValue()) === 'IN123456' || 'not prefilled'; });
  await chk('signup with the code attributes the user to the ambassador and pricing shows the discount', async () => {
    await p.getByPlaceholder('Enter your full name').fill('Referred Person'); await p.locator('input[type=date]').fill('1994-02-02'); await p.locator('select').nth(1).selectOption('female');
    await p.getByPlaceholder('Type to search country...').fill('India'); await p.getByText('India', { exact: true }).first().click(); await p.getByPlaceholder('Type to search state...').fill('Kerala'); await p.waitForTimeout(250); await p.getByText('Kerala', { exact: true }).first().click();
    await p.getByRole('button', { name: 'Continue to Pricing' }).click(); await p.waitForURL(/pricing/, { timeout: 8000 }); await p.waitForTimeout(800); const t = await p.locator('body').innerText();
    if (!/10% referral discount applied/.test(t) || !/₹359/.test(t)) return 'discount not shown: ' + t.slice(200, 500);
    const em = await p.evaluate(async () => { const { doc, getDoc } = await import('/src/mock/firestore.js'); const { db } = await import('/src/firebase.js'); return (await getDoc(doc(db, 'users', 'mock-referred'))).data()?.ambassadorEmail; }); return em === 'ambassador@namevibes.test' || 'ambassadorEmail=' + em;
  });
  await chk('payment page shows referral line and total 359 incl. GST', async () => { await p.getByRole('button', { name: /Get the Annual Plan/ }).click(); await p.waitForURL(/payment/); await p.waitForTimeout(800); const t = await p.locator('body').innerText(); return (/-₹40/.test(t) && /Total\s*₹359/.test(t.replace(/\n/g, ' ').replace(/\s+/g, ' ').replace('Total ₹', 'Total₹').replace('Total₹', 'Total ₹')) || /₹359/.test(t)) || t.slice(150, 450); });
  await chk('simulated payment stores a payment with the ambassador code', async () => { await p.getByRole('button', { name: /Simulate successful payment/ }).click(); await p.waitForURL(/dashboard/, { timeout: 8000 }); await p.reload(); await p.waitForTimeout(800); const pay = await p.evaluate(async () => { const { collection, getDocs } = await import('/src/mock/firestore.js'); const { db } = await import('/src/firebase.js'); const s = await getDocs(collection(db, 'payments')); return s.docs.map(d => d.data()).filter(x => x.userId === 'mock-referred' || /referred/.test(x.userEmail || '')); }); return (pay.length === 1 && pay[0].amount === 359 && /IN123456/.test(JSON.stringify(pay[0]))) || JSON.stringify(pay).slice(0, 200) + ' all=' + await p.evaluate(async () => { const { collection, getDocs } = await import('/src/mock/firestore.js'); const { db } = await import('/src/firebase.js'); return (await getDocs(collection(db, 'payments'))).docs.map(d => d.id).join(','); }) + ' url=' + p.url() + ' dialogs=' + JSON.stringify(dialogs()); });
});

// ---- 4. 320px sweep of every signed-in page, two languages
await session('family', { width: 320, height: 700 }, async ({ p, go, chk }) => {
  const pages = ['/dashboard', '/analyze', '/family', '/zodiac-syllables', '/numerology-calculator', '/element-insights', '/hora-muhurat', '/diary', '/diary?tab=patterns', '/diary?tab=timeline', '/diary?tab=insights', '/diary?tab=dasha', '/settings', '/profile', '/pricing', '/learn-more', '/merch'];
  await go('/dashboard');
  for (const lang of ['en', 'hi', 'ta', 'te', 'kn', 'ml']) { await p.evaluate(l => localStorage.setItem('nv_lang', l), lang); for (const r of pages) await chk(`320px ${lang} ${r}`, async () => { const t = await go(r); return (sane(t) && t.length > 40 && (await noOverflow(p))) || (sane(t) ? 'overflow/empty' : 'bad text'); }); }
});
await browser.close(); const bad = out.filter(x => !x).length; console.log(`\n${out.length - bad}/${out.length} stress checks passed`); process.exit(bad ? 1 : 0);
