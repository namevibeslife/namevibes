import PatternCharts from '../ui/PatternCharts.jsx';
import { Journey } from '../ui/visuals.jsx';
import React, { useMemo, useState } from 'react';
import { DIMENSIONS, filterEntries, groupBy, isAnalysable, pct, sortByRate, stats, feltVsOutcome, bestBy } from '../analytics.js';
import { CATEGORIES, DISCLAIMER, MIN_SAMPLE } from '../constants.js';
import { Bar, Card, inputCls, inputStyle, Label } from '../ui/common.jsx';

const RANGES = [{ id: 'all', label: 'All time' }, { id: '365', label: 'Past year' }, { id: '90', label: 'Past 90 days' }, { id: '30', label: 'Past 30 days' }];
const SHOWN = ['hora', 'weekday', 'muhurat', 'mahadasha', 'antardasha', 'pratyantardasha', 'nakshatra', 'paksha', 'lunarPhase', 'rahu', 'tithi', 'yamagandam', 'gulika'];

function DimensionCard({ dim, entries, base }) {
  const rows = useMemo(() => {
    const g = groupBy(entries, DIMENSIONS[dim].key);
    return dim === 'weekday' ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => g.find((r) => r.key === d)).filter(Boolean) : sortByRate(g);
  }, [entries, dim]);
  if (!rows.length) return null;
  return (
    <Card title={DIMENSIONS[dim].label} subtitle="Share of experiences that were positive. The thin vertical mark is your overall average.">
      {rows.map((r) => (
        <Bar key={r.key} label={r.key} value={r.n >= MIN_SAMPLE ? r.rate : null} baseline={base.n >= MIN_SAMPLE ? base.rate : null} n={r.n} muted={r.n < MIN_SAMPLE}
          text={r.n ? (r.n < MIN_SAMPLE ? 'Too few entries' : `${pct(r.rate)} (likely ${pct(r.low)} to ${pct(r.high)})`) : 'no rated entries'} />
      ))}
    </Card>
  );
}

