// Works out everything the diary records automatically for an event time and place.
import { computePanchang, currentVedicDate, findCurrent, WEEKDAYS } from '../utils/panchangEngine.js';
import { moonSidereal, sunSidereal, nakshatraOf, rashiOf, tithiOf, lunarPhaseOf } from './astro.js';
import { buildDasha, dashaAt } from './dasha.js';
import { localToUtc, utcToLocalParts } from './tz.js';

const inside = (w, ms) => !!w && ms >= w.start && ms < w.end;

/** Birth details -> { utc, moon, tree } or null. `time` may be empty: noon is used and `approximate` is set. */
export function birthChart(birth) {
  if (!birth?.date || !birth.place || birth.place.lat == null) return null;
  const [year, month, day] = birth.date.split('-').map(Number);
  const [hour, minute] = (birth.timeKnown !== false && birth.time ? birth.time : '12:00').split(':').map(Number);
  const utc = localToUtc({ year, month, day, hour, minute }, birth.place.tz);
  const moon = moonSidereal(utc);
  return { utc, moon, tree: buildDasha(utc, moon), approximate: birth.timeKnown === false || !birth.time, rashi: rashiOf(moon), nakshatra: nakshatraOf(moon) };
}

/**
 * The automatic record for one event.
 * @param utcMs   the event instant
 * @param place   { lat, lon, tz }
 * @param chart   result of birthChart() or null
 * @param approximate  true when the exact time is unknown: hora, muhurat and time windows are NOT assigned
 */
export function eventContext(utcMs, place, chart, approximate = false) {
  const local = utcToLocalParts(utcMs, place.tz);
  const calendarWeekday = new Date(Date.UTC(local.year, local.month - 1, local.day)).getUTCDay();
  const base = { approximate, weekday: WEEKDAYS[calendarWeekday], localDate: `${local.year}-${String(local.month).padStart(2, '0')}-${String(local.day).padStart(2, '0')}` };
  const dasha = chart ? dashaAt(chart.tree, utcMs) : null;
  if (dasha) Object.assign(base, { mahadasha: dasha.mahadasha, antardasha: dasha.antardasha, pratyantardasha: dasha.pratyantardasha });
  if (approximate) return base;

  const moon = moonSidereal(utcMs);
  const sun = sunSidereal(utcMs);
  const nak = nakshatraOf(moon);
  const tithi = tithiOf(moon, sun);
  Object.assign(base, {
    nakshatra: nak.name, pada: nak.pada, moonRashi: rashiOf(moon), tithi: tithi.label, paksha: tithi.paksha, lunarPhase: lunarPhaseOf(tithi.elongation),
  });

  const vedic = currentVedicDate({ lat: place.lat, lon: place.lon }, place.tz, utcMs);
  const day = computePanchang(vedic, { lat: place.lat, lon: place.lon });
  if (day.error) return base; // polar day or night: no sunrise-based timings
  const hi = findCurrent(day.horas, utcMs);
  const ci = findCurrent(day.choghadiya, utcMs);
  Object.assign(base, {
    weekday: day.weekdayName, // the Vedic day runs sunrise to sunrise
    hora: hi >= 0 ? day.horas[hi].lord : null,
    horaEnd: hi >= 0 ? day.horas[hi].end : null,
    muhuratEnd: ci >= 0 ? day.choghadiya[ci].end : null,
    horaIsDay: hi >= 0 ? day.horas[hi].isDay : null,
    muhurat: ci >= 0 ? day.choghadiya[ci].name : null,
    muhuratQuality: ci >= 0 ? day.choghadiya[ci].quality : null,
    rahuKalam: inside(day.rahu, utcMs),
    yamagandam: inside(day.yamagandam, utcMs),
    gulikaKalam: inside(day.gulika, utcMs),
    abhijit: day.abhijit.applicable && inside(day.abhijit, utcMs),
    durMuhurat: (day.durMuhurta || []).some((w) => inside(w, utcMs)),
  });
  return base;
}

/** Full current picture for the permanent header. */
export function nowSnapshot(nowMs, place, chart) {
  const ctx = eventContext(nowMs, place, chart, false);
  const dasha = chart ? dashaAt(chart.tree, nowMs) : null;
  return { ctx, dasha };
}
