// Period reports: built from the diary as text, Markdown or a PDF. No network, no AI.
import { DIMENSIONS, bestBy, filterEntries, groupBy, pct, stats, effectiveExperience, isAnalysable } from './analytics.js';
import { CATEGORIES, EXPERIENCE_LABEL, DISCLAIMER, MIN_SAMPLE } from './constants.js';

const fmtDay = (ms, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(ms));

/** Ranges for the preset report types, in the viewer's local calendar. */
export function presetRange(kind, ref = new Date()) {
  const y = ref.getFullYear(), m = ref.getMonth(), d = ref.getDate();
  switch (kind) {
    case 'daily': return { from: new Date(y, m, d).getTime(), to: new Date(y, m, d + 1).getTime(), title: 'Daily report' };
    case 'weekly': { const dow = (ref.getDay() + 6) % 7; return { from: new Date(y, m, d - dow).getTime(), to: new Date(y, m, d - dow + 7).getTime(), title: 'Weekly report' }; }
    case 'monthly': return { from: new Date(y, m, 1).getTime(), to: new Date(y, m + 1, 1).getTime(), title: 'Monthly report' };
    case 'quarterly': { const q = Math.floor(m / 3) * 3; return { from: new Date(y, q, 1).getTime(), to: new Date(y, q + 3, 1).getTime(), title: 'Quarterly report' }; }
    case 'yearly': return { from: new Date(y, 0, 1).getTime(), to: new Date(y + 1, 0, 1).getTime(), title: `My Year in Review ${y}` };
    default: throw new Error(`Unknown report kind ${kind}`);
  }
}

export function buildReport(entries, { from, to, title, tz }) {
  const all = filterEntries(entries, { from, to });
  const base = stats(all);
  const allInRange = entries.filter((e) => e.eventAt >= from && e.eventAt < to);
  const byCategory = groupBy(all, DIMENSIONS.category.key).sort((a, b) => b.total - a.total);
  const dims = ['hora', 'weekday', 'antardasha'].map((dim) => ({ dim, label: DIMENSIONS[dim].label, rows: groupBy(all, DIMENSIONS[dim].key).sort((a, b) => b.n - a.n) }));
  const milestones = allInRange.filter((e) => e.milestone || e.importance === 'life_changing').sort((a, b) => a.eventAt - b.eventAt);
  const challenges = all.filter((e) => ['negative', 'very_negative'].includes(effectiveExperience(e))).sort((a, b) => a.eventAt - b.eventAt);
  const highlights = all.filter((e) => ['very_positive'].includes(effectiveExperience(e)) || (e.importance !== 'normal' && effectiveExperience(e) === 'positive')).sort((a, b) => a.eventAt - b.eventAt);
  const gratitude = allInRange.filter((e) => e.kind === 'gratitude');
  const pending = all.filter((e) => e.experience === 'unknown' && (!e.outcome || e.outcome === 'pending'));
  return { title, tz, from, to, count: all.length, gratitudeCount: gratitude.length, base, byCategory, dims, milestones, challenges, highlights, pending, entries: [...allInRange].sort((a, b) => a.eventAt - b.eventAt) };
}

const L = (e, tz) => `${fmtDay(e.eventAt, tz)} - ${e.category || 'Gratitude'} - ${EXPERIENCE_LABEL[effectiveExperience(e)] || 'Not rated'}${e.astro?.hora ? ` - ${e.astro.hora} hora` : ''}: ${String(e.text || '').replace(/\s+/g, ' ').slice(0, 240)}`;

