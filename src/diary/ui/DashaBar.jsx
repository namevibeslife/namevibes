import React, { useEffect, useState } from 'react';
import { nowSnapshot } from '../context.js';
import { dashaAt } from '../dasha.js';
import { computePanchang, formatTime } from '../../utils/panchangEngine.js';
import { localToUtc, utcToLocalParts, toDateInput, toTimeInput, parseLocal } from '../tz.js';
import { fmtDate, inputCls, inputStyle, btnCls } from './common.jsx';
import { SYMBOLS } from './visuals.jsx';
import { Link } from 'react-router-dom';
function PeriodCards({ d, now, tz, chart, browsing }) {
  return <div className="ds-periods">{[['Mahadasha','mahadasha','md'],['Antardasha','antardasha','ad'],['Pratyantardasha','pratyantardasha','pd']].map(([label,key,prefix]) => {
    const start=d?.[prefix+'Start'], end=d?.[prefix+'End'];
    const progress=d ? Math.max(0,Math.min(100,(now-start)/(end-start)*100)) : 0;
    const next=end && chart ? dashaAt(chart.tree,end+1000) : null;
    return <div className="ds-period" key={key}><h3>{label}</h3><span className="ds-period-symbol" aria-hidden="true">{SYMBOLS[d?.[key]] || '✧'}</span><strong>{d?.[key] || 'Not set'}</strong>{d && <><small>{fmtDate(start,tz)} to {fmtDate(end,tz)}</small><progress className="ds-progress" value={progress} max="100" aria-label={label+' progress'}/><small className="mt-2">{Math.floor(progress)}% elapsed</small><small className="mt-3 border-t border-white/30 pt-2">{next ? 'Next: '+next[key] : 'Period ends'} on {fmtDate(end,tz)}<br/>{Math.ceil((end-now)/86400000)} days {browsing ? 'from selected time' : 'remaining'}</small></>}</div>;
  })}</div>;
}
export default function DashaBar({ chart, place }) {
  const [now, setNow] = useState(Date.now());
  const [selection, setSelection] = useState(null);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const localNow = utcToLocalParts(now, place.tz);
  const date = selection?.date || toDateInput(localNow);
  const time = selection?.time || toTimeInput(localNow);
  const browsing = !!selection;
  const instant = browsing ? localToUtc(parseLocal(date, time), place.tz) : now;
  let snap, day;
  try {
    snap = nowSnapshot(instant, place, chart);
    day = computePanchang(parseLocal(date, time), place);
  } catch { snap = null; day = null; }
  const d = chart && instant >= chart.utc ? snap?.dasha : null;
  const c = snap?.ctx;
  const heading = new Intl.DateTimeFormat('en-GB', { timeZone: place.tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(instant);
  const clock = ms => formatTime(ms, place.tz);
  const range = window => `${clock(window.start)} to ${clock(window.end)}${toDateInput(utcToLocalParts(window.end, place.tz)) !== date ? ' (next day)' : ''}`;
  const windows = day && !day.error ? [
    ['Rahu Kalam', day.rahu], ['Yamagandam', day.yamagandam], ['Gulika Kalam', day.gulika],
    ['Brahma Muhurta', day.brahma], ['Abhijit Muhurta', day.abhijit],
    ...(day.durMuhurta || []).map((window, i) => [`Dur Muhurta${day.durMuhurta.length > 1 ? ` ${i + 1}` : ''}`, window]),
  ] : [];
  return <section className="rounded-2xl border border-brand-300/70 bg-white/80 p-4 sm:p-6" aria-label="Current astrological periods">
    <div className="flex flex-wrap justify-between gap-2 mb-4"><p className="font-semibold">{heading}</p><p className="text-sm text-gray-600">{place.name}</p></div>
    <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end mb-4">
      <label className="text-xs font-semibold min-w-0">Explore a date<input aria-label="Explore planetary date" type="date" className={`${inputCls} mt-1`} style={inputStyle} value={date} onChange={e => { if (e.target.value && e.target.validity.valid) setSelection({ date: e.target.value, time: selection?.time || '12:00' }); }} /></label>
      <label className="text-xs font-semibold min-w-0">Time in {place.tz}<input aria-label="Explore planetary time" type="time" className={`${inputCls} mt-1`} style={inputStyle} value={time} onChange={e => { if (e.target.value) setSelection({ date, time: e.target.value }); }} /></label>
      <button type="button" className={`${btnCls} col-span-2 sm:col-span-1`} disabled={!browsing} onClick={() => { setNow(Date.now()); setSelection(null); }}>Back to now</button>
    </div>
    {browsing && <p role="status" className="rounded-lg bg-brand-100/70 text-sm p-3 mb-4">Viewing {fmtDate(instant, place.tz)} at {clock(instant)}. Your saved details and diary entries stay unchanged.</p>}
    <p className="text-xs uppercase tracking-widest text-brand-800 mb-3">{browsing ? 'Your planetary period at the selected time' : 'Your current planetary period'}</p>
    <PeriodCards d={d} now={instant} tz={place.tz} chart={chart} browsing={browsing} />
    {!chart && <p className="text-sm mt-3">Add your birth details in <Link className="underline font-semibold" to="/diary?tab=dasha">My Dasha</Link> to see your periods.</p>}
    {chart && !d && <p className="text-sm mt-3">This date is outside your calculated Dasha timeline. Daily timings are still shown where available.</p>}
    {chart?.approximate && <p className="text-xs mt-3">Birth time unknown: period dates are approximate.</p>}
    <div className="border-t border-brand-200 mt-5 pt-4">
      <p className="text-xs uppercase tracking-widest text-brand-800 mb-3">{browsing ? 'Timings at your selected time' : 'Your current time'}</p>
      <div className="grid grid-cols-2 gap-3">{[
        [browsing ? 'Hora' : 'Current Hora', c?.hora, c?.hora ? (c.horaIsDay ? 'Day Hora' : 'Night Hora') : 'Timing unavailable', c?.horaEnd],
        [browsing ? 'Muhurat' : 'Current Muhurat', c?.muhurat, { best: 'Traditionally very auspicious', good: 'Traditionally auspicious', avoid: 'Traditionally unfavourable' }[c?.muhuratQuality], c?.muhuratEnd],
      ].map(([label, value, sub, end]) => <div key={label} className="rounded-xl border border-brand-200 bg-brand-50/60 p-4">
        <p className="text-xs text-gray-600">{label}</p><p className="text-xl sm:text-2xl font-bold text-brand-800 my-1">{SYMBOLS[value]} {value || 'Unavailable'}</p><p className="text-xs text-gray-600">{sub}</p>
        {end && <p className="text-xs mt-2 text-brand-800">{browsing ? `Ends at ${clock(end)}` : `Changes in ${Math.max(1, Math.ceil((end-now)/60000))} min`}</p>}
      </div>)}</div>
    </div>
    <div className="border-t border-brand-200 mt-5 pt-4">
      <h3 className="font-semibold mb-1">Kaalam &amp; Muhurta for the day</h3>
      <p className="text-xs text-gray-600 mb-3">{fmtDate(instant, place.tz)} &middot; {place.name} &middot; All times in {place.tz}</p>
      {day && !day.error ? <>
        <p className="text-sm mb-3">Sunrise <strong>{clock(day.sunrise)}</strong> &middot; Sunset <strong>{clock(day.sunset)}</strong></p>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">{windows.map(([name, window]) => {
          const applicable = window.applicable !== false;
          const active = applicable && instant >= window.start && instant < window.end;
          return <div key={name} className={`rounded-xl border p-3 ${active ? 'border-brand-500 bg-brand-100/80' : 'border-brand-200 bg-white/50'}`}><p className="text-sm font-semibold">{name}</p><p className="text-xs mt-1">{applicable ? range(window) : 'Traditionally not used on Wednesdays'}</p>{active && <p className="text-xs font-semibold text-brand-800 mt-1">{browsing ? 'At selected time' : 'Active now'}</p>}</div>;
        })}</div>
        <details className="mt-4"><summary className="cursor-pointer font-semibold text-sm">Full day &amp; night Hora and Muhurat schedule</summary>
          <p className="text-xs text-gray-600 mt-2">Sunrise to the following sunrise. Before sunrise, the current Hora and Muhurat belong to the previous Vedic day.</p>
          <div className="grid md:grid-cols-2 gap-5 mt-3">{[['Hora', day.horas], ['Muhurat (Choghadiya)', day.choghadiya]].map(([label, rows]) => <div key={label}><h4 className="font-semibold text-sm mb-2">{label}</h4><ul className="divide-y divide-brand-200/60">{rows.map(row => <li key={row.start} className="py-2 text-xs"><div className="flex justify-between gap-2"><strong>{row.lord || row.name}</strong><span>{row.isDay ? 'Day' : 'Night'}</span></div><p className="mt-1">{range(row)}</p></li>)}</ul></div>)}</div>
        </details>
      </> : <p className="text-sm text-gray-600">Sunrise-based timings are unavailable for this location and date.</p>}
    </div>
  </section>;
}
