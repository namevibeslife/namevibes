// Time-zone helpers built on Intl (IANA zones, including historical offsets). No third-party code.

/** Offset (ms) of `timeZone` from UTC at the UTC instant `utcMs`. */
export function tzOffsetMs(utcMs, timeZone) {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const g = (t) => Number(p.find((x) => x.type === t).value);
  const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second'));
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** Local wall-clock date/time in a zone -> UTC epoch ms. Handles DST gaps/overlaps by taking the earlier valid instant. */
export function localToUtc({ year, month, day, hour = 12, minute = 0 }, timeZone) {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  let utc = guess - tzOffsetMs(guess, timeZone);
  utc = guess - tzOffsetMs(utc, timeZone);
  return utc;
}

export function utcToLocalParts(utcMs, timeZone) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(utcMs));
  const g = (t) => Number(p.find((x) => x.type === t).value);
  return { year: g('year'), month: g('month'), day: g('day'), hour: g('hour') % 24, minute: g('minute') };
}

const pad = (n) => String(n).padStart(2, '0');
export const toDateInput = (p) => `${p.year}-${pad(p.month)}-${pad(p.day)}`;
export const toTimeInput = (p) => `${pad(p.hour)}:${pad(p.minute)}`;

export function parseLocal(dateStr, timeStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = (timeStr || '12:00').split(':').map(Number);
  return { year, month, day, hour, minute };
}

export const isValidZone = (z) => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return !!z; } catch { return false; } };
