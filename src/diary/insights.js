// Plain-language observations generated from the diary itself. Every line states how many entries it rests on.
import { DIMENSIONS, bestBy, dayKey, effectiveExperience, feltVsOutcome, filterEntries, groupBy, isAnalysable, pct, stats, toneOf, wilson } from './analytics.js';
import { MIN_SAMPLE, CATEGORIES } from './constants.js';

const strength = (row, base) => {
  if (!row || !base || base.rate == null) return 'early';
  const diff = Math.abs(row.rate - base.rate);
  const clear = row.rate > base.rate ? row.low > base.rate : row.high < base.rate;
  return row.n >= 12 && diff >= 0.15 && clear ? 'stronger' : 'early';
};
const SIGNAL = { stronger: 'a clearer signal, still an association', early: 'an early signal; more entries are needed before calling it a pattern' };

/** @returns {{id:string,text:string,signal:'stronger'|'early'|null}[]} */
export function buildInsights(allEntries, { days = 90, now = Date.now() } = {}) {
  const from = now - days * 86400000;
  const entries = filterEntries(allEntries, { from, to: now + 86400000 });
  const out = [];
  const base = stats(entries);
  if (!entries.length) return [{ id: 'empty', text: `No entries in the last ${days} days yet. Record a few experiences and observations will appear here.`, signal: null }];

  out.push({ id: 'volume', signal: null, text: `In the past ${days} days you recorded ${entries.length} experience${entries.length === 1 ? '' : 's'}${base.n >= MIN_SAMPLE ? `; of the ${base.n} you rated, ${pct(base.rate)} were positive, ${pct(base.neu / base.n)} neutral and ${pct(base.neg / base.n)} negative` : ''}.` });

  // Which hora, weekday, muhurat stood out overall
  for (const dim of ['hora', 'weekday', 'muhurat']) {
    const rows = groupBy(entries, DIMENSIONS[dim].key).filter((r) => r.n >= MIN_SAMPLE).sort((a, b) => b.rate - a.rate);
    if (rows.length >= 2 && base.rate != null) {
      const top = rows[0], low = rows[rows.length - 1];
      if (top.rate - low.rate >= 0.1) {
        const word = dim === 'hora' ? 'planetary hour' : dim === 'muhurat' ? 'muhurat' : 'weekday';
        out.push({ id: `${dim}-spread`, signal: strength(top, base), text: `By ${word}, ${top.key} had the highest share of positive experiences (${pct(top.rate)} of ${top.n}) and ${low.key} the lowest (${pct(low.rate)} of ${low.n}); ${SIGNAL[strength(top, base)]}.` });
      }
    }
  }

  // Category-specific best hora and weekday
  for (const cat of CATEGORIES) {
    for (const dim of ['hora', 'weekday']) {
      const r = bestBy(entries, dim, cat);
      if (r.best && r.base.n >= MIN_SAMPLE * 2 && r.best.rate - r.base.rate >= 0.15) {
        const s = strength(r.best, r.base);
        out.push({ id: `${cat}-${dim}`, signal: s, text: `Your ${cat.toLowerCase()} entries were more often positive on ${dim === 'hora' ? `${r.best.key} hora` : r.best.key} (${pct(r.best.rate)} of ${r.best.n}) than your ${cat.toLowerCase()} entries overall (${pct(r.base.rate)} of ${r.base.n}); ${SIGNAL[s]}.` });
      }
    }
  }

  // Spiritual practice days vs other days (other entries only)
  const byDay = new Map();
  for (const e of entries) { const k = dayKey(e); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e); }
  const withPractice = [], without = [];
  for (const list of byDay.values()) {
    const practice = list.some((e) => e.category === 'Spiritual');
    const rest = list.filter((e) => e.category !== 'Spiritual');
    (practice ? withPractice : without).push(...rest);
  }
  const a = stats(withPractice), b = stats(without);
  if (a.n >= MIN_SAMPLE && b.n >= MIN_SAMPLE && Math.abs(a.rate - b.rate) >= 0.1) {
    out.push({ id: 'spiritual-days', signal: 'early', text: `On days when you recorded a prayer, meditation or other spiritual entry, your other entries were ${pct(a.rate)} positive (${a.n} entries) compared with ${pct(b.rate)} on other days (${b.n} entries); an association only, since many things differ between days.` });
  }

  // Current antardasha vs the one before
  const adGroups = groupBy(entries, DIMENSIONS.antardasha.key).filter((r) => r.n >= MIN_SAMPLE);
  if (adGroups.length >= 2) {
    const sorted = [...adGroups].sort((x, y) => y.rate - x.rate);
    out.push({ id: 'antardasha', signal: strength(sorted[0], base), text: `Across Antardasha periods in this window, ${sorted[0].key} had the highest positive share (${pct(sorted[0].rate)} of ${sorted[0].n}) and ${sorted[sorted.length - 1].key} the lowest (${pct(sorted[sorted.length - 1].rate)} of ${sorted[sorted.length - 1].n}).` });
  }

  // Rahu Kalam
  const rahu = groupBy(entries, DIMENSIONS.rahu.key);
  const inR = rahu.find((r) => r.key === 'During Rahu Kalam'), outR = rahu.find((r) => r.key === 'Outside Rahu Kalam');
  if (inR && outR && inR.n >= MIN_SAMPLE && outR.n >= MIN_SAMPLE) {
    out.push({ id: 'rahu', signal: 'early', text: `Entries made during Rahu Kalam were ${pct(inR.rate)} positive (${inR.n}) versus ${pct(outR.rate)} outside it (${outR.n}). This is reported either way, whether or not it matches tradition.` });
  }

  const fv = feltVsOutcome(allEntries);
  if (fv.n >= MIN_SAMPLE) out.push({ id: 'felt-vs-result', signal: null, text: `For ${fv.n} entries with a recorded outcome, the result ended up better than the first impression ${fv.betterThanFelt} time${fv.betterThanFelt === 1 ? '' : 's'}, worse ${fv.worseThanFelt} time${fv.worseThanFelt === 1 ? '' : 's'}, and about the same ${fv.sameTone}.`});

  out.push({ id: 'ordinary-factors', signal: null, text: 'Before attributing a pattern to timing, consider ordinary factors too: working hours, sleep, who you were with, and the type of activity.' });
  return out;
}

