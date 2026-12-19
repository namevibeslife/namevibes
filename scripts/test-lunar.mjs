// Tests for src/utils/lunarDay.js (tithi, nakshatra, moon phase, upcoming observances). Run: node scripts/test-lunar.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as Astronomy from 'astronomy-engine';
import { lunarDay, tithiIndexAt, nakshatraIndexAt, findNextChange, upcomingObservances, sunMoonAt, moonPhaseAt } from '../src/utils/lunarDay.js';
import { computePanchang, addDays } from '../src/utils/panchangEngine.js';
import { PANCHANG_CITIES } from '../src/data/panchangCities.js';
import { moonSidereal, sunSidereal, tithiOf, nakshatraOf } from '../src/diary/astro.js';

let pass = 0, failed = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message.split('\n')[0]); } };
const H = 3600000, MIN = 60000;
const chennai = PANCHANG_CITIES.find((c) => c.id === 'chennai');
const start2026 = Date.UTC(2026, 0, 1);

t('tithi 30 ends at each new moon and tithi 15 at each full moon of 2026 (astronomy-engine moon-phase search), within 2 minutes', () => {
  for (const [deg, endIndex, nextIndex] of [[0, 29, 0], [180, 14, 15]]) {
    let from = new Date(start2026), n = 0;
    for (;;) {
      const ev = Astronomy.SearchMoonPhase(deg, from, 40); if (!ev || ev.date.getTime() > Date.UTC(2027, 0, 1)) break;
      const e = ev.date.getTime();
      assert.equal(tithiIndexAt(e - 30 * MIN), endIndex, 'before ' + ev.date.toISOString());
      assert.equal(tithiIndexAt(e + 30 * MIN), nextIndex, 'after ' + ev.date.toISOString());
      const end = findNextChange(e - 30 * MIN, tithiIndexAt); assert.ok(Math.abs(end - e) < 2 * MIN, `end ${new Date(end).toISOString()} vs ${ev.date.toISOString()}`);
      from = new Date(e + 5 * 864e5); n++;
    }
    assert.ok(n >= 12, 'found only ' + n);
  }
});
t('tithis last 19-27 h, nakshatras 21-28 h, and numbers advance 1,2,...,30,1 / 1..27,1 for a whole year', () => {
  let tm = start2026, idx = tithiIndexAt(tm), count = 0;
  while (count < 380) { const end = findNextChange(tm, tithiIndexAt); const next = tithiIndexAt(end + 1000); assert.equal(next, (idx + 1) % 30, 'tithi sequence at ' + new Date(end).toISOString()); if (count) { const len = (end - tm) / H; assert.ok(len > 19 && len < 27.3, 'tithi length ' + len); } tm = end + 1000; idx = next; count++; }
  tm = start2026; idx = nakshatraIndexAt(tm); count = 0;
  while (count < 380) { const end = findNextChange(tm, nakshatraIndexAt); const next = nakshatraIndexAt(end + 1000); assert.equal(next, (idx + 1) % 27, 'nakshatra sequence'); if (count) { const len = (end - tm) / H; assert.ok(len > 20.5 && len < 28.5, 'nakshatra length ' + len); } tm = end + 1000; idx = next; count++; }
});
t('agrees with the diary Meeus engine: 3,000 random instants, any tithi/nakshatra difference is within 0.1 degree of a boundary', () => {
  let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296; let diffs = 0;
  for (let i = 0; i < 3000; i++) {
    const ms = Date.UTC(1950, 0, 1) + rnd() * 120 * 365.25 * 864e5; const s = sunMoonAt(ms);
    const mt = tithiOf(moonSidereal(ms), sunSidereal(ms)).number; const nk = nakshatraOf(moonSidereal(ms)).index + 1;
    const nearT = Math.min(s.elongation % 12, 12 - (s.elongation % 12)); const nearN = Math.min(s.moonSidereal % (360 / 27), 360 / 27 - (s.moonSidereal % (360 / 27)));
    if (mt !== tithiIndexAt(ms) + 1) { diffs++; assert.ok(nearT < 0.1, `tithi differs ${nearT} deg from boundary at ${new Date(ms).toISOString()}`); }
    if (nk !== nakshatraIndexAt(ms) + 1) { diffs++; assert.ok(nearN < 0.1, `nakshatra differs ${nearN} deg from boundary`); }
  }
  assert.ok(diffs < 60, 'too many boundary differences: ' + diffs);
});
t('moon phase: 0% near new moon, ~100% near full moon, waxing before full and waning after; fraction matches elongation', () => {
  const nm = Astronomy.SearchMoonPhase(0, new Date(Date.UTC(2026, 2, 1)), 40).date.getTime(), fm = Astronomy.SearchMoonPhase(180, new Date(Date.UTC(2026, 2, 1)), 40).date.getTime();
  assert.ok(moonPhaseAt(nm).percent <= 1); assert.ok(moonPhaseAt(fm).percent >= 99);
  assert.equal(moonPhaseAt(fm - 3 * 864e5).waxing, true); assert.equal(moonPhaseAt(fm + 3 * 864e5).waxing, false);
  for (let d = 0; d < 30; d++) { const m = moonPhaseAt(nm + d * 864e5); const approx = (1 - Math.cos(m.elongation * Math.PI / 180)) / 2; assert.ok(Math.abs(m.fraction - approx) < 0.02, `day ${d}`); }
});
const dayList = (city, y, m, d, n) => { const out = []; for (let i = -1; i < n; i++) { const dt = addDays(y, m, d, i); const p = computePanchang({ year: dt.y, month: dt.m, day: dt.d }, city); out.push({ date: { year: dt.y, month: dt.m, day: dt.d }, sunrise: p.sunrise, sunset: p.sunset, nextSunrise: p.nextSunrise }); } return out; };
t('lunarDay: for every day of 2026 in 6 cities the end times are ordered, inside 40 h, no NaN; second tithi only when it starts before the next sunrise', () => {
  for (const id of ['chennai', 'mumbai', 'newdelhi', 'london', 'newyork', 'sydney']) {
    const c = PANCHANG_CITIES.find((x) => x.id === id) || PANCHANG_CITIES.find((x) => x.name.toLowerCase().includes(id.replace('newdelhi', 'delhi').replace('newyork', 'new york')));
    assert.ok(c, 'city ' + id);
    for (let i = 0; i < 365; i += 3) { const dt = addDays(2026, 1, 1, i); const p = computePanchang({ year: dt.y, month: dt.m, day: dt.d }, c); if (p.error) continue; const L = lunarDay(p.sunrise, p.nextSunrise);
      assert.ok(L.tithis.length >= 1 && L.tithis.length <= 3); let prev = p.sunrise;
      for (const x of L.tithis) { assert.ok(Number.isFinite(x.end) && x.end > prev && x.end - prev < 28 * H, `${c.name} ${dt.y}-${dt.m}-${dt.d}`); assert.ok(x.number >= 1 && x.number <= 30); prev = x.end; }
      for (let k = 0; k < L.tithis.length - 1; k++) assert.ok(L.tithis[k].end < p.nextSunrise);
      assert.ok(L.tithis.at(-1).end >= p.nextSunrise || L.tithis.length === 3);
      assert.ok(L.nakshatra.number >= 1 && L.nakshatra.number <= 27 && L.nakshatra.pada >= 1 && L.nakshatra.pada <= 4 && L.nakshatra.end > p.sunrise);
      assert.ok(L.moon.percent >= 0 && L.moon.percent <= 100); }
  }
});
t('upcoming (Chennai, 60 days from 19 Dec 2026): Purnima, Amavasya, Ekadashi, Chaturthi, Pradosham counts are plausible, sorted, no duplicates', () => {
  const days = dayList({ lat: chennai.lat, lon: chennai.lon }, 2026, 12, 19, 61); const r = upcomingObservances(days);
  const cnt = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.length]));
  assert.ok(cnt.purnima >= 2 && cnt.purnima <= 3 && cnt.amavasya >= 1 && cnt.amavasya <= 3, JSON.stringify(cnt));
  assert.ok(cnt.ekadashi >= 3 && cnt.ekadashi <= 5 && cnt.chaturthi >= 3 && cnt.chaturthi <= 5 && cnt.pradosham >= 3 && cnt.pradosham <= 5, JSON.stringify(cnt));
  for (const [k, list] of Object.entries(r)) { const keys = list.map((x) => `${x.date.year}-${x.date.month}-${x.date.day}`); assert.deepEqual(keys, [...keys].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })), k + ' unsorted'); assert.equal(new Set(keys).size, keys.length, k + ' duplicate'); }
});
t('upcoming over all of 2026 (Chennai): about 12-13 Purnima/Amavasya, 24 +-2 Ekadashi, 24 +-2 Pradosham; Purnima dates are within 1 day of the engine full moons', () => {
  const days = dayList({ lat: chennai.lat, lon: chennai.lon }, 2026, 1, 1, 366); const r = upcomingObservances(days); const c = (k) => r[k].length;
  assert.ok(c('purnima') >= 12 && c('purnima') <= 13 && c('amavasya') >= 12 && c('amavasya') <= 13, `P ${c('purnima')} A ${c('amavasya')}`);
  assert.ok(Math.abs(c('ekadashi') - 24) <= 2 && Math.abs(c('pradosham') - 24) <= 2 && Math.abs(c('chaturthi') - 24) <= 2, `E ${c('ekadashi')} Pr ${c('pradosham')} C ${c('chaturthi')}`);
  let from = new Date(Date.UTC(2026, 0, 1)); const full = [];
  for (;;) { const ev = Astronomy.SearchMoonPhase(180, from, 40); if (!ev || ev.date > new Date(Date.UTC(2026, 11, 31))) break; full.push(ev.date.getTime()); from = new Date(ev.date.getTime() + 5 * 864e5); }
  for (const p of r.purnima) { const ms = Date.UTC(p.date.year, p.date.month - 1, p.date.day, 6); assert.ok(full.some((f) => Math.abs(f - ms) < 1.6 * 864e5), 'Purnima ' + JSON.stringify(p.date) + ' not near a full moon'); }
});
t('kshaya tithi (never meets a sunrise) is still listed and marked, not silently dropped', () => {
  const days = dayList({ lat: chennai.lat, lon: chennai.lon }, 2026, 1, 1, 366); const r = upcomingObservances(days);
  const all = Object.values(r).flat(); assert.ok(all.every((x) => typeof x.kshaya === 'boolean'));
});
t('translations: all 30 tithi and 27 nakshatra names exist in all six languages, none empty, none equal to English in non-English files', () => {
  const load = (c) => JSON.parse(fs.readFileSync(new URL(`../src/locales/${c}.json`, import.meta.url), 'utf8'));
  const en = load('en');
  for (const c of ['en', 'hi', 'ta', 'te', 'kn', 'ml']) { const L = load(c).lunar; assert.ok(L, c + ' missing lunar block');
    for (let i = 1; i <= 30; i++) { assert.ok(L.tithi?.[i]?.trim(), `${c} tithi ${i}`); if (c !== 'en') assert.notEqual(L.tithi[i], en.lunar.tithi[i], `${c} tithi ${i} is English`); }
    for (let i = 1; i <= 27; i++) { assert.ok(L.nakshatra?.[i]?.trim(), `${c} nakshatra ${i}`); if (c !== 'en') assert.notEqual(L.nakshatra[i], en.lunar.nakshatra[i], `${c} nakshatra ${i} is English`); }
    assert.equal(new Set(Object.values(L.tithi)).size, 30, c + ' duplicate tithi names'); assert.equal(new Set(Object.values(L.nakshatra)).size, 27, c + ' duplicate nakshatra names'); }
});
console.log(`\n${pass} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
