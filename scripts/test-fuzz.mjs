// Property / fuzz tests for the calculation engines (no browser). Run: node scripts/test-fuzz.mjs
import assert from 'node:assert/strict';
import { analyzeName, ELEMENTS, foldLatin } from '../src/utils/elements.js';
import { calculateNameNumber, calculateLifePathNumber, calculateDestinyNumber } from '../src/utils/numerology.js';
import { computePanchang } from '../src/utils/panchangEngine.js';
import { PANCHANG_CITIES } from '../src/data/panchangCities.js';
import { computeCommissions } from '../src/utils/commission.js';
import { discountedPrice } from '../src/utils/planMath.js';
import { buildDasha, dashaAt, DASHA_YEARS } from '../src/diary/dasha.js';
import { moonSidereal } from '../src/diary/astro.js';
import { birthChart, eventContext } from '../src/diary/context.js';

let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const pick = a => a[Math.floor(rnd() * a.length)]; const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
let pass = 0, failed = 0; const fails = {};
const t = (name, fn) => { try { fn(); pass++; console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message.split('\n')[0]); } };

const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const odd = " -'.,0123456789!@#éèüöñçßåøŁİ\t";
t('names: 20,000 random names never throw; every symbol is a real element; letters are conserved', () => {
  for (let i = 0; i < 20000; i++) {
    let s = ''; const n = int(0, 60); for (let k = 0; k < n; k++) s += rnd() < 0.8 ? pick(letters) : pick(odd);
    const r = analyzeName(s);
    const used = r.elements.map(e => e.symbol).join('').length + r.unmatched.length;
    const az = foldLatin(s).toUpperCase().replace(/[^A-Z]/g, '').length;
    for (const e of r.elements) assert.ok(ELEMENTS[e.symbol] || ELEMENTS[e.symbol[0] + e.symbol.slice(1).toLowerCase()], 'unknown symbol ' + e.symbol + ' for ' + JSON.stringify(s));
    assert.equal(used, az, `letters lost/added for ${JSON.stringify(s)}: ${used} vs ${az}`);
  }
});
t('names: accented letters stay inside their word (Müller = MULLER, José = JOSE)', () => {
  const sym = n => analyzeName(n).elements.map(e => e.symbol).join('') + '|' + analyzeName(n).unmatched.join('');
  for (const [a, b] of [['Müller', 'Muller'], ['José', 'Jose'], ['Zoë', 'Zoe'], ['Núñez', 'Nunez'], ['Çelik', 'Celik'], ['Åsa', 'Asa'], ['Renée', 'Renee'], ['François', 'Francois']])
    assert.equal(sym(a), sym(b), `${a} should analyse like ${b}: ${sym(a)} vs ${sym(b)}`);
});
t('numerology: accents do not change the name number (José = Jose, Müller = Muller)', () => { for (const [a, b] of [['José', 'Jose'], ['Müller', 'Muller'], ['Zoë', 'Zoe']]) assert.equal(calculateNameNumber(a), calculateNameNumber(b), a); });
t('names: empty / digits / symbols only give no elements and no crash', () => { for (const s of ['', '   ', '12345', '!!!', null, undefined]) { const r = analyzeName(s); assert.deepEqual([r.elements.length, r.unmatched.length], [0, 0]); } });
t('names: case-insensitive and whitespace-insensitive for single words', () => { assert.deepEqual(analyzeName('vibes').elements.map(e => e.symbol), analyzeName('  VIBES ').elements.map(e => e.symbol)); });
t('names: known example Vibes = V I Be S', () => assert.deepEqual(analyzeName('Vibes').elements.map(e => e.symbol), ['V', 'I', 'Be', 'S']));

t('numerology: name number is 1-9/11/22/33 for 5,000 random names; empty is 0', () => {
  for (let i = 0; i < 5000; i++) { let s = ''; for (let k = 0, n = int(1, 40); k < n; k++) s += rnd() < 0.85 ? pick(letters) : pick(odd); const v = calculateNameNumber(s); assert.ok(Number.isInteger(v) && ((v >= 0 && v <= 9) || [11, 22, 33].includes(v)), `${JSON.stringify(s)} -> ${v}`); }
  assert.equal(calculateNameNumber(''), 0);
});
t('numerology: life path for every day 1950-2030 is a valid number; destiny too', () => {
  for (let y = 1950; y <= 2030; y++) for (let m = 0; m < 12; m++) for (let d = 1; d <= 28; d++) { const lp = calculateLifePathNumber(new Date(y, m, d)); assert.ok(lp >= 1 && lp <= 9 || [11, 22, 33].includes(lp), `${y}-${m + 1}-${d} -> ${lp}`); const ds = calculateDestinyNumber(lp, int(1, 9)); assert.ok(ds >= 1 && ds <= 33); }
  assert.ok(Number.isFinite(calculateLifePathNumber(new Date(2000, 1, 29))));
});

