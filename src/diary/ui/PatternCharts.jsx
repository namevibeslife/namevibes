import React from 'react';
import { CATEGORIES, EXPERIENCES, MIN_SAMPLE } from '../constants.js';
import { stats } from '../analytics.js';
import { PLANETS, SYMBOLS, COLORS } from './visuals.jsx';
import { Card } from './common.jsx';
const MOOD_COLORS = ['#23845d', '#8caf60', '#9c9c92', '#e0a044', '#c85b5b'];
export default function PatternCharts({ entries, measure }) {
  const description = measure === 'outcome' ? 'Recorded final outcomes' : 'Recorded first impressions';
  const counts = EXPERIENCES.slice(0,5).map(x => entries.filter(e => e.experience === x.value).length);
  const total = counts.reduce((a,b) => a+b,0);
  let cursor=0;
  const stops=counts.map((n,i) => {const start=cursor;cursor+=total ? n/total*100 : 0;return `${MOOD_COLORS[i]} ${start}% ${cursor}%`;});
  return <>
    <Card title="My life experiences" subtitle={`${description} in the selected date range and activity.`}>
      <div className="grid sm:grid-cols-2 gap-6 items-center"><div role="img" aria-label={`${total} rated experiences; breakdown listed alongside`} className="mx-auto w-48 h-48 rounded-full flex items-center justify-center" style={{background:total ? `conic-gradient(${stops.join(',')})` : '#ddd5c4'}}><div className="w-36 h-36 rounded-full bg-[#fffdf7] flex flex-col items-center justify-center"><strong className="text-4xl">{total}</strong><span className="text-xs text-gray-600">Rated experiences</span></div></div><ul className="space-y-3">{EXPERIENCES.slice(0,5).map((x,i)=><li className="flex justify-between gap-3 text-sm" key={x.value}><span><span className="inline-block w-2.5 h-2.5 rounded-full mr-2" style={{background:MOOD_COLORS[i]}}/>{x.label}</span><strong>{counts[i]}{total >= MIN_SAMPLE ? ` (${Math.round(counts[i]/total*100)}%)` : ''}</strong></li>)}</ul></div>
    </Card>
    <Card title="My experiences by Hora" subtitle={`${description}. At least ${MIN_SAMPLE} rated entries per group are needed to show a percentage.`}>
      <div className="space-y-4">{PLANETS.map((p,i)=>{const r=stats(entries.filter(e=>e.astro?.hora===p).map(e=>({...e,outcome:null})));return <div key={p}><div className="flex justify-between text-sm gap-2 mb-1"><span className="font-semibold"><span style={{color:COLORS[i]}}>{SYMBOLS[p]}</span> {p}</span><span>{r.n>=MIN_SAMPLE ? `${Math.round(r.rate*100)}% positive` : r.n ? 'Too few entries' : 'No data yet'} <span className="text-xs text-gray-500">({r.n})</span></span></div><div className="h-3 rounded-full bg-brand-100/70 overflow-hidden"><div className="h-full rounded-full" style={{width:r.n>=MIN_SAMPLE ? `${r.rate*100}%` : 0,background:COLORS[i]}}/></div></div>;})}</div>
    </Card>
    <Card title="Which timings have worked for me?" subtitle={`${description} by activity and Hora. Counts appear in every cell; small groups stay uncoloured.`}>
      <div className="overflow-x-auto"><table className="w-full text-xs min-w-[580px]"><thead><tr><th className="text-left p-2">Activity</th>{PLANETS.map(p=><th className="p-2" key={p}>{p}</th>)}</tr></thead><tbody>{CATEGORIES.map(c=><tr key={c}><th className="text-left p-2">{c}</th>{PLANETS.map(p=>{const r=stats(entries.filter(e=>e.category===c && e.astro?.hora===p).map(e=>({...e,outcome:null})));const enough=r.n>=MIN_SAMPLE;return <td key={p} className="p-0.5"><div className="rounded-lg text-center p-2" style={{background:enough ? (r.rate>=.65 ? '#c7e3ce' : r.rate>=.4 ? '#f2e2b2' : '#f0c9c4') : '#eee9de'}}>{enough ? `${Math.round(r.rate*100)}%` : '—'}<span className="block text-[10px] mt-1">{r.n} rated</span></div></td>;})}</tr>)}</tbody></table></div>
      <p className="text-xs text-gray-600 mt-3">These are observations, not predictions or evidence of causation. Small samples can vary substantially.</p>
    </Card>
  </>;
}
