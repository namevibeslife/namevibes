// "Find a Nakshatra": every stretch of time in which the Moon is in one chosen star.
// Uses the same Drik / Lahiri calculation as the Tithi & Nakshatra card (src/utils/lunarDay.js).
// Pure functions: no React, no clock, no network.
import { nakshatraIndexAt, findNextChange, findPreviousChange } from './lunarDay.js';
import { localToUtc } from '../diary/tz.js';
import { localDateParts } from './panchangEngine.js';

const H = 3600000;
const DAY = 24 * H;
// A star lasts about 20 to 27 hours, so a 6 hour step can never jump over a whole visit.
const SCAN_STEP = 6 * H;
// The Moon needs about 27.3 days to come back to the same star (never less than about 26 days after it left).
const MIN_GAP_DAYS = 24;

/**
 * The first visit of star `index` (0..26) that has not finished before `fromMs`.
 * Returns { start, end } in ms, or null if none is found within `maxDays`.
 */
export function nextNakshatraVisit(index, fromMs, maxDays = 30) {
  const at = (ms) => nakshatraIndexAt(ms);
  for (let u = fromMs; u <= fromMs + maxDays * DAY; u += SCAN_STEP) {
    if (at(u) !== index) continue;
    const start = findPreviousChange(u, at) ?? u;
    const end = findNextChange(u, at);
    if (end == null) return null;
    return { start, end };
  }
  return null;
}

/** All visits of star `index` that overlap [fromMs, toMs). Visits that began earlier or end later are included whole. */
export function nakshatraVisits(index, fromMs, toMs) {
  const out = [];
  let cursor = fromMs;
  while (cursor < toMs) {
    const v = nextNakshatraVisit(index, cursor);
    if (!v || v.start >= toMs) break;
    out.push(v);
    cursor = v.end + MIN_GAP_DAYS * DAY;
  }
  return out;
}

/** Local calendar dates ({year, month, day}) that the visit touches in `tz`, in order. */
export function datesTouched(visit, tz) {
  const first = localDateParts(visit.start, tz);
  const last = localDateParts(visit.end - 1, tz); // the last millisecond still inside the star
  const out = [];
  let t = Date.UTC(first.year, first.month - 1, first.day);
  const stop = Date.UTC(last.year, last.month - 1, last.day);
  while (t <= stop) {
    const d = new Date(t);
    out.push({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() });
    t += DAY;
  }
  return out;
}

/** [start, end) of a calendar month (month 1..12) as local midnights in `tz`. */
export function monthBounds(year, month, tz) {
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  return [localToUtc({ year, month, day: 1, hour: 0, minute: 0 }, tz), localToUtc({ year: next.y, month: next.m, day: 1, hour: 0, minute: 0 }, tz)];
}