export function reportToText(r) {
  const out = [];
  out.push(r.title.toUpperCase(), `${fmtDay(r.from, r.tz)} to ${fmtDay(r.to - 1, r.tz)}`, '');
  out.push(`Entries: ${r.count}. Rated: ${r.base.n}. Positive: ${pct(r.base.rate)}. Neutral: ${r.base.n ? pct(r.base.neu / r.base.n) : '-'}. Negative: ${r.base.n ? pct(r.base.neg / r.base.n) : '-'}.`);
  if (r.gratitudeCount) out.push(`Gratitude notes: ${r.gratitudeCount}.`);
  out.push('', 'BY CATEGORY');
  for (const c of r.byCategory) out.push(`  ${c.key}: ${c.total} entries${c.n ? `, ${pct(c.rate)} positive of ${c.n} rated` : ''}`);
  for (const d of r.dims) {
    if (!d.rows.length) continue;
    out.push('', `BY ${d.label.toUpperCase()}`);
    for (const row of d.rows) out.push(`  ${row.key}: ${row.n} rated, ${pct(row.rate)} positive${row.n < MIN_SAMPLE ? ' (too few entries to read much into)' : ''}`);
  }
  const section = (name, list) => { if (list.length) { out.push('', name); list.forEach((e) => out.push(`  ${L(e, r.tz)}`)); } };
  section('MILESTONES', r.milestones);
  section('ACHIEVEMENTS AND HIGH POINTS', r.highlights);
  section('CHALLENGES', r.challenges);
  section('OUTCOMES STILL PENDING', r.pending);
  out.push('', DISCLAIMER);
  return out.join('\n');
}

// jsPDF's built-in fonts cover Latin text only; other scripts are noted rather than printed as garbage.
const LATIN = /^[\x20-\x7E -ſ‘’“”–—…₹\n]*$/;
const safe = (s) => (LATIN.test(s) ? s : '(entry text is in another script; it is included in the Export file)');

export async function reportToPdf(r) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 16;
  let y = M;
  const ensure = (h) => { if (y + h > 285) { pdf.addPage(); y = M; } };
  const text = (s, { size = 10, bold = false, color = [57, 43, 26], gap = 1.5 } = {}) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(size); pdf.setTextColor(...color);
    for (const line of pdf.splitTextToSize(safe(String(s)), W - 2 * M)) { ensure(size * 0.5); pdf.text(line, M, y); y += size * 0.45 + 0.8; }
    y += gap;
  };
  text('DiarySUTRA', { size: 11, bold: true, color: [137, 96, 28], gap: 0 });
  text(r.title, { size: 20, bold: true, gap: 0 });
  text(`${fmtDay(r.from, r.tz)} to ${fmtDay(r.to - 1, r.tz)}`, { size: 10, color: [90, 90, 90], gap: 4 });
  text(`Entries: ${r.count}   Rated: ${r.base.n}   Positive: ${pct(r.base.rate)}   Neutral: ${r.base.n ? pct(r.base.neu / r.base.n) : '-'}   Negative: ${r.base.n ? pct(r.base.neg / r.base.n) : '-'}`, { size: 11, bold: true, gap: 4 });
  text('By category', { size: 13, bold: true });
  for (const c of r.byCategory) text(`${c.key}: ${c.total} entries${c.n ? `, ${pct(c.rate)} positive of ${c.n} rated` : ''}`);
  for (const d of r.dims) {
    if (!d.rows.length) continue;
    y += 2; text(`By ${d.label.toLowerCase()}`, { size: 13, bold: true });
    for (const row of d.rows) text(`${row.key}: ${row.n} rated, ${pct(row.rate)} positive${row.n < MIN_SAMPLE ? '  (few entries)' : ''}`);
  }
  const section = (name, list) => { if (!list.length) return; y += 2; text(name, { size: 13, bold: true }); list.forEach((e) => text(L(e, r.tz), { size: 9 })); };
  section('Milestones', r.milestones);
  section('Achievements and high points', r.highlights);
  section('Challenges', r.challenges);
  section('Outcomes still pending', r.pending);
  y += 4; text(DISCLAIMER, { size: 8, color: [110, 110, 110] });
  return pdf;
}

export function download(filename, content, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function entriesToCsv(entries) {
  const cols = ['date', 'time', 'category', 'experience', 'outcome', 'importance', 'text', 'mahadasha', 'antardasha', 'pratyantardasha', 'hora', 'muhurat', 'weekday', 'tithi', 'nakshatra', 'lunarPhase', 'rahuKalam', 'yamagandam', 'gulikaKalam', 'abhijit', 'place', 'approximateTime'];
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = [...entries].sort((a, b) => a.eventAt - b.eventAt).map((e) => cols.map((c) => esc({
    date: e.astro?.localDate, time: e.localTime || '', category: e.category, experience: e.experience, outcome: e.outcome, importance: e.importance, text: e.text,
    ...(e.astro || {}), place: e.place?.name, approximateTime: !!e.approximateTime,
  }[c])).join(','));
  return [cols.join(','), ...rows].join('\n');
}
