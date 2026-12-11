// Vimshottari Dasha from the Moon's sidereal longitude at birth (120-year cycle, year = 365.25 days).
import { nakshatraOf } from './astro.js';

export const DASHA_ORDER = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
export const DASHA_YEARS = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };
const YEAR_MS = 365.25 * 86400000;

const rotate = (lord) => { const i = DASHA_ORDER.indexOf(lord); return [...DASHA_ORDER.slice(i), ...DASHA_ORDER.slice(0, i)]; };

/**
 * Builds the whole Vimshottari tree from birth. Each node: { lord, start, end } in epoch ms.
 * Returns { nakshatra, startLord, balanceYears, mahadashas: [{lord,start,end,antardashas:[{lord,start,end,pratyantardashas:[..]}]}] }
 */
export function buildDasha(birthUtcMs, moonSiderealLon, { cycles = 1 } = {}) {
  const nak = nakshatraOf(moonSiderealLon);
  const startLord = DASHA_ORDER[nak.index % 9];
  const first = DASHA_YEARS[startLord];
  const balanceYears = (1 - nak.fraction) * first;
  // The first mahadasha began before birth: back up by the elapsed part
  let cursor = birthUtcMs - nak.fraction * first * YEAR_MS;
  const mahadashas = [];
  for (let c = 0; c < cycles; c++) {
    for (const lord of rotate(startLord)) {
      const mdYears = DASHA_YEARS[lord];
      const mdStart = cursor;
      const mdEnd = mdStart + mdYears * YEAR_MS;
      const antardashas = [];
      let adCursor = mdStart;
      for (const adLord of rotate(lord)) {
        const adYears = mdYears * DASHA_YEARS[adLord] / 120;
        const adStart = adCursor;
        const adEnd = adStart + adYears * YEAR_MS;
        const pratyantardashas = [];
        let pdCursor = adStart;
        for (const pdLord of rotate(adLord)) {
          const pdEnd = pdCursor + adYears * DASHA_YEARS[pdLord] / 120 * YEAR_MS;
          pratyantardashas.push({ lord: pdLord, start: pdCursor, end: pdEnd });
          pdCursor = pdEnd;
        }
        antardashas.push({ lord: adLord, start: adStart, end: adEnd, pratyantardashas });
        adCursor = adEnd;
      }
      mahadashas.push({ lord, start: mdStart, end: mdEnd, antardashas });
      cursor = mdEnd;
    }
    if (c === 0) { /* later cycles repeat the same order */ }
  }
  return { nakshatra: nak, startLord, balanceYears, mahadashas };
}

const within = (n, ms) => ms >= n.start && ms < n.end;

/** The Mahadasha/Antardasha/Pratyantardasha running at a given instant (null before birth's period or beyond the tree). */
export function dashaAt(tree, ms) {
  const md = tree.mahadashas.find((m) => within(m, ms));
  if (!md) return null;
  const ad = md.antardashas.find((a) => within(a, ms)) || md.antardashas[md.antardashas.length - 1];
  const pd = ad.pratyantardashas.find((p) => within(p, ms)) || ad.pratyantardashas[ad.pratyantardashas.length - 1];
  return {
    mahadasha: md.lord, antardasha: ad.lord, pratyantardasha: pd.lord,
    mdStart: md.start, mdEnd: md.end, adStart: ad.start, adEnd: ad.end, pdStart: pd.start, pdEnd: pd.end,
    label: `${md.lord} / ${ad.lord} / ${pd.lord}`,
    adKey: `${md.lord}/${ad.lord}`,
  };
}
