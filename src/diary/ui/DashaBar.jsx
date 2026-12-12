import React, { useEffect, useState } from 'react';
import { nowSnapshot } from '../context.js';
import { dashaAt } from '../dasha.js';
import { fmtDate } from './common.jsx';
import { SYMBOLS } from './visuals.jsx';
import { Link } from 'react-router-dom';
export function PeriodCards({ d, now, tz, chart, upcoming = false }) {
  return <div className="ds-periods">{[['Mahadasha','mahadasha','md'],['Antardasha','antardasha','ad'],['Pratyantardasha','pratyantardasha','pd']].map(([label,key,prefix]) => {
    const start=d?.[prefix+'Start'], end=d?.[prefix+'End'];
    const progress=d ? Math.max(0,Math.min(100,(now-start)/(end-start)*100)) : 0;
    const next=end && chart ? dashaAt(chart.tree,end+1000) : null;
    return <div className="ds-period" key={key}><h3>{label}</h3><span className="ds-period-symbol" aria-hidden="true">{SYMBOLS[d?.[key]] || '✧'}</span><strong>{d?.[key] || 'Not set'}</strong>{d && <><small>{fmtDate(start,tz)} to {fmtDate(end,tz)}</small><progress className="ds-progress" value={progress} max="100" aria-label={label+' progress'}/><small className="mt-2">{Math.floor(progress)}% elapsed</small>{upcoming && <small className="mt-3">{next ? 'Next: '+next[key] : 'Period ends'} on {fmtDate(end,tz)}<br/>{Math.ceil((end-now)/86400000)} days remaining</small>}</>}</div>;
  })}</div>;
}
export default function DashaBar({ chart, place }) {
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),30000);return ()=>clearInterval(t);},[]);
  let snap; try {snap=nowSnapshot(now,place,chart);} catch {snap=null;}
  const d=snap?.dasha,c=snap?.ctx;
  const today=new Intl.DateTimeFormat('en-GB',{timeZone:place.tz,weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now);
  return <section className="rounded-2xl border border-brand-300/70 bg-white/80 p-4 sm:p-6" aria-label="Current astrological periods">
    <div className="flex flex-wrap justify-between gap-2 mb-5"><p className="font-semibold">{today}</p><p className="text-sm text-gray-600">{place.name}</p></div>
    <p className="text-xs uppercase tracking-widest text-brand-800 mb-3">Your current planetary period</p>
    <PeriodCards d={d} now={now} tz={place.tz}/>
    {!chart && <p className="text-sm mt-3">Add your birth details in <Link className="underline font-semibold" to="/diary?tab=dasha">My Dasha</Link> to see your periods.</p>}
    {chart?.approximate && <p className="text-xs mt-3">Birth time unknown: period dates are approximate.</p>}
    <div className="border-t border-brand-200 mt-5 pt-4"><p className="text-xs uppercase tracking-widest text-brand-800 mb-3">Your current time</p><div className="grid grid-cols-2 gap-3">{[['Current Hora',c?.hora,c?.hora ? (c.horaIsDay ? 'Day Hora' : 'Night Hora') : 'Timing unavailable',c?.horaEnd],['Current Muhurat',c?.muhurat,{best:'Traditionally very auspicious',good:'Traditionally auspicious',avoid:'Traditionally unfavourable'}[c?.muhuratQuality],c?.muhuratEnd]].map(([label,value,sub,end])=><div key={label} className="rounded-xl border border-brand-200 bg-brand-50/60 p-4"><p className="text-xs text-gray-600">{label}</p><p className="text-xl sm:text-2xl font-bold text-brand-800 my-1">{SYMBOLS[value]} {value || 'Unavailable'}</p><p className="text-xs text-gray-600">{sub}</p>{end && <p className="text-xs mt-2 text-brand-800">Changes in {Math.max(1,Math.ceil((end-now)/60000))} min</p>}</div>)}</div></div>
    {c && (c.rahuKalam || c.yamagandam || c.gulikaKalam) && <p className="text-xs text-red-800 mt-3">Right now: {[c.rahuKalam && 'Rahu Kalam',c.yamagandam && 'Yamagandam',c.gulikaKalam && 'Gulika Kalam'].filter(Boolean).join(', ')}.</p>}
  </section>;
}
