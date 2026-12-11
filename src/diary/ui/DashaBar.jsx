import React, { useEffect, useState } from 'react';
import { nowSnapshot } from '../context.js';
import { fmtDate } from './common.jsx';
import { Link } from 'react-router-dom';

const Cell = ({ label, value, sub }) => (
  <div className="text-center min-w-0">
    <p className="text-[11px] uppercase tracking-wide text-brand-800/80">{label}</p>
    <p className="font-bold text-gray-900 truncate">{value || '-'}</p>
    {sub && <p className="text-[11px] text-gray-500 truncate">{sub}</p>}
  </div>
);

/** The permanent astrological dashboard shown above every diary tab. */
export default function DashaBar({ chart, place }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  let snap = null;
  try { snap = nowSnapshot(now, place, chart); } catch { snap = null; }
  const d = snap?.dasha, c = snap?.ctx;
  const today = new Intl.DateTimeFormat('en-GB', { timeZone: place.tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(now));
  return (
    <div className="rounded-2xl border border-brand-300/70 bg-white/60 p-3 sm:p-4" role="region" aria-label="Current astrological periods">
      <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
        <p className="text-sm font-bold text-gray-800">{today}</p>
        <p className="text-[11px] text-gray-500">{place.name}</p>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-3">
        <Cell label="Mahadasha" value={d?.mahadasha} sub={d ? `to ${fmtDate(d.mdEnd, place.tz)}` : null} />
        <Cell label="Antardasha" value={d?.antardasha} sub={d ? `to ${fmtDate(d.adEnd, place.tz)}` : null} />
        <Cell label="Pratyantardasha" value={d?.pratyantardasha} sub={d ? `to ${fmtDate(d.pdEnd, place.tz)}` : null} />
        <Cell label="Current Hora" value={c?.hora} sub={c?.hora ? (c.horaIsDay ? 'day hora' : 'night hora') : null} />
        <Cell label="Current Muhurat" value={c?.muhurat} sub={c?.muhuratQuality ? { best: 'very auspicious', good: 'auspicious', avoid: 'to avoid' }[c.muhuratQuality] : null} />
      </div>
      {!chart && <p className="text-xs text-brand-800 mt-2">Add your birth details in <Link to="/diary?tab=dasha" className="underline font-semibold">My Dasha</Link> to see your Mahadasha, Antardasha and Pratyantardasha.</p>}
      {c && (c.rahuKalam || c.yamagandam || c.gulikaKalam) && <p className="text-xs text-red-800 mt-2">Right now: {[c.rahuKalam && 'Rahu Kalam', c.yamagandam && 'Yamagandam', c.gulikaKalam && 'Gulika Kalam'].filter(Boolean).join(', ')}.</p>}
    </div>
  );
}
