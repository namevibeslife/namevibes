// Tithi, Nakshatra and Moon phase, calculated in-house from the Sun and Moon positions given by the
// free "astronomy-engine" package (no network, no API key). Pure functions: no React, no clock.
//
//   Tithi     = floor((Moon longitude - Sun longitude) / 12) + 1          (1..30; 1-15 Shukla, 16-30 Krishna)
//   Nakshatra = floor(Moon sidereal longitude / (360/27)) + 1             (1..27), pada = quarter of that star
//   Sidereal  = tropical longitude of date - Lahiri ayanamsa
//
// "Of the day" always means the value running at local sunrise, as in a printed panchang. This file does
// not touch the Hora/Muhurat engine; callers pass in sunrise/sunset times taken from computePanchang().
import * as Astronomy from 'astronomy-engine';
import { lahiriAyanamsa } from '../diary/astro.js';

export const NAKSHATRA_SPAN = 360 / 27; // 13.3333 degrees
const MIN = 60000;
const norm = (x) => ((x % 360) + 360) % 360;

/** Sun and Moon at one instant (ms since 1970, UTC). All angles in degrees. */
export function sunMoonAt(ms) {
  const date = new Date(ms);
  const moon = Astronomy.EclipticGeoMoon(date).lon; // true ecliptic of date
  const sun = Astronomy.SunPosition(date).elon;     // apparent, true ecliptic of date
  const ayanamsa = lahiriAyanamsa(ms);
  return {
    moonTropical: norm(moon),
    sunTropical: norm(sun),
    ayanamsa,
    moonSidereal: norm(moon - ayanamsa),
    elongation: norm(moon - sun), // 0 = new moon, 180 = full moon
  };
}

/** 0..29 (add 1 for the tithi number). */
export const tithiIndexAt = (ms) => Math.floor(sunMoonAt(ms).elongation / 12);
/** 0..26 (add 1 for the nakshatra number). */
export const nakshatraIndexAt = (ms) => Math.floor(sunMoonAt(ms).moonSidereal / NAKSHATRA_SPAN);

/**
 * Time (ms) at which indexFn(ms) first differs from its value at `fromMs`: a 15-minute scan to bracket the
 * change, then bisection down to about a millisecond. Returns null if nothing changes within maxHours.
 */
export function findNextChange(fromMs, indexFn, maxHours = 40) {
  const step = 15 * MIN;
  const start = indexFn(fromMs);
  let lo = fromMs;
  let hi = fromMs;
  for (let t = fromMs + step; t <= fromMs + maxHours * 60 * MIN; t += step) {
    if (indexFn(t) !== start) { hi = t; break; }
    lo = t;
  }
  if (hi === fromMs) return null;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (indexFn(mid) === start) lo = mid; else hi = mid;
  }
  return Math.round(hi);
}

/** Mirror image: when the segment that contains `fromMs` began. */
export function findPreviousChange(fromMs, indexFn, maxHours = 40) {
  const step = 15 * MIN;
  const start = indexFn(fromMs);
  let hi = fromMs;
  let lo = fromMs;
  for (let t = fromMs - step; t >= fromMs - maxHours * 60 * MIN; t -= step) {
    if (indexFn(t) !== start) { lo = t; break; }
    hi = t;
  }
  if (lo === fromMs) return null;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (indexFn(mid) === start) hi = mid; else lo = mid;
  }
  return Math.round(lo);
}

/** Moon phase at an instant: waxing/waning, percent of the disc lit, and the elongation. */
export function moonPhaseAt(ms) {
  const { elongation } = sunMoonAt(ms);
  const fraction = Astronomy.Illumination(Astronomy.Body.Moon, new Date(ms)).phase_fraction; // 0..1
  return { waxing: elongation < 180, fraction, percent: Math.round(fraction * 100), elongation };
}

/**
 * Everything the daily card shows for one Vedic day [sunrise, nextSunrise).
 *  - tithis: the tithi running at sunrise with its end time, then any tithi that begins before the next
 *    sunrise (up to three: a short tithi can be squeezed in), each with start and end.
 *  - nakshatra: the star running at sunrise with its pada and end time.
 *  - moon: phase at sunrise.
 */
