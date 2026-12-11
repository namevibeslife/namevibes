import React, { useMemo, useState } from 'react';
import { effectiveExperience } from '../analytics.js';
import { Chip, ExperienceBadge, fmtDate, btnCls, Card } from '../ui/common.jsx';

export default function MyTimeline({ data }) {
  const { entries } = data;
  const [only, setOnly] = useState('milestones'); // milestones | all
  const list = useMemo(() => entries.filter((e) => (only === 'all' ? true : e.milestone || e.importance === 'life_changing' || e.importance === 'important')).sort((a, b) => b.eventAt - a.eventAt), [entries, only]);
  const byParent = useMemo(() => { const m = new Map(); for (const e of entries) if (e.parentId) { (m.get(e.parentId) || m.set(e.parentId, []).get(e.parentId)).push(e); } return m; }, [entries]);
  const years = useMemo(() => { const m = new Map(); for (const e of list.filter((x) => !x.parentId)) { const y = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: e.place?.tz }).format(new Date(e.eventAt)); (m.get(y) || m.set(y, []).get(y)).push(e); } return [...m.entries()]; }, [list]);

  return (
    <div className="space-y-4">
      <div className="flex gap-2" role="group" aria-label="Timeline filter">
        <button type="button" aria-pressed={only === 'milestones'} onClick={() => setOnly('milestones')} className={`${btnCls} ${only === 'milestones' ? '!bg-brand-100' : ''}`}>Milestones and important events</button>
        <button type="button" aria-pressed={only === 'all'} onClick={() => setOnly('all')} className={`${btnCls} ${only === 'all' ? '!bg-brand-100' : ''}`}>Everything</button>
      </div>
      {years.length === 0 ? (
        <Card><p className="text-sm text-gray-700">{entries.length ? 'No milestones or important events yet. Mark an entry as Important, Life changing, or "Keep as a life milestone" and it will appear here.' : 'Your timeline starts with your first entry.'}</p></Card>
      ) : years.map(([year, items]) => (
        <section key={year} aria-label={`Year ${year}`}>
          <h3 className="text-xl font-bold text-gray-800 mb-2">{year}</h3>
          <ol className="border-l-2 border-brand-300 ml-2 space-y-3">
            {items.map((e) => {
              const chain = (byParent.get(e.id) || []).sort((a, b) => a.eventAt - b.eventAt);
              const a = e.astro || {};
              return (
                <li key={e.id} className="ml-4 relative">
                  <span className="absolute -left-[22px] top-1.5 h-3 w-3 rounded-full bg-brand-500 border-2 border-white" aria-hidden="true" />
                  <p className="text-xs font-semibold text-gray-600">{fmtDate(e.eventAt, e.place?.tz)}{a.mahadasha && <> · {a.mahadasha} / {a.antardasha}</>}{a.hora && <> · {a.hora} Hora</>}</p>
                  <div className="flex flex-wrap items-center gap-1.5 my-0.5">{e.kind !== 'gratitude' && <Chip>{e.category}</Chip>}<ExperienceBadge value={effectiveExperience(e) || e.experience} />{e.milestone && <Chip className="!bg-purple-100 !border-purple-300">Milestone</Chip>}</div>
                  <p className="text-sm text-gray-900 whitespace-pre-wrap break-words">{e.text}</p>
                  {chain.length > 0 && (
                    <ul className="mt-1 ml-2 pl-3 border-l border-brand-300/70 space-y-1">
                      {chain.map((f) => <li key={f.id} className="text-xs text-gray-700"><strong>{fmtDate(f.eventAt, f.place?.tz)}</strong>: {f.text}</li>)}
                    </ul>
                  )}
                  {e.outcome && e.outcome !== 'pending' && <p className="text-xs mt-1">Final outcome: <ExperienceBadge value={e.outcome} /></p>}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
