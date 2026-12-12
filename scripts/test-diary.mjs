// DiarySUTRA engine and analytics tests. Run: node scripts/test-diary.mjs
import assert from 'node:assert/strict';
import { moonTropical, sunTropical, deltaTSeconds, nakshatraOf, tithiOf, lunarPhaseOf, lahiriAyanamsa } from '../src/diary/astro.js';
import { buildDasha, dashaAt, DASHA_YEARS } from '../src/diary/dasha.js';
import { localToUtc, utcToLocalParts, tzOffsetMs } from '../src/diary/tz.js';
import { birthChart, eventContext } from '../src/diary/context.js';
import { stats, groupBy, effectiveExperience, bestBy, wilson, feltVsOutcome, filterEntries } from '../src/diary/analytics.js';
import { buildInsights, buildAiPrompt } from '../src/diary/insights.js';
import { buildReport, reportToText, entriesToCsv, presetRange } from '../src/diary/reports.js';
import { makeLock, checkPin, validPin } from '../src/diary/lock.js';

let passed = 0;
const test = (name, fn) => { try { const r = fn(); if (r?.then) throw new Error('use sync tests'); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n    ', e.message); process.exitCode = 1; } };
const atest = async (name, fn) => { try { await fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n    ', e.message); process.exitCode = 1; } };
const YEAR = 365.25 * 86400000;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b}`);

// ---- astronomy
test('Moon longitude matches Meeus example 47.a (1992-04-12 0h TD)', () => {
  const ms = (2448724.5 - 2440587.5) * 86400000; near(moonTropical(ms - deltaTSeconds(ms) * 1000), 133.162655, 0.0005);
});
test('Sun longitude matches Meeus example 25.a (1992-10-13 0h TD)', () => {
  const ms = Date.UTC(1992, 9, 13); near(sunTropical(ms - deltaTSeconds(ms) * 1000), 199.909, 0.005);
});
test('Lahiri ayanamsa around 24.2 degrees in 2026 and 23.15 in 1950', () => {
  near(lahiriAyanamsa(Date.UTC(2026, 0, 1)), 24.2, 0.05); near(lahiriAyanamsa(Date.UTC(1950, 0, 1)), 23.15, 0.05);
});
test('Nakshatra and pada boundaries', () => {
  assert.equal(nakshatraOf(0).name, 'Ashwini'); assert.equal(nakshatraOf(13.34).name, 'Bharani');
  assert.equal(nakshatraOf(359.99).name, 'Revati'); assert.equal(nakshatraOf(3.4).pada, 2);
});
test('Tithi and lunar phase from elongation', () => {
  assert.equal(tithiOf(100, 100).label, 'Shukla Pratipada'); assert.equal(tithiOf(280, 100).label, 'Krishna Pratipada');
  assert.equal(tithiOf(100 + 179, 100).label, 'Shukla Purnima'); assert.equal(tithiOf(100 + 359, 100).label, 'Krishna Amavasya');
  assert.equal(lunarPhaseOf(0), 'New Moon'); assert.equal(lunarPhaseOf(180), 'Full Moon'); assert.equal(lunarPhaseOf(90), 'First Quarter');
});

// ---- time zones
test('IST wall time to UTC', () => assert.equal(new Date(localToUtc({ year: 1990, month: 5, day: 15, hour: 10, minute: 30 }, 'Asia/Kolkata')).toISOString(), '1990-05-15T05:00:00.000Z'));
test('New York DST', () => {
  assert.equal(new Date(localToUtc({ year: 2026, month: 7, day: 1, hour: 12 }, 'America/New_York')).toISOString(), '2026-07-01T16:00:00.000Z');
  assert.equal(new Date(localToUtc({ year: 2026, month: 12, day: 1, hour: 12 }, 'America/New_York')).toISOString(), '2026-12-01T17:00:00.000Z');
});
test('UTC to local parts round trips', () => { const u = localToUtc({ year: 2026, month: 11, day: 26, hour: 10, minute: 35 }, 'Asia/Kolkata'); assert.deepEqual(utcToLocalParts(u, 'Asia/Kolkata'), { year: 2026, month: 11, day: 26, hour: 10, minute: 35 }); });

// ---- dasha
const birthUtc = localToUtc({ year: 1990, month: 5, day: 15, hour: 10, minute: 30 }, 'Asia/Kolkata');
const tree = buildDasha(birthUtc, 269.847);
test('Dasha tree covers exactly 120 years and tiles without gaps', () => {
  const m = tree.mahadashas; near(m.reduce((a, x) => a + x.end - x.start, 0), 120 * YEAR, 1);
  for (let i = 1; i < m.length; i++) assert.equal(m[i].start, m[i - 1].end);
  for (const md of m) {
    near(md.antardashas.reduce((a, x) => a + x.end - x.start, 0), md.end - md.start, 1);
    assert.equal(md.antardashas[0].lord, md.lord, 'first Antardasha is the Mahadasha lord');
    for (const ad of md.antardashas) { near(ad.pratyantardashas.reduce((a, x) => a + x.end - x.start, 0), ad.end - ad.start, 1); assert.equal(ad.pratyantardashas[0].lord, ad.lord); }
  }
});
test('Mahadasha years follow the Vimshottari table', () => { for (const md of tree.mahadashas) near((md.end - md.start) / YEAR, DASHA_YEARS[md.lord], 1e-6); });
test('Birth falls inside the first Mahadasha with the right balance', () => {
  const d = dashaAt(tree, birthUtc); assert.equal(d.mahadasha, tree.startLord); near((tree.mahadashas[0].end - birthUtc) / YEAR, tree.balanceYears, 1e-6);
});
test('Known case: Moon at exactly 0 Aries starts Ketu with the full 7 years', () => { const t = buildDasha(Date.UTC(2000, 0, 1), 0); assert.equal(t.startLord, 'Ketu'); near(t.balanceYears, 7, 1e-9); });
test('Antardasha length = MD years x AD years / 120', () => { const md = tree.mahadashas[1]; const ad = md.antardashas[2]; near((ad.end - ad.start) / YEAR, DASHA_YEARS[md.lord] * DASHA_YEARS[ad.lord] / 120, 1e-6); });
test('dashaAt flips exactly at a boundary', () => { const b = tree.mahadashas[2].start; assert.equal(dashaAt(tree, b - 1).mahadasha, tree.mahadashas[1].lord); assert.equal(dashaAt(tree, b).mahadasha, tree.mahadashas[2].lord); });

// ---- context
const chart = birthChart({ date: '1990-05-15', time: '10:30', timeKnown: true, place: { name: 'Chennai', lat: 13.0827, lon: 80.2707, tz: 'Asia/Kolkata' } });
const chennai = { name: 'Chennai', lat: 13.0827, lon: 80.2707, tz: 'Asia/Kolkata' };
test('Event context has hora, muhurat, dasha, nakshatra', () => {
  const u = localToUtc({ year: 2026, month: 11, day: 26, hour: 10, minute: 35 }, 'Asia/Kolkata'); const c = eventContext(u, chennai, chart, false);
  for (const k of ['hora', 'muhurat', 'weekday', 'mahadasha', 'antardasha', 'pratyantardasha', 'tithi', 'nakshatra', 'lunarPhase']) assert.ok(c[k], k);
  assert.equal(c.weekday, 'Thursday'); assert.equal(c.approximate, false);
});
test('Approximate time assigns no hora or muhurat but keeps dasha', () => {
  const c = eventContext(localToUtc({ year: 2026, month: 11, day: 26, hour: 12 }, 'Asia/Kolkata'), chennai, chart, true);
  assert.equal(c.hora, undefined); assert.equal(c.muhurat, undefined); assert.equal(c.rahuKalam, undefined); assert.ok(c.mahadasha); assert.equal(c.approximate, true);
});
test('Hora ruler on a Thursday at sunrise is Jupiter (day lord)', () => {
  const u = localToUtc({ year: 2026, month: 11, day: 26, hour: 6, minute: 30 }, 'Asia/Kolkata'); assert.equal(eventContext(u, chennai, chart).hora, 'Jupiter');
});
test('Before sunrise belongs to the previous Vedic weekday', () => {
  const u = localToUtc({ year: 2026, month: 11, day: 26, hour: 3 }, 'Asia/Kolkata'); assert.equal(eventContext(u, chennai, chart).weekday, 'Wednesday');
});
test('Without birth details there is no dasha but hora still works', () => {
  const c = eventContext(localToUtc({ year: 2026, month: 11, day: 26, hour: 10 }, 'Asia/Kolkata'), chennai, null); assert.equal(c.mahadasha, undefined); assert.ok(c.hora);
});
test('Context works at a polar location without crashing', () => {
  const c = eventContext(Date.UTC(2026, 5, 21, 12), { name: 'Tromso', lat: 69.65, lon: 18.96, tz: 'Europe/Oslo' }, chart); assert.ok(c.nakshatra); assert.equal(c.hora, undefined);
});

// ---- analytics (synthetic diary where the truth is known)
const mk = (i, over) => ({ id: `e${i}`, kind: 'entry', eventAt: 1700000000000 + i * 3600000, category: 'Business', experience: 'neutral', outcome: null, astro: { hora: 'Mercury', weekday: 'Thursday', localDate: `2026-01-${String(1 + (i % 28)).padStart(2, '0')}`, mahadasha: 'Saturn', antardasha: 'Mercury', pratyantardasha: 'Mercury', rahuKalam: false }, ...over });
const entries = [];
for (let i = 0; i < 10; i++) entries.push(mk(i, { experience: i < 8 ? 'positive' : 'negative', astro: { hora: 'Jupiter', weekday: 'Thursday', localDate: `2026-02-${10 + i}`, mahadasha: 'Saturn', antardasha: 'Mercury', pratyantardasha: 'Mercury', rahuKalam: false } }));
for (let i = 10; i < 20; i++) entries.push(mk(i, { experience: i < 13 ? 'positive' : 'negative', astro: { hora: 'Saturn', weekday: 'Saturday', localDate: `2026-03-${i}`, mahadasha: 'Saturn', antardasha: 'Ketu', pratyantardasha: 'Ketu', rahuKalam: false } }));
test('stats counts unrated entries out', () => { const s = stats([mk(1, { experience: 'unknown' }), mk(2, { experience: 'positive' })]); assert.equal(s.n, 1); assert.equal(s.total, 2); assert.equal(s.rate, 1); });
test('groupBy hora gives exact percentages', () => { const g = Object.fromEntries(groupBy(entries, (e) => e.astro.hora).map((r) => [r.key, r])); near(g.Jupiter.rate, 0.8, 1e-9); near(g.Saturn.rate, 0.3, 1e-9); assert.equal(g.Jupiter.n, 10); });
test('Outcome stays separate from first impression', () => { assert.equal(effectiveExperience(mk(1, { experience: 'positive', outcome: 'negative' })), 'positive'); assert.equal(effectiveExperience(mk(1, { experience: 'positive', outcome: 'pending' })), 'positive'); assert.equal(effectiveExperience(mk(1, { experience: 'unknown' })), null); });
test('Follow-ups and gratitude are excluded from analytics', () => { assert.equal(filterEntries([mk(1, { kind: 'followup' }), mk(2, { kind: 'gratitude' }), mk(4, {kind: 'checkin'}), mk(3)]).length, 1); });
test('bestBy requires the minimum sample', () => { const r = bestBy([...entries, mk(99, { astro: { hora: 'Moon', weekday: 'Monday' }, experience: 'positive' })], 'hora', 'Business'); assert.equal(r.best.key, 'Jupiter'); assert.ok(!r.rows.find((x) => x.key === 'Moon')); });
test('Wilson interval brackets the rate and tightens with n', () => { const a = wilson(8, 10), b = wilson(80, 100); assert.ok(a.low < 0.8 && a.high > 0.8); assert.ok(b.high - b.low < a.high - a.low); });
test('Felt vs outcome', () => { const f = feltVsOutcome([mk(1, { experience: 'positive', outcome: 'positive' }), mk(2, { experience: 'positive', outcome: 'negative' }), mk(3, { experience: 'negative', outcome: 'positive' })]); assert.deepEqual([f.n, f.sameTone, f.betterThanFelt, f.worseThanFelt], [3, 1, 1, 1]); });
test('Insights report data both ways and carry counts', () => {
  const now = 1700000000000 + 21 * 3600000; const list = buildInsights(entries, { days: 3650, now });
  const txt = list.map((i) => i.text).join('\n'); assert.match(txt, /Jupiter/); assert.match(txt, /Saturn/); assert.match(txt, /of 10/);
});
test('Insights do not claim a pattern when nothing stands out', () => {
  const flat = []; for (let i = 0; i < 20; i++) flat.push(mk(i, { experience: i % 2 ? 'positive' : 'negative', astro: { hora: i % 4 < 2 ? 'Sun' : 'Moon', weekday: 'Monday', localDate: `2026-01-${i + 1}` } }));
  assert.ok(!buildInsights(flat, { days: 3650, now: 1700000000000 + 30 * 3600000 }).some((i) => /hora-spread/.test(i.id)));
});
test('Empty diary gives a friendly empty insight', () => assert.equal(buildInsights([], {})[0].id, 'empty'));
test('AI prompt: aggregates only unless text is opted in', () => {
  const a = buildAiPrompt([mk(1, { text: 'SECRET-ABC' })], 'q'); assert.ok(!a.includes('SECRET-ABC'));
  const b = buildAiPrompt([mk(1, { text: 'SECRET-ABC' })], 'q', { includeText: true }); assert.ok(b.includes('SECRET-ABC'));
});

// ---- reports
test('Report totals and text', () => {
  const r = buildReport(entries.map((e, i) => ({ ...e, text: `entry ${i}`, importance: i === 0 ? 'life_changing' : 'normal' })), { from: 0, to: 2e13, title: 'Test report', tz: 'Asia/Kolkata' });
  assert.equal(r.count, 20); assert.equal(r.milestones.length, 1); const t = reportToText(r); assert.match(t, /Entries: 20/); assert.match(t, /Positive: 55%/); assert.match(t, /traditional belief system/);
});
test('CSV escapes quotes and commas', () => { const csv = entriesToCsv([mk(1, { text: 'He said "hi", ok' })]); assert.ok(csv.includes('"He said ""hi"", ok"')); });
test('Preset ranges are consecutive', () => { const q = presetRange('quarterly', new Date(2026, 10, 26)); assert.equal(new Date(q.from).getMonth(), 9); assert.equal(new Date(q.to).getMonth(), 0); const w = presetRange('weekly', new Date(2026, 10, 26)); assert.equal(new Date(w.from).getDay(), 1); });

// ---- lock
await atest('PIN lock accepts the right PIN only and never stores it', async () => {
  const lock = await makeLock('4821'); assert.ok(await checkPin(lock, '4821')); assert.ok(!(await checkPin(lock, '4822'))); assert.ok(!JSON.stringify(lock).includes('4821')); assert.ok(validPin('1234')); assert.ok(!validPin('12ab'));
});
console.log(`\n${passed} passed${process.exitCode ? ' (with failures)' : ''}`);
