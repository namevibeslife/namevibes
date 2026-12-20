// Plan end-date rules (src/utils/planDates.js) and the test-mode activation server function.
// Run: node scripts/test-renewal.mjs   (no network: Firestore and sign-in are faked)
import assert from 'node:assert/strict';
import { isPlanActive, nextPlanExpiry, toDate } from '../src/utils/planDates.js';

let pass = 0, failed = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message.split('\n')[0]); } };
const DAY = 864e5;
const now = new Date('2026-12-20T10:00:00Z');
const year = (d) => { const x = new Date(d); x.setFullYear(x.getFullYear() + 1); return x; };
const ts = (d) => ({ toDate: () => new Date(d) }); // Firestore Timestamp in the browser

await t('isPlanActive: planActive true but NO end date is not active', () => {
  assert.equal(isPlanActive({ planType: 'family', planActive: true }, now), false);
  assert.equal(isPlanActive({ planType: 'family', planActive: true, planExpiry: null }, now), false);
  assert.equal(isPlanActive({ planType: 'family', planActive: true, planExpiry: '' }, now), false);
  assert.equal(isPlanActive({ planType: 'family', planActive: true, planExpiry: 'not a date' }, now), false);
});
await t('isPlanActive: future end date active; past end date, planActive false or no plan type not active', () => {
  assert.equal(isPlanActive({ planType: 'family', planActive: true, planExpiry: ts(now.getTime() + DAY) }, now), true);
  assert.equal(isPlanActive({ planType: 'family', planActive: true, planExpiry: new Date(now.getTime() - 1) }, now), false);
  assert.equal(isPlanActive({ planType: 'family', planActive: false, planExpiry: new Date(now.getTime() + DAY) }, now), false);
  assert.equal(isPlanActive({ planActive: true, planExpiry: new Date(now.getTime() + DAY) }, now), false);
  assert.equal(isPlanActive(null, now), false);
});
await t('the browser guard (src/utils/plan.js) uses the same rule', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/utils/plan.js', import.meta.url), 'utf8');
  assert.match(src, /import \{ isPlanActive \} from '\.\/planDates\.js'/); assert.match(src, /export \{ isPlanActive \}/);
});
await t('renewal, active with 3 months left: one year from the CURRENT end date', () => {
  const end = new Date(now.getTime() + 91 * DAY);
  assert.equal(nextPlanExpiry({ planType: 'family', planActive: true, planExpiry: ts(end) }, now).toISOString(), year(end).toISOString());
});
await t('renewal, expired: one year from the payment date', () => {
  assert.equal(nextPlanExpiry({ planType: 'family', planActive: true, planExpiry: new Date(now.getTime() - 10 * DAY) }, now).toISOString(), year(now).toISOString());
});
await t('first purchase (no plan at all, or no profile): one year from the payment date', () => {
  assert.equal(nextPlanExpiry({}, now).toISOString(), year(now).toISOString());
  assert.equal(nextPlanExpiry(null, now).toISOString(), year(now).toISOString());
});
await t('two payments in a row: second end date = first end date + one year', () => {
  const first = nextPlanExpiry({}, now);
  const second = nextPlanExpiry({ planType: 'family', planActive: true, planExpiry: first }, new Date(now.getTime() + 60000));
  assert.equal(second.toISOString(), year(first).toISOString());
});
await t('active flag with no end date counts as a first purchase (one year from payment)', () => {
  assert.equal(nextPlanExpiry({ planType: 'family', planActive: true }, now).toISOString(), year(now).toISOString());
});
await t('end date formats from Firestore: Timestamp, Date, ISO string, millis all accepted', () => {
  const end = now.getTime() + 30 * DAY;
  for (const v of [ts(end), new Date(end), new Date(end).toISOString(), end]) assert.equal(toDate(v).getTime(), end);
});
await t('the input is never changed (a stored Date is not moved by the calculation)', () => {
  const end = new Date(now.getTime() + 91 * DAY); const copy = end.getTime();
  nextPlanExpiry({ planType: 'family', planActive: true, planExpiry: end }, now); assert.equal(end.getTime(), copy);
});

// ---- functions/api/test-activate.js with fake Firestore + sign-in ----
const { generateKeyPairSync } = await import('node:crypto');
const { onRequestPost: testActivate } = await import('../functions/api/test-activate.js');
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const env = { TEST_PAYMENTS: 'true', FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ project_id: 'p', client_email: 'x@p', private_key: privateKey }) };
const users = new Map(); // uid -> firestore fields
globalThis.fetch = async (url, init = {}) => {
  url = String(url); const res = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
  if (url.includes('oauth2.googleapis.com/token')) return res({ access_token: 'tok' });
  if (url.includes('identitytoolkit')) return res({ users: [{ localId: JSON.parse(init.body).idToken }] });
  const m = url.match(/documents\/users\/([^?]+)/);
  if (m) {
    if (!init.method || init.method === 'GET') return users.has(m[1]) ? res({ fields: users.get(m[1]) }) : res({}, 404);
    if (init.method === 'PATCH') { users.set(m[1], { ...(users.get(m[1]) || {}), ...JSON.parse(init.body).fields }); return res({}); }
  }
  if (url.includes('/documents/payments')) return res({});
  throw new Error('unexpected ' + url);
};
const activate = async (uid) => (await testActivate({ request: new Request('http://x', { method: 'POST', headers: { Authorization: 'Bearer ' + uid }, body: JSON.stringify({ planType: 'family', amount: 399, currency: 'INR' }) }), env })).json();
const near = (a, b) => Math.abs(new Date(a) - new Date(b)) < 60000;
const stamp = (d) => ({ timestampValue: new Date(d).toISOString() });

await t('test mode: first purchase = one year from now; planExpiry = renewalDate; end date returned', async () => {
  const r = await activate('tFirst'); assert.ok(near(r.planExpiry, year(Date.now())));
  assert.equal(users.get('tFirst').planExpiry.timestampValue, r.planExpiry); assert.equal(users.get('tFirst').renewalDate.timestampValue, r.planExpiry);
});
await t('test mode: active with 3 months left = current end date + one year', async () => {
  const end = Date.now() + 91 * DAY; users.set('tActive', { planType: { stringValue: 'family' }, planActive: { booleanValue: true }, planExpiry: stamp(end) });
  const r = await activate('tActive'); assert.equal(r.planExpiry, year(end).toISOString());
});
await t('test mode: expired = one year from now', async () => {
  users.set('tExpired', { planType: { stringValue: 'family' }, planActive: { booleanValue: true }, planExpiry: stamp(Date.now() - 10 * DAY) });
  assert.ok(near((await activate('tExpired')).planExpiry, year(Date.now())));
});
await t('test mode: two activations in a row add up (two years)', async () => {
  const a = (await activate('tTwice')).planExpiry; const b = (await activate('tTwice')).planExpiry;
  assert.equal(b, year(a).toISOString());
});
await t('test mode: still refused when TEST_PAYMENTS is not "true"', async () => {
  const r = await testActivate({ request: new Request('http://x', { method: 'POST', body: '{}' }), env: { ...env, TEST_PAYMENTS: 'false' } }); assert.equal(r.status, 403);
});
console.log(`\n${pass} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
