// DiarySUTRA astronomy: Moon and Sun longitudes, Lahiri ayanamsa, nakshatra, tithi, lunar phase.
// Pure JavaScript, no network calls. Moon: Meeus "Astronomical Algorithms" ch. 47 (all 60 longitude
// terms, about 10 arcseconds). Sun: Meeus ch. 25 low-accuracy series (about 0.01 degree).
// Sidereal = tropical minus Lahiri (Chitrapaksha) ayanamsa.

const RAD = Math.PI / 180;
const norm360 = (x) => ((x % 360) + 360) % 360;

export const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada',
  'Uttara Bhadrapada', 'Revati',
];
export const RASHIS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi',
];

export const julianDay = (utcMs) => utcMs / 86400000 + 2440587.5;

// Delta T (TT - UT) in seconds, rough polynomial; its effect is below 0.01 degree for the Moon.
export function deltaTSeconds(utcMs) {
  const y = 1970 + utcMs / 31556952000;
  if (y >= 2005 && y <= 2050) { const t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
  if (y >= 1986 && y < 2005) { const t = y - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t; }
  if (y >= 1900 && y < 1986) { const t = y - 1920; return 21.2 + 0.84493 * t - 0.0761 * t * t + 0.0020936 * t * t * t; }
  return 69;
}

// [D, M, M', F, coefficient (1e-6 degree)] - Meeus table 47.A, longitude
const MOON_L = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116],
  [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758],
  [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720], [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528],
  [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036], [2, 0, 2, 0, 3994],
  [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689], [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390],
  [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236], [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048],
  [2, 0, 1, -2, -1773], [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110], [3, 0, -1, 0, -892],
  [2, 1, 1, 0, -810], [4, -1, -2, 0, 759], [0, 2, -1, 0, -713], [2, 2, -1, 0, -700], [2, 1, -2, 0, 691],
  [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537], [4, -1, 0, 0, 520], [1, 0, -2, 0, -487],
  [2, 1, 0, -2, -399], [0, 0, 2, -2, -381], [1, 1, 1, 0, 351], [3, 0, -2, 0, -340], [4, 0, -3, 0, 330],
  [2, -1, 2, 0, 327], [0, 2, 1, 0, -323], [1, 1, -1, 0, 299], [2, 0, 3, 0, 294],
];

/** Geocentric tropical longitude of the Moon (degrees, mean equinox of date) at a UTC instant. */
export function moonTropical(utcMs) {
  const jde = julianDay(utcMs + deltaTSeconds(utcMs) * 1000);
  const T = (jde - 2451545) / 36525;
  const T2 = T * T, T3 = T2 * T, T4 = T3 * T;
  const Lp = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000);
  const D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000) * RAD;
  const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000) * RAD;
  const Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000) * RAD;
  const F = norm360(93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000) * RAD;
  const A1 = norm360(119.75 + 131.849 * T) * RAD;
  const A2 = norm360(53.09 + 479264.29 * T) * RAD;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  let sum = 0;
  for (const [d, m, mp, f, c] of MOON_L) {
    const e = Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1;
    sum += c * e * Math.sin(d * D + m * M + mp * Mp + f * F);
  }
  sum += 3958 * Math.sin(A1) + 1962 * Math.sin(Lp * RAD - F) + 318 * Math.sin(A2);
  return norm360(Lp + sum / 1e6);
}

/** Apparent-ish tropical longitude of the Sun (degrees). */
export function sunTropical(utcMs) {
  const jde = julianDay(utcMs + deltaTSeconds(utcMs) * 1000);
  const T = (jde - 2451545) / 36525;
  const L0 = 280.46646 + T * (36000.76983 + T * 0.0003032);
  const M = (357.52911 + T * (35999.05029 - 0.0001537 * T)) * RAD;
  const C = Math.sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T))
    + Math.sin(2 * M) * (0.019993 - 0.000101 * T) + Math.sin(3 * M) * 0.000289;
  const omega = (125.04 - 1934.136 * T) * RAD;
  return norm360(L0 + C - 0.00569 - 0.00478 * Math.sin(omega));
}

/** Lahiri (Chitrapaksha) mean ayanamsa in degrees. */
export function lahiriAyanamsa(utcMs) {
  const years = (utcMs - Date.UTC(2000, 0, 1, 12)) / 31557600000;
  return 23.853 + 0.013969 * years;
}

export const moonSidereal = (utcMs) => norm360(moonTropical(utcMs) - lahiriAyanamsa(utcMs));
export const sunSidereal = (utcMs) => norm360(sunTropical(utcMs) - lahiriAyanamsa(utcMs));

const NAK = 360 / 27;

export function nakshatraOf(siderealLon) {
  const lon = norm360(siderealLon);
  const index = Math.floor(lon / NAK);
  const within = lon - index * NAK;
  return { index, name: NAKSHATRAS[index], pada: Math.floor(within / (NAK / 4)) + 1, fraction: within / NAK };
}

export const rashiOf = (siderealLon) => RASHIS[Math.floor(norm360(siderealLon) / 30)];

/** Tithi from the Moon-Sun elongation: 30 equal parts of 12 degrees. */
export function tithiOf(moonLon, sunLon) {
  const elong = norm360(moonLon - sunLon);
  const number = Math.floor(elong / 12) + 1; // 1..30
  const paksha = number <= 15 ? 'Shukla' : 'Krishna';
  const inPaksha = ((number - 1) % 15) + 1;
  const base = inPaksha === 15 ? (paksha === 'Shukla' ? 'Purnima' : 'Amavasya') : TITHI_NAMES[inPaksha - 1];
  return { number, paksha, name: base, label: `${paksha} ${base}`, elongation: elong };
}

export function lunarPhaseOf(elong) {
  const names = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
  return names[Math.floor(((elong + 22.5) % 360) / 45)];
}