export const SUGGESTED_QUESTIONS = [
  'Which planetary hour has been associated with my most successful business meetings?',
  'How has my life changed since my Antardasha began?',
  'When have I experienced the most financial difficulties?',
  'Which activities are associated with my happiest days?',
  'What differences do I observe between two Pratyantardasha periods?',
  'Have spiritual practices been associated with improved emotional well-being?',
];

/** Text handed to the person's own AI assistant. Aggregates only unless `includeText` is true. */
export function buildAiPrompt(entries, question, { includeText = false, limit = 60 } = {}) {
  const list = entries.filter(isAnalysable);
  const base = stats(list);
  const lines = [];
  lines.push('You are helping me reflect on my own life diary. Describe patterns that are visible in the data below, say how many entries each observation rests on, and do not claim that any planet, hora or period caused an outcome. Also mention ordinary explanations (work hours, sleep, habits, activity type). Report patterns that go against astrological tradition just as readily as those that agree with it.');
  lines.push('');
  lines.push(`My question: ${question || 'Summarise what stands out.'}`);
  lines.push('');
  lines.push(`Entries: ${list.length}; rated ${base.n}; positive share ${pct(base.rate)}.`);
  for (const dim of ['hora', 'weekday', 'muhurat', 'antardasha', 'category']) {
    const rows = groupBy(list, DIMENSIONS[dim].key).sort((a, b) => b.n - a.n).slice(0, 12);
    if (rows.length) lines.push(`${DIMENSIONS[dim].label}: ${rows.map((r) => `${r.key} ${r.n} entries, ${pct(r.rate)} positive`).join('; ')}`);
  }
  if (includeText) {
    lines.push('');
    lines.push(`Most recent entries (up to ${limit}):`);
    for (const e of [...list].sort((a, b) => b.eventAt - a.eventAt).slice(0, limit)) {
      lines.push(`- ${e.astro?.localDate || ''} | ${e.category} | ${effectiveExperience(e) || 'unrated'} | ${e.astro?.hora || '?'} hora | ${e.astro?.mahadasha ? `${e.astro.mahadasha}/${e.astro.antardasha}` : ''} | ${String(e.text || '').slice(0, 300)}`);
    }
  }
  return lines.join('\n');
}
