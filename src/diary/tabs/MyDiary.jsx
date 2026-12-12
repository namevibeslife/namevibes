import DailyCheckIn from '../ui/DailyCheckIn.jsx';
import React, { useMemo, useState } from 'react';
import { CATEGORIES, EXPERIENCES } from '../constants.js';
import EntryForm from '../ui/EntryForm.jsx';
import EntryCard from '../ui/EntryCard.jsx';
import { btnCls, Card, inputCls, inputStyle } from '../ui/common.jsx';

const PAGE = 25;

export default function MyDiary({ data, onSave, onFollowUp, onOutcome }) {
  const { entries, home, chart, editEntry, deleteEntry } = data;
  const [followUpOf, setFollowUpOf] = useState(null);
  const [showGratitude, setShowGratitude] = useState(false);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [exp, setExp] = useState('All');
  const [limit, setLimit] = useState(PAGE);
  const [savedMsg, setSavedMsg] = useState('');

  const byParent = useMemo(() => { const m = new Map(); for (const e of entries) if (e.parentId) { if (!m.has(e.parentId)) m.set(e.parentId, []); m.get(e.parentId).push(e); } return m; }, [entries]);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return entries.filter((e) => !e.parentId).filter((e) => {
      if (cat !== 'All' && e.category !== cat) return false;
      if (exp !== 'All' && e.experience !== exp) return false;
      if (!needle) return true;
      const hay = [e.text, e.category, e.astro?.hora, e.astro?.mahadasha, e.astro?.antardasha, e.astro?.nakshatra, e.astro?.weekday, e.place?.name, ...(byParent.get(e.id) || []).map((f) => f.text)].join(' ').toLowerCase();
      return hay.includes(needle);
    });
  }, [entries, q, cat, exp, byParent]);

  const todaysGratitude = useMemo(() => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: home.tz }).format(new Date());
    return entries.some((e) => e.kind === 'gratitude' && e.astro?.localDate === today);
  }, [entries, home.tz]);

  const handleSave = async (form) => { const saved = await onSave(form); setSavedMsg('Saved'); setTimeout(() => setSavedMsg(''), 2500); setFollowUpOf(null); return saved; };

  return (
    <div className="space-y-4">
      <DailyCheckIn home={home} entries={entries} onSave={handleSave} />
      <EntryForm home={home} chart={chart} onSave={handleSave} />
      <div aria-live="polite" className="text-sm text-green-800 font-semibold h-4">{savedMsg}</div>
      {followUpOf && <div id="ds-followup"><EntryForm home={home} chart={chart} parent={followUpOf} onSave={handleSave} onDone={() => setFollowUpOf(null)} /><button type="button" className="text-xs underline mt-1" onClick={() => setFollowUpOf(null)}>Cancel follow-up</button></div>}

      {!todaysGratitude && (showGratitude
        ? <EntryForm home={home} chart={chart} kind="gratitude" onSave={handleSave} onDone={() => setShowGratitude(false)} />
        : <button type="button" onClick={() => setShowGratitude(true)} className={btnCls}>Record today's gratitude</button>)}

      <Card title="Search my life" subtitle={`${entries.length} entr${entries.length === 1 ? 'y' : 'ies'} saved`}>
        <div className="grid sm:grid-cols-[1fr_auto_auto] gap-2 mb-3">
          <input aria-label="Search my diary" type="search" style={inputStyle} className={inputCls} placeholder="Search words, hora, dasha, place..." value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
          <select aria-label="Filter by category" style={inputStyle} className={inputCls} value={cat} onChange={(e) => setCat(e.target.value)}><option style={inputStyle}>All</option>{CATEGORIES.map((c) => <option key={c} style={inputStyle}>{c}</option>)}</select>
          <select aria-label="Filter by experience" style={inputStyle} className={inputCls} value={exp} onChange={(e) => setExp(e.target.value)}><option style={inputStyle}>All</option>{EXPERIENCES.map((x) => <option key={x.value} value={x.value} style={inputStyle}>{x.label}</option>)}</select>
        </div>
        {filtered.length === 0 ? (
          <p className="text-sm text-gray-600">{entries.length ? 'Nothing matches that search.' : 'Your diary is empty. Write your first entry above; it takes about 15 seconds.'}</p>
        ) : (
          <div className="space-y-2">
            {filtered.slice(0, limit).map((e) => (
              <EntryCard key={e.id} entry={e} onEdit={editEntry} onDelete={deleteEntry} onOutcome={onOutcome} onFollowUp={(x) => { setFollowUpOf(x); setTimeout(() => document.getElementById('ds-followup')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); }}>
                {(byParent.get(e.id) || []).length > 0 && (
                  <div className="mt-2 ml-3 pl-3 border-l-2 border-brand-300 space-y-2">
                    {(byParent.get(e.id) || []).sort((a, b) => a.eventAt - b.eventAt).map((f) => <EntryCard key={f.id} entry={f} onEdit={editEntry} onDelete={deleteEntry} onOutcome={onOutcome} onFollowUp={() => {}} />)}
                  </div>
                )}
              </EntryCard>
            ))}
            {filtered.length > limit && <button type="button" className={btnCls} onClick={() => setLimit(limit + PAGE)}>Show more ({filtered.length - limit} more)</button>}
          </div>
        )}
      </Card>
    </div>
  );
}
