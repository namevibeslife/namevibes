// Pure analytics over diary entries. Nothing here knows what "should" be good: results come from the data only.
import { MIN_SAMPLE } from './constants.js';

export const isAnalysable = (e) => e.kind !== 'followup' && e.kind !== 'gratitude' && e.kind !== 'checkin';

/** First impression only. Later outcomes are compared separately, never substituted. */
export function effectiveExperience(e) {
  const v = e.experience;
  return !v || v === 'unknown' ? null : v;
}
export const toneOf = (v) => (v === 'very_positive' || v === 'positive' ? 'pos' : v === 'negative' || v === 'very_negative' ? 'neg' : v === 'neutral' ? 'neu' : null);

export function wilson(pos, n, z = 1.96) {
  if (!n) return { low: 0, high: 0 };
  const p = pos / n, z2 = z * z;
  const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)) / (1 + z2 / n);
  return { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

export function stats(entries) {
  let pos = 0, neu = 0, neg = 0;
  for (const e of entries) {
    const t = toneOf(effectiveExperience(e));
    if (t === 'pos') pos++; else if (t === 'neu') neu++; else if (t === 'neg') neg++;
  }
  const n = pos + neu + neg;
  const ci = wilson(pos, n);
  return { n, pos, neu, neg, rate: n ? pos / n : null, low: ci.low, high: ci.high, total: entries.length };
}

export function groupBy(entries, keyFn) {
  const map = new Map();
  for (const e of entries) {
    const k = keyFn(e);
    if (k == null || k === '') continue;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(e);
  }
  return [...map.entries()].map(([key, list]) => ({ key, ...stats(list) }));
}

export const sortByRate = (rows) => [...rows].sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || b.n - a.n);
export const enough = (row, min = MIN_SAMPLE) => row.n >= min;

export const DIMENSIONS = {
  hora: { label: 'Hora (planetary hour)', key: (e) => e.astro?.hora },
  weekday: { label: 'Weekday', key: (e) => e.astro?.weekday },
  muhurat: { label: 'Muhurat (Choghadiya)', key: (e) => e.astro?.muhurat },
  mahadasha: { label: 'Mahadasha', key: (e) => e.astro?.mahadasha },
  antardasha: { label: 'Antardasha', key: (e) => (e.astro?.mahadasha ? `${e.astro.mahadasha} / ${e.astro.antardasha}` : null) },
  pratyantardasha: { label: 'Pratyantardasha', key: (e) => (e.astro?.mahadasha ? `${e.astro.mahadasha} / ${e.astro.antardasha} / ${e.astro.pratyantardasha}` : null) },
  nakshatra: { label: 'Nakshatra', key: (e) => e.astro?.nakshatra },
  paksha: { label: 'Moon fortnight', key: (e) => e.astro?.paksha },
  lunarPhase: { label: 'Lunar phase', key: (e) => e.astro?.lunarPhase },
  rahu: { label: 'Rahu Kalam', key: (e) => (e.astro && e.astro.rahuKalam != null ? (e.astro.rahuKalam ? 'During Rahu Kalam' : 'Outside Rahu Kalam') : null) },
  tithi: { label: 'Tithi', key: e => e.astro?.tithi },
  yamagandam: { label: 'Yamagandam', key: e => e.astro?.yamagandam == null ? null : e.astro.yamagandam ? 'During Yamagandam' : 'Outside Yamagandam' },
  gulika: { label: 'Gulika Kalam', key: e => e.astro?.gulikaKalam == null ? null : e.astro.gulikaKalam ? 'During Gulika Kalam' : 'Outside Gulika Kalam' },
  category: { label: 'Category', key: (e) => e.category },
};

export function filterEntries(entries, { category, from, to, dimension, value } = {}) {
  return entries.filter((e) => {
    if (!isAnalysable(e)) return false;
    if (category && category !== 'All' && e.category !== category) return false;
    if (from != null && e.eventAt < from) return false;
    if (to != null && e.eventAt >= to) return false;
    if (dimension && value && DIMENSIONS[dimension]?.key(e) !== value) return false;
    return true;
  });
}

/** Best hora (or any dimension) within one category; only groups with enough entries are eligible. */
export function bestBy(entries, dimension, category, min = MIN_SAMPLE) {
  const list = filterEntries(entries, { category });
  const base = stats(list);
  const rows = sortByRate(groupBy(list, DIMENSIONS[dimension].key).filter((r) => enough(r, min)));
  return { base, best: rows[0] || null, worst: rows.length > 1 ? rows[rows.length - 1] : null, rows };
}

/** How often a first impression differs from the later outcome. */
export function feltVsOutcome(entries) {
  const done = entries.filter((e) => isAnalysable(e) && e.outcome && e.outcome !== 'pending' && toneOf(e.experience) && toneOf(e.outcome));
  const rows = { n: done.length, sameTone: 0, betterThanFelt: 0, worseThanFelt: 0 };
  const rank = { neg: 0, neu: 1, pos: 2 };
  for (const e of done) {
    const a = rank[toneOf(e.experience)], b = rank[toneOf(e.outcome)];
    if (a === b) rows.sameTone++; else if (b > a) rows.betterThanFelt++; else rows.worseThanFelt++;
  }
  return rows;
}

export const pct = (x) => (x == null ? '-' : `${Math.round(x * 100)}%`);

export function dayKey(e) { return e.astro?.localDate || e.localDate || new Date(e.eventAt).toISOString().slice(0, 10); }