export function lunarDay(sunriseMs, nextSunriseMs) {
  const tithis = [];
  let t = sunriseMs;
  for (let n = 0; n < 4; n++) {
    const number = tithiIndexAt(t) + 1;
    const end = findNextChange(t, tithiIndexAt);
    tithis.push({ number, start: n === 0 ? null : t, end });
    if (end == null || end >= nextSunriseMs) break;
    t = end + 1000; // one second into the next tithi
  }

  const s = sunMoonAt(sunriseMs);
  const nakIndex = Math.floor(s.moonSidereal / NAKSHATRA_SPAN);
  const within = s.moonSidereal - nakIndex * NAKSHATRA_SPAN;
  const nakshatra = {
    number: nakIndex + 1,
    pada: Math.min(4, Math.floor(within / (NAKSHATRA_SPAN / 4)) + 1),
    end: findNextChange(sunriseMs, nakshatraIndexAt),
  };

  return { tithis, nakshatra, moon: moonPhaseAt(sunriseMs), sidereal: { moon: s.moonSidereal, ayanamsa: s.ayanamsa } };
}

// ---------- "Coming up" ----------
//
// Rules (shown to the user in the app):
//  - Purnima, Amavasya, Ekadashi (tithi 11 and 26), Chaturthi (4 and 19): the day on which the tithi is
//    running at sunrise. If the same tithi is running at two sunrises in a row, the first day is listed.
//    If a tithi begins after one sunrise and ends before the next (so it never meets a sunrise), it is
//    listed on the day it falls and marked `kshaya`.
//  - Pradosham (tithi 13 and 28): the day on which the tithi is running during the pradosha window, taken as
//    sunset until 96 minutes after sunset. If two consecutive evenings both touch it, the one with the longer overlap.
// Local almanacs and traditions differ on some of these dates, so the screen says to follow one's own panchang.

export const OBSERVANCES = [
  { key: 'purnima', tithis: [15], basis: 'sunrise' },
  { key: 'amavasya', tithis: [30], basis: 'sunrise' },
  { key: 'ekadashi', tithis: [11, 26], basis: 'sunrise' },
  { key: 'chaturthi', tithis: [4, 19], basis: 'sunrise' },
  { key: 'pradosham', tithis: [13, 28], basis: 'pradosha' },
];
export const PRADOSHA_MINUTES = 96;

/**
 * @param days consecutive Vedic days, each { date, sunrise, sunset, nextSunrise } (ms). days[0] is context only
 *             (it lets the first listed day know whether a tithi was already running the day before); days
 *             from days[1] on are reported.
 * @returns { [key]: [{ date, number, kshaya }] } sorted by date.
 */
export function upcomingObservances(days) {
  const sunriseTithi = days.map((d) => tithiIndexAt(d.sunrise) + 1);
  const out = {};

  for (const obs of OBSERVANCES) {
    const hits = [];
    if (obs.basis === 'sunrise') {
      for (let i = 1; i < days.length; i++) {
        const number = sunriseTithi[i];
        if (obs.tithis.includes(number)) {
          if (sunriseTithi[i - 1] !== number) hits.push({ date: days[i].date, number, kshaya: false });
          continue;
        }
        const followingSunrise = i + 1 < days.length ? sunriseTithi[i + 1] : tithiIndexAt(days[i].nextSunrise) + 1;
        for (const target of obs.tithis) {
          const before = ((target + 28) % 30) + 1; // target - 1, wrapping 1 -> 30
          const after = (target % 30) + 1;          // target + 1, wrapping 30 -> 1
          if (number === before && followingSunrise === after) hits.push({ date: days[i].date, number: target, kshaya: true });
        }
      }
    } else {
      const found = [];
      for (let i = 1; i < days.length; i++) {
        const from = days[i].sunset;
        const to = from + PRADOSHA_MINUTES * MIN;
        for (const probe of [from, to]) {
          const number = tithiIndexAt(probe) + 1;
          if (!obs.tithis.includes(number)) continue;
          const span = {
            start: findPreviousChange(probe, tithiIndexAt) ?? -Infinity,
            end: findNextChange(probe, tithiIndexAt) ?? Infinity,
          };
          const overlap = Math.min(span.end, to) - Math.max(span.start, from);
          if (!found.some((f) => f.i === i)) found.push({ i, number, overlap, date: days[i].date });
        }
      }
      for (const f of found) {
        const last = hits[hits.length - 1];
        if (last && last.number === f.number && last.i === f.i - 1) {
          if (f.overlap > last.overlap) hits[hits.length - 1] = { date: f.date, number: f.number, kshaya: false, overlap: f.overlap, i: f.i };
        } else hits.push({ date: f.date, number: f.number, kshaya: false, overlap: f.overlap, i: f.i });
      }
    }
    out[obs.key] = hits.map(({ date, number, kshaya }) => ({ date, number, kshaya }));
  }
  return out;
}