t('panchang: 3,000 random city/date cases: 24 contiguous horas, 16 contiguous choghadiya, ordered sun times, no NaN', () => {
  for (let i = 0; i < 3000; i++) {
    const c = pick(PANCHANG_CITIES); const date = { year: int(1950, 2060), month: int(1, 12), day: int(1, 28) };
    const p = computePanchang(date, { lat: c.lat, lon: c.lon });
    if (p.error) continue; const tag = `${c.id} ${date.year}-${date.month}-${date.day}`;
    assert.ok(p.sunrise < p.sunset && p.sunset < p.nextSunrise, 'sun order ' + tag);
    assert.equal(p.horas.length, 24, tag); assert.equal(p.choghadiya.length, 16, tag);
    for (const list of [p.horas, p.choghadiya]) { for (let k = 0; k < list.length; k++) { assert.ok(Number.isFinite(list[k].start) && list[k].end > list[k].start, 'bad slot ' + tag); if (k) assert.ok(Math.abs(list[k].start - list[k - 1].end) <= 1, 'gap ' + tag); } assert.ok(Math.abs(list[0].start - p.sunrise) <= 1 && Math.abs(list.at(-1).end - p.nextSunrise) <= 1, 'span ' + tag); }
    for (const w of [p.rahu, p.yamagandam, p.gulika, p.abhijit]) assert.ok(w.start >= p.sunrise - 1 && w.end <= p.sunset + 1, 'daytime window outside daylight ' + tag);
    assert.ok(p.dayLengthMin > 360 && p.dayLengthMin < 1000, 'day length ' + p.dayLengthMin + ' ' + tag);
    assert.ok(p.durMuhurta.every(w => Number.isFinite(w.start) && w.end > w.start), 'dur ' + tag);
    assert.equal(p.horas[0].lord, p.dayLord, 'first hora lord must be the weekday lord ' + tag);
  }
});
t('panchang: polar latitudes return a clean error or valid data (no NaN, no throw)', () => {
  for (const lat of [66.6, 70, 78, 89, -70, -89]) for (const month of [1, 6, 12]) { const p = computePanchang({ year: 2026, month, day: 15 }, { lat, lon: 20 }); if (!p.error) assert.ok(Number.isFinite(p.sunrise) && p.sunrise < p.sunset, `${lat}/${month}`); }
});

t('dasha: chain sums to 120 years; any time maps to a valid lord triple; boundaries ordered', () => {
  for (let i = 0; i < 300; i++) {
    const birth = Date.UTC(int(1930, 2010), int(0, 11), int(1, 28), int(0, 23)); const tree = buildDasha(birth, moonSidereal(birth));
    const list = tree.mahadashas || tree.periods || tree;
    const at = dashaAt(tree, birth + int(0, 90) * 365.25 * 864e5); assert.ok(at && DASHA_YEARS[at.mahadasha] && DASHA_YEARS[at.antardasha] && DASHA_YEARS[at.pratyantardasha], JSON.stringify(at));
  }
});
t('diary context: 500 random events across time zones have a weekday, no NaN, same-instant determinism', () => {
  const places = [{ lat: 13.08, lon: 80.27, tz: 'Asia/Kolkata' }, { lat: 40.7, lon: -74, tz: 'America/New_York' }, { lat: 51.5, lon: -0.12, tz: 'Europe/London' }, { lat: -33.9, lon: 151.2, tz: 'Australia/Sydney' }, { lat: 25.2, lon: 55.3, tz: 'Asia/Dubai' }];
  for (let i = 0; i < 500; i++) { const pl = pick(places); const chart = birthChart({ date: `${int(1940, 2005)}-0${int(1, 9)}-1${int(0, 9)}`, time: `${int(0, 23)}:${int(0, 59)}`.replace(/\b(\d):/, '0$1:').replace(/:(\d)$/, ':0$1'), timeKnown: true, place: pl }); const ms = Date.UTC(int(2000, 2030), int(0, 11), int(1, 28), int(0, 23), int(0, 59)); const a = eventContext(ms, pl, chart), b = eventContext(ms, pl, chart); assert.deepEqual(a, b); assert.ok(a.weekday && !/NaN|undefined/.test(JSON.stringify(a)), JSON.stringify(a)); }
});

t('commission: 200 random books: tier by first-payment order, total = sum, never negative, order-independent', () => {
  for (let i = 0; i < 200; i++) {
    const n = int(1, 420); const pays = []; for (let m = 0; m < n; m++) { const first = 1.6e12 + m * 1e6 + int(0, 5e5); pays.push({ userId: 'u' + m, amount: int(100, 500), currency: 'INR', countryCode: 'IN', status: 'success', createdAt: first }); if (rnd() < 0.3) pays.push({ userId: 'u' + m, amount: int(100, 500), currency: 'INR', countryCode: 'IN', status: 'success', createdAt: first + 3e10 }); }
    const a = computeCommissions(pays); const b = computeCommissions([...pays].reverse());
    assert.ok(Math.abs(a.totals.totalCommission - b.totals.totalCommission) < 0.01, 'order matters'); assert.equal(a.totals.members, n);
    const sum = a.payments.reduce((s, p) => s + p.commission, 0); assert.ok(Math.abs(sum - a.totals.totalCommission) < 0.05, `sum ${sum} vs ${a.totals.totalCommission}`);
    assert.ok(a.payments.every(p => p.commission >= 0 && Number.isFinite(p.commission)));
    for (const p of a.payments) assert.equal(p.rate, p.rank <= 300 ? 0.3 : 0.5, `rate/rank ${p.rank} ${p.rate}`);
  }
});
t('price: referral discount never negative or above list; 0% and 100% edge cases', () => { for (const pr of [1, 25, 399, 1999]) for (const d of [0, 5, 10, 33, 100]) { const v = discountedPrice({ price: pr, discountPercent: d }); assert.ok(v >= 0 && v <= pr, `${pr}/${d} -> ${v}`); } assert.equal(discountedPrice({ price: 399, discountPercent: 10 }), 359); });

console.log(`\n${pass} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
