import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation, Search } from 'lucide-react';
import { PANCHANG_CITIES } from '../../data/panchangCities.js';
import { cityToPlace, devicePlace, geocode, searchCities, validPlace } from '../place.js';
import { inputCls, inputStyle } from './common.jsx';

/**
 * Pick a place: saved/current, built-in cities, search by name (online), this device's location, or type coordinates.
 * Always shows the resolved place and time zone so the person confirms it.
 */
export default function PlaceField({ value, onChange, label = 'Place', idPrefix = 'place' }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [manual, setManual] = useState({ lat: '', lon: '', tz: '' });
  const abort = useRef(null);

  useEffect(() => {
    if (!open || text.trim().length < 2) { setResults(searchCities(text)); return undefined; }
    const local = searchCities(text);
    setResults(local);
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    const timer = setTimeout(async () => {
      setBusy(true); setMsg('');
      try {
        const found = await geocode(text, { signal: ctrl.signal });
        if (!ctrl.signal.aborted) setResults([...local, ...found]);
      } catch (e) { if (!ctrl.signal.aborted) setMsg(local.length ? '' : 'Online place search is not reachable; pick a listed city or enter coordinates below.'); }
      finally { if (!ctrl.signal.aborted) setBusy(false); }
    }, 350);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [text, open]);

  const pick = (p) => { onChange(p); setOpen(false); setText(''); setMsg(''); };
  const useDevice = async () => { setBusy(true); setMsg(''); try { pick(await devicePlace()); } catch (e) { setMsg(e.message); } finally { setBusy(false); } };
  const applyManual = () => {
    const p = { name: `${manual.lat}, ${manual.lon}`, lat: Number(manual.lat), lon: Number(manual.lon), tz: manual.tz.trim() };
    if (!validPlace(p)) { setMsg('Enter latitude (-90 to 90), longitude (-180 to 180, east is positive) and a time zone such as Asia/Kolkata.'); return; }
    pick(p);
  };

  return (
    <div>
      <span className="block text-xs font-semibold text-gray-600 mb-1">{label}</span>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1 text-sm text-gray-800"><MapPin size={14} aria-hidden="true" /> <strong>{value?.name || 'Not set'}</strong></span>
        {value?.tz && <span className="text-xs text-gray-500">({value.tz})</span>}
        <button type="button" onClick={() => setOpen((o) => !o)} className="text-xs font-semibold text-brand-700 underline" aria-expanded={open}>{open ? 'Close' : 'Change'}</button>
      </div>
      {open && (
        <div className="mt-2 border border-brand-200/70 rounded-xl p-3 bg-white/50 space-y-2">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-2.5 text-gray-500" aria-hidden="true" />
            <input id={`${idPrefix}-search`} aria-label="Search for a place" style={inputStyle} className={`${inputCls} pl-8`} placeholder="Search a city or town" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
          </div>
          <ul className="max-h-44 overflow-y-auto divide-y divide-brand-200/50" aria-label="Place results">
            {(text.trim() ? results : PANCHANG_CITIES.slice(0, 9).map(cityToPlace)).map((p, i) => (
              <li key={`${p.name}-${i}`}><button type="button" onClick={() => pick(p)} className="w-full text-left text-sm py-1.5 px-1 hover:bg-brand-100/50">{p.name} <span className="text-xs text-gray-500">{p.tz}</span></button></li>
            ))}
          </ul>
          {busy && <p className="text-xs text-gray-500">Searching...</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={useDevice} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1" style={{ backgroundColor: '#105717' }}><Navigation size={12} aria-hidden="true" /> Use this device's location</button>
          </div>
          <details>
            <summary className="text-xs font-semibold text-brand-700 cursor-pointer">Enter coordinates yourself</summary>
            <div className="grid grid-cols-3 gap-2 mt-2">
              <input aria-label="Latitude" style={inputStyle} className={inputCls} placeholder="Latitude" inputMode="decimal" value={manual.lat} onChange={(e) => setManual({ ...manual, lat: e.target.value })} />
              <input aria-label="Longitude" style={inputStyle} className={inputCls} placeholder="Longitude (E +)" inputMode="decimal" value={manual.lon} onChange={(e) => setManual({ ...manual, lon: e.target.value })} />
              <input aria-label="Time zone" style={inputStyle} className={inputCls} placeholder="Asia/Kolkata" value={manual.tz} onChange={(e) => setManual({ ...manual, tz: e.target.value })} />
            </div>
            <button type="button" onClick={applyManual} className="mt-2 px-3 py-1.5 rounded-lg text-xs font-semibold border border-brand-300 text-brand-800">Use these coordinates</button>
          </details>
          {msg && <p className="text-xs text-red-700" role="alert">{msg}</p>}
        </div>
      )}
    </div>
  );
}