export default function MyPatterns({ data }) {
  const { entries } = data;
  const [measure, setMeasure] = useState('experience');
  const [range, setRange] = useState('all');
  const [category, setCategory] = useState('All');
  const [cmpA, setCmpA] = useState('');
  const [cmpB, setCmpB] = useState('');
  const now = Date.now();
  const from = range === 'all' ? null : now - Number(range) * 86400000;
  const scoped = useMemo(() => filterEntries(entries, { category, from, to: now + 86400000 }).map(e => ({...e, experience: measure === 'outcome' ? e.outcome : e.experience, outcome: null})), [entries, category, range, measure]); // eslint-disable-line react-hooks/exhaustive-deps
  const base = useMemo(() => stats(scoped), [scoped]);
  const periods = useMemo(() => groupBy(filterEntries(entries, {}), DIMENSIONS.pratyantardasha.key).map((r) => r.key).sort(), [entries]);
  const cmp = (key) => key ? stats(filterEntries(scoped, { dimension: 'pratyantardasha', value: key })) : null;
  const A = cmp(cmpA), B = cmp(cmpB);
  const fv = useMemo(() => feltVsOutcome(filterEntries(entries, { category, from, to: now + 86400000 })), [entries, category, range]);

  const activities = useMemo(() => CATEGORIES.map((c) => ({ c, r: bestBy(scoped, 'hora', c) })).filter((x) => x.r.best), [scoped]);

  return (
    <div className="space-y-4">
      <Journey entries={entries} />
      <Card>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><Label htmlFor="ds-range">Period</Label><select id="ds-range" style={inputStyle} className={inputCls} value={range} onChange={(e) => setRange(e.target.value)}>{RANGES.map((r) => <option key={r.id} value={r.id} style={inputStyle}>{r.label}</option>)}</select></div>
          <div><Label htmlFor="ds-pcat">Activity</Label><select id="ds-pcat" style={inputStyle} className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}><option style={inputStyle}>All</option>{CATEGORIES.map((c) => <option key={c} style={inputStyle}>{c}</option>)}</select></div>
        </div>
        <div className="mt-3"><Label htmlFor="ds-measure">Analyse</Label><select id="ds-measure" style={inputStyle} className={inputCls} value={measure} onChange={e => setMeasure(e.target.value)}><option value="experience">First impressions</option><option value="outcome">Recorded final outcomes only</option></select></div>
        <p className="text-sm text-gray-800 mt-3" data-testid="pattern-summary"><strong>{base.total}</strong> entr{base.total === 1 ? 'y' : 'ies'}, <strong>{base.n}</strong> rated; {base.n >= MIN_SAMPLE ? <>overall <strong>{pct(base.rate)}</strong> positive.</> : <strong>Keep recording before exploring patterns.</strong>}</p>
        <p className="text-xs text-gray-500 mt-1">{DISCLAIMER} Groups with fewer than {MIN_SAMPLE} rated entries are greyed out.</p>
      </Card>
      <PatternCharts entries={scoped} measure={measure} />
      {SHOWN.filter(d => d !== 'hora').map((d) => <DimensionCard key={d} dim={d} entries={scoped} base={base} />)}

      {activities.length > 0 && (
        <Card title="What works for different activities?" subtitle={`Highest observed positive share by hora, only where there are at least ${MIN_SAMPLE} entries.`}>
          <table className="w-full text-sm"><thead><tr className="text-left text-xs text-gray-600"><th className="py-1">Activity</th><th>Best hora so far</th><th>Positive</th><th>Entries</th></tr></thead>
            <tbody>{activities.map(({ c, r }) => <tr key={c} className="border-t border-brand-200/50"><td className="py-1.5 font-semibold">{c}</td><td>{r.best.key}</td><td>{pct(r.best.rate)} <span className="text-xs text-gray-500">(all {c.toLowerCase()}: {pct(r.base.rate)})</span></td><td>{r.best.n}</td></tr>)}</tbody></table>
        </Card>
      )}

      <Card title="Felt versus actual result" subtitle="Compares how an event first felt with the outcome you later recorded.">
        {fv.n ? <p className="text-sm text-gray-800">Of {fv.n} {fv.n === 1 ? 'entry' : 'entries'} with a recorded outcome: the result matched the first impression in {fv.sameTone}, turned out better in {fv.betterThanFelt} and worse in {fv.worseThanFelt}.</p> : <p className="text-sm text-gray-600">Add follow-ups or set an outcome on an entry to compare what felt right with what happened.</p>}
      </Card>

      <Card title="Compare two Pratyantardasha periods" subtitle="Periods in which you have entries.">
        {periods.length < 2 ? <p className="text-sm text-gray-600">You need entries in at least two different Pratyantardasha periods to compare them.</p> : (
          <>
            <div className="grid sm:grid-cols-2 gap-3">
              {[['Period A', cmpA, setCmpA], ['Period B', cmpB, setCmpB]].map(([lab, val, set]) => <div key={lab}><Label>{lab}</Label><select aria-label={lab} style={inputStyle} className={inputCls} value={val} onChange={(e) => set(e.target.value)}><option value="" style={inputStyle}>Choose</option>{periods.map((p) => <option key={p} style={inputStyle}>{p}</option>)}</select></div>)}
            </div>
            {A && B && (
              <table className="w-full text-sm mt-3" aria-label="Period comparison"><thead><tr className="text-left text-xs text-gray-600"><th></th><th>{cmpA}</th><th>{cmpB}</th></tr></thead>
                <tbody><tr className="border-t border-brand-200/50"><td className="py-1.5">Entries</td><td>{A.total}</td><td>{B.total}</td></tr><tr className="border-t border-brand-200/50"><td className="py-1.5">Rated</td><td>{A.n}</td><td>{B.n}</td></tr><tr className="border-t border-brand-200/50"><td className="py-1.5">Positive</td><td>{A.n >= MIN_SAMPLE ? pct(A.rate) : 'Too few entries'}</td><td>{B.n >= MIN_SAMPLE ? pct(B.rate) : 'Too few entries'}</td></tr><tr className="border-t border-brand-200/50"><td className="py-1.5">Negative</td><td>{A.n >= MIN_SAMPLE ? pct(A.neg / A.n) : '-'}</td><td>{B.n >= MIN_SAMPLE ? pct(B.neg / B.n) : '-'}</td></tr></tbody></table>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
