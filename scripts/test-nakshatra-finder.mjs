// Tests for src/utils/nakshatraFinder.js ("Find a Nakshatra"). Run: node scripts/test-nakshatra-finder.mjs
import assert from 'node:assert/strict';
import { nakshatraVisits, nextNakshatraVisit, datesTouched, monthBounds } from '../src/utils/nakshatraFinder.js';
import { nakshatraIndexAt, lunarDay } from '../src/utils/lunarDay.js';
import { computePanchang } from '../src/utils/panchangEngine.js';
import { PANCHANG_CITIES } from '../src/data/panchangCities.js';
import { birthChart } from '../src/diary/context.js';

let pass = 0, failed = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message.split('\n')[0]); } };
const SEC = 1000, H = 3600000, DAY = 86400000;
const TZ = 'Asia/Kolkata', NY = 'America/New_York';
const prev = (i) => (i + 26) % 27, next = (i) => (i + 1) % 27;
const ymd = (d) => `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
const [dec0, dec1] = monthBounds(2026, 12, TZ);

t('every one of the 27 stars appears at least once in a 30-day span', () => {
  const from = Date.UTC(2026, 11, 1);
  for (let i = 0; i < 27; i++) assert.ok(nakshatraVisits(i, from, from + 30 * DAY).length >= 1, 'star ' + (i + 1) + ' missing');
});
t('each visit: the star is running just inside both edges and is a different star just outside', () => {
  for (let i = 0; i < 27; i++) for (const v of nakshatraVisits(i, Date.UTC(2026, 0, 1), Date.UTC(2027, 0, 1))) {
    assert.equal(nakshatraIndexAt(v.start + 2 * SEC), i, `star ${i + 1} inside start`);
    assert.equal(nakshatraIndexAt(v.end - 2 * SEC), i, `star ${i + 1} inside end`);
    assert.equal(nakshatraIndexAt(v.start - 2 * SEC), prev(i), `star ${i + 1} before start`);
    assert.equal(nakshatraIndexAt(v.end + 2 * SEC), next(i), `star ${i + 1} after end`);
    assert.ok(v.end - v.start > 18 * H && v.end - v.start < 28 * H, 'length ' + (v.end - v.start) / H);
  }
});
t('visits are in order, never overlap, and a year has 13 or 14 of each star', () => {
  for (let i = 0; i < 27; i++) {
    const vs = nakshatraVisits(i, Date.UTC(2026, 0, 1), Date.UTC(2027, 0, 1));
    assert.ok(vs.length >= 13 && vs.length <= 14, `star ${i + 1}: ${vs.length}`);
    for (let k = 1; k < vs.length; k++) { assert.ok(vs[k].start > vs[k - 1].end, 'overlap'); const gap = vs[k].start - vs[k - 1].start; assert.ok(gap > 26.5 * DAY && gap < 28 * DAY, 'gap ' + gap / DAY); }
  }
});
t('a star that begins before the month (or ends after it) is included with its real dates', () => {
  let begin = 0, endAfter = 0;
  for (let i = 0; i < 27; i++) for (const v of nakshatraVisits(i, dec0, dec1)) {
    if (v.start < dec0) { begin++; assert.ok(v.end > dec0); assert.ok(datesTouched(v, TZ)[0].month === 11 || datesTouched(v, TZ)[0].day === 30, 'shows the Nov date'); }
    if (v.end > dec1) { endAfter++; assert.ok(v.start < dec1); assert.equal(datesTouched(v, TZ).at(-1).year >= 2027, true, 'shows the Jan date'); }
  }
  assert.ok(begin >= 1 && endAfter >= 1, `Dec 2026 should have one star from Nov and one into Jan (${begin}/${endAfter})`);
});
t('a star that comes twice in one month gives two separate, ordered visits', () => {
  let twice = 0;
  for (let i = 0; i < 27; i++) { const vs = nakshatraVisits(i, dec0, dec1); if (vs.length === 2) { twice++; assert.ok(vs[0].end < vs[1].start); assert.ok(vs[1].start - vs[0].start > 26.5 * DAY); } assert.ok(vs.length <= 2); }
  assert.ok(twice >= 1, 'no star visited twice in Dec 2026');
});
t('time zones: month edges are local midnights for Chennai (+5:30) and New York (-5:00 in winter, -4:00 in summer)', () => {
  assert.equal(monthBounds(2026, 12, TZ)[0], Date.UTC(2026, 11, 1) - 5.5 * H);
  assert.equal(monthBounds(2026, 12, NY)[0], Date.UTC(2026, 11, 1) + 5 * H);
  assert.equal(monthBounds(2026, 7, NY)[0], Date.UTC(2026, 6, 1) + 4 * H);
  assert.equal(monthBounds(2026, 12, TZ)[1], Date.UTC(2027, 0, 1) - 5.5 * H);
  assert.equal(monthBounds(2026, 12, 'Pacific/Auckland')[0], Date.UTC(2026, 10, 30, 11)); // +13 in summer
});
t('dates touched: a visit over local midnight lists both dates, and the list follows the zone', () => {
  const fmt = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz });
  let crossing = 0, differs = 0;
  for (let i = 0; i < 27; i++) for (const v of nakshatraVisits(i, dec0, dec1)) {
    for (const tz of [TZ, NY]) {
      const got = datesTouched(v, tz).map(ymd);
      assert.equal(got[0], fmt(tz).format(new Date(v.start)), 'first date ' + tz);
      assert.equal(got.at(-1), fmt(tz).format(new Date(v.end - 1)), 'last date ' + tz);
      assert.ok(got.length >= 1 && got.length <= 3);
      if (tz === TZ && got.length > 1) crossing++;
    }
    if (datesTouched(v, TZ).map(ymd).join() !== datesTouched(v, NY).map(ymd).join()) differs++;
  }
  assert.ok(crossing >= 20, 'most visits cross a local midnight in Chennai, got ' + crossing); assert.ok(differs >= 10, 'zones should differ for many visits');
  // worked example: 11 PM on one date to 6 PM on the next marks both dates
  const v = { start: Date.UTC(2026, 11, 3, 17, 30), end: Date.UTC(2026, 11, 4, 12, 30) }; // 23:00 on the 3rd to 18:00 on the 4th, IST
  assert.deepEqual(datesTouched(v, TZ).map(ymd), ['2026-12-03', '2026-12-04']);
});
t('the finder agrees with the Tithi/Nakshatra card: the star at Chennai sunrise on 30 days sits inside a visit of that star', () => {
  const chennai = PANCHANG_CITIES.find((c) => c.id === 'chennai');
  for (let d = 0; d < 30; d++) {
    const p = computePanchang({ year: 2026, month: 12, day: 1 + d > 31 ? 31 : 1 + d }, chennai); const day = lunarDay(p.sunrise, p.nextSunrise);
    const vs = nakshatraVisits(day.nakshatra.number - 1, p.sunrise - 2 * DAY, p.sunrise + 2 * DAY);
    assert.ok(vs.some((v) => v.start <= p.sunrise && p.sunrise < v.end), 'day ' + (d + 1));
    assert.ok(vs.some((v) => Math.abs(v.end - day.nakshatra.end) < 2 * SEC), 'same end time as the card, day ' + (d + 1));
  }
});
t('My Birth Star: the diary code (the same as My Dasha) gives a star whose visits include the birth moment', () => {
  const place = { name: 'Chennai', lat: 13.0827, lon: 80.2707, tz: TZ };
  for (const [date, time] of [['1990-01-09', '10:30'], ['1985-06-21', '03:15'], ['2001-11-30', '22:40']]) {
    const chart = birthChart({ date, time, timeKnown: true, place });
    const vs = nakshatraVisits(chart.nakshatra.index, chart.utc - 2 * DAY, chart.utc + 2 * DAY);
    assert.ok(vs.some((v) => v.start <= chart.utc && chart.utc < v.end), `${date} ${time}: birth moment is not inside a visit of ${chart.nakshatra.name}`);
  }
});
t('Next 12 months for a star takes well under a second and gives 13 or 14 visits', () => {
  const from = Date.now(); const [a] = monthBounds(2026, 12, TZ); const [b] = monthBounds(2027, 12, TZ); const t0 = Date.now();
  const vs = nakshatraVisits(5, a, b); const ms = Date.now() - t0; void from;
  assert.ok(vs.length >= 13 && vs.length <= 14); assert.ok(ms < 1000, ms + ' ms');
});
t('empty and edge cases: empty range gives nothing; nextNakshatraVisit works from inside a visit', () => {
  assert.deepEqual(nakshatraVisits(3, dec1, dec0), []);
  const v = nextNakshatraVisit(3, Date.UTC(2026, 11, 1)); const mid = (v.start + v.end) / 2; const w = nextNakshatraVisit(3, mid);
  assert.equal(w.start, v.start); assert.equal(w.end, v.end);
});
console.log(`\n${pass} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
