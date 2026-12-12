import { MIN_SAMPLE } from '../constants.js';
import { PeriodCards } from '../ui/DashaBar.jsx';
import { dashaAt } from '../dasha.js';
import React, { useMemo, useState } from 'react';
import { buildReport, reportToPdf, download, reportToText } from '../reports.js';
import { birthChart } from '../context.js';
import { DASHA_YEARS } from '../dasha.js';
import { validPlace } from '../place.js';
import PlaceField from '../ui/PlaceField.jsx';
import { btnCls, Card, Chip, fmtDate, GREEN, inputCls, inputStyle, Label, primaryBtn } from '../ui/common.jsx';
import { stats, pct, isAnalysable, filterEntries } from '../analytics.js';
import { RASHIS } from '../astro.js';

function BirthForm({ settings, home, onSave, entriesCount, onRecalc }) {
  const b = settings?.birth || {};
  const [date, setDate] = useState(b.date || '');
  const [time, setTime] = useState(b.time || '');
  const [timeKnown, setTimeKnown] = useState(b.timeKnown !== false);
  const [place, setPlace] = useState(b.place || home);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setMsg('');
    if (!date) return setMsg('Enter your date of birth.');
    if (!validPlace(place)) return setMsg('Choose your birth place.');
    if (timeKnown && !time) return setMsg('Enter the time of birth, or tick "I do not know the exact time".');
    setBusy(true);
    try {
      const birth = { date, time: timeKnown ? time : '', timeKnown, place };
      await onSave(birth);
      setMsg(entriesCount ? 'Saved. Use "Recalculate my entries" so older entries pick up the new Dasha periods.' : 'Saved.');
    } catch (err) { setMsg(err?.message || 'Could not save.'); } finally { setBusy(false); }
  };
  return (
    <Card title="Birth details" subtitle="Used only to calculate your Vimshottari Dasha. Stored privately in your account.">
      <form onSubmit={submit} className="space-y-3" aria-label="Birth details">
        <div className="grid sm:grid-cols-2 gap-3">
          <div><Label htmlFor="ds-bdate">Date of birth</Label><input id="ds-bdate" type="date" style={inputStyle} className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} max={new Date().toISOString().slice(0, 10)} />{date && <p className="text-sm font-semibold text-brand-800 mt-2">{new Intl.DateTimeFormat('en-GB', {day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'))}</p>}</div>
          <div><Label htmlFor="ds-btime">Time of birth (local time there)</Label>
            <input id="ds-btime" type="time" style={inputStyle} className={inputCls} value={time} disabled={!timeKnown} onChange={(e) => setTime(e.target.value)} />
            <label className="text-xs text-gray-600 flex items-center gap-1 mt-1"><input type="checkbox" checked={!timeKnown} onChange={(e) => setTimeKnown(!e.target.checked)} /> I do not know the exact time</label></div>
        </div>
        <PlaceField value={place} onChange={setPlace} label="Place of birth" idPrefix="ds-bplace" />
        {!timeKnown && <p className="text-xs text-amber-800 bg-amber-100/60 border border-amber-300 rounded-lg p-2">Without the birth time, noon is used. The Moon moves about 13 degrees in a day, so the period boundaries can be off by months or even years. Treat the Dasha dates as approximate.</p>}
        {msg && <p className="text-sm text-gray-800" role="status">{msg}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className={primaryBtn} style={{ backgroundColor: GREEN }}>{busy ? 'Saving...' : 'Save birth details'}</button>
          {entriesCount > 0 && b.date && <button type="button" onClick={onRecalc} className={btnCls}>Recalculate my entries</button>}
        </div>
      </form>
    </Card>
  );
}

export default function MyDasha({ data, onBirthSave, onRecalc, tz }) {
  const { chart, settings, entries, home } = data;
  const [open, setOpen] = useState({});
  const [reportMsg, setReportMsg] = useState('');
  const now = Date.now();
  const analysable = useMemo(() => entries.filter(isAnalysable), [entries]);
  const statsFor = (from, to) => stats(filterEntries(analysable, { from, to }));

  const makeReport = async (p, title, kind) => {
    const r = buildReport(entries, { from: p.start, to: Math.min(p.end, now + 1), title, tz });
    const slug = title.replace(/[^A-Za-z0-9]+/g, '-');
    if (kind === 'text') download(`${slug}.txt`, reportToText(r));
    else { setReportMsg('Preparing PDF...'); const pdf = await reportToPdf(r); pdf.save(`${slug}.pdf`); setReportMsg(''); }
  };

  return (
    <div className="space-y-4">
      <Card title="My current Dasha" subtitle="Progress and upcoming transitions calculated from your saved birth details."><PeriodCards d={chart ? dashaAt(chart.tree, now) : null} chart={chart} now={now} tz={tz} upcoming /></Card>
      <BirthForm settings={settings} home={home} onSave={onBirthSave} onRecalc={onRecalc} entriesCount={entries.length} />
      <Card title="Where you usually are" subtitle="New entries start with this place; you confirm or change it each time. It also sets the header's Hora and Muhurat.">
        <PlaceField value={home} onChange={(p) => data.updateSettings({ home: { place: p } })} label="Home location" idPrefix="ds-home" />
      </Card>
      {!chart ? (
        <Card><p className="text-sm text-gray-700">Enter your birth details above to see your Mahadasha, Antardasha and Pratyantardasha periods.</p></Card>
      ) : (
        <>
          <Card title="Your birth Moon" subtitle="Lahiri (Chitrapaksha) sidereal zodiac">
            <p className="text-sm text-gray-800">Nakshatra <strong>{chart.nakshatra.name}</strong> pada {chart.nakshatra.pada} · Moon in <strong>{chart.rashi}</strong> · Dasha begins with <strong>{chart.tree.startLord}</strong> ({chart.tree.balanceYears.toFixed(2)} years balance at birth).</p>
            {chart.approximate && <p className="text-xs text-amber-800 mt-1">Birth time not known: these periods are approximate.</p>}
          </Card>
          <Card title="Vimshottari Dasha" subtitle="Tap a Mahadasha to see its Antardashas, and an Antardasha for its Pratyantardashas." >
            <ul className="space-y-1.5">
              {chart.tree.mahadashas.map((md) => {
                const current = now >= md.start && now < md.end; const past = md.end <= now;
                const s = statsFor(md.start, md.end);
                return (
                  <li key={md.start} className={`rounded-xl border ${current ? 'border-green-700/60 bg-green-600/10' : 'border-brand-200/70 bg-white/40'}`}>
                    <button type="button" aria-expanded={!!open[md.start]} onClick={() => setOpen({ ...open, [md.start]: !open[md.start] })} className="w-full text-left p-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-gray-900">{md.lord} <span className="font-normal text-sm text-gray-600">({DASHA_YEARS[md.lord]} yrs)</span> {current && <Chip className="!bg-green-100 !border-green-400">Now</Chip>}</span>
                      <span className="text-xs text-gray-700">{fmtDate(md.start, tz)} to {fmtDate(md.end, tz)}{s.total ? ` · ${s.total} entr${s.total === 1 ? 'y' : 'ies'}${s.n >= MIN_SAMPLE ? `, ${pct(s.rate)} positive` : ''}` : ''}</span>
                    </button>
                    {open[md.start] && (
                      <ul className="px-3 pb-3 space-y-1">
                        {md.antardashas.map((ad) => {
                          const adNow = now >= ad.start && now < ad.end; const adS = statsFor(ad.start, ad.end); const key = `${md.start}-${ad.start}`;
                          return (
                            <li key={ad.start} className={`rounded-lg border ${adNow ? 'border-green-700/50 bg-green-600/5' : 'border-brand-200/50'}`}>
                              <button type="button" aria-expanded={!!open[key]} onClick={() => setOpen({ ...open, [key]: !open[key] })} className="w-full text-left px-2.5 py-2 flex flex-wrap items-center justify-between gap-1 text-sm">
                                <span className="font-semibold">{md.lord} / {ad.lord} {adNow && <Chip className="!bg-green-100 !border-green-400">Now</Chip>}</span>
                                <span className="text-xs text-gray-700">{fmtDate(ad.start, tz)} to {fmtDate(ad.end, tz)}{adS.total ? ` · ${adS.total} entr${adS.total === 1 ? 'y' : 'ies'}${adS.n >= MIN_SAMPLE ? `, ${pct(adS.rate)} positive` : ''}` : ''}</span>
                              </button>
                              {(ad.end <= now) && (
                                <div className="px-2.5 pb-2 flex gap-3 text-xs font-semibold">
                                  <button type="button" className="underline text-brand-700" onClick={() => makeReport(ad, `${md.lord}-${ad.lord} Antardasha completion report`, 'pdf')}>Completion report (PDF)</button>
                                  <button type="button" className="underline text-brand-700" onClick={() => makeReport(ad, `${md.lord}-${ad.lord} Antardasha completion report`, 'text')}>Text</button>
                                </div>
                              )}
                              {open[key] && (
                                <ul className="px-2.5 pb-2 space-y-0.5">
                                  {ad.pratyantardashas.map((pd) => {
                                    const pdNow = now >= pd.start && now < pd.end; const pdS = statsFor(pd.start, pd.end);
                                    return (
                                      <li key={pd.start} className={`text-xs flex flex-wrap justify-between gap-1 py-1 px-2 rounded ${pdNow ? 'bg-green-600/10 font-semibold' : ''}`}>
                                        <span>{md.lord} / {ad.lord} / {pd.lord} {pdNow && '(now)'}</span>
                                        <span>{fmtDate(pd.start, tz)} to {fmtDate(pd.end, tz)}{pdS.total ? ` · ${pdS.total} entr${pdS.total === 1 ? 'y' : 'ies'}` : ''}
                                          {pd.end <= now && <> · <button type="button" className="underline text-brand-700" onClick={() => makeReport(pd, `${md.lord}-${ad.lord}-${pd.lord} Pratyantardasha completion report`, 'pdf')}>Report (PDF)</button></>}</span>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </li>
                          );
                        })}
                        {past && <li className="pt-1 flex gap-3 text-xs font-semibold"><button type="button" className="underline text-brand-700" onClick={() => makeReport(md, `${md.lord} Mahadasha completion archive`, 'pdf')}>Mahadasha archive (PDF)</button><button type="button" className="underline text-brand-700" onClick={() => makeReport(md, `${md.lord} Mahadasha completion archive`, 'text')}>Text</button></li>}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
            {reportMsg && <p className="text-xs text-gray-600 mt-2" role="status">{reportMsg}</p>}
            <p className="text-[11px] text-gray-500 mt-3">The Dasha year is taken as 365.25 days. Other software may use a slightly different year, which can move boundaries by a few days across a long Mahadasha.</p>
          </Card>
        </>
      )}
    </div>
  );
}
