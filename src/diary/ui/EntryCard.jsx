import PlaceField from './PlaceField.jsx';
import { utcToLocalParts, toDateInput, toTimeInput } from '../tz.js';
import { validPlace } from '../place.js';
import React, { useState } from 'react';
import { CATEGORIES, EXPERIENCES, IMPORTANCE, IMPORTANCE_LABEL } from '../constants.js';
import { Chip, ExperienceBadge, fmtDateTime, inputCls, inputStyle } from './common.jsx';

export default function EntryCard({ entry: e, children: followUps, onFollowUp, onEdit, onDelete, onOutcome, readOnly }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const a = e.astro || {};
  const when = e.approximateTime ? `${new Intl.DateTimeFormat('en-GB', { timeZone: e.place?.tz, day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(e.eventAt))} (time approximate)` : fmtDateTime(e.eventAt, e.place?.tz);
  const startEdit = () => { setError(''); const local = utcToLocalParts(e.eventAt, e.place.tz); setDraft({ date: toDateInput(local), time: e.approximateTime ? '' : toTimeInput(local), place: e.place, text: e.text, category: e.category, experience: e.experience, importance: e.importance || 'normal' }); setEditing(true); };
  const save = async () => { if (!draft.text.trim() || !draft.date || !validPlace(draft.place)) { setError('Add text, a valid date and a location.'); return; } setBusy(true);setError('');try { await onEdit(e.id, { ...draft, text: draft.text.trim(), milestone: e.milestone || draft.importance === 'life_changing' }); setEditing(false); } catch(err) {setError(err.message || 'Could not save changes.');} finally {setBusy(false);} };

  return (
    <article className="border border-brand-200/70 rounded-2xl p-4 sm:p-5 bg-white/75" aria-label={`Entry on ${when}`}>
      <div className="flex flex-wrap items-center gap-1.5 mb-1">
        <span className="text-xs font-semibold text-gray-700">{when}</span>
        {e.kind === 'gratitude' ? <Chip>Gratitude</Chip> : <><Chip>{e.category}</Chip><ExperienceBadge value={e.experience} /></>}
        {e.outcome && e.outcome !== 'pending' && <span className="text-xs text-gray-600">→ outcome: <ExperienceBadge value={e.outcome} /></span>}
        {e.importance && e.importance !== 'normal' && <Chip className="!bg-amber-100 !border-amber-300">{IMPORTANCE_LABEL[e.importance]}</Chip>}
        {e.milestone && <Chip className="!bg-purple-100 !border-purple-300">Milestone</Chip>}
        {e.kind === 'checkin' && <Chip>Daily check-in{e.energy ? ' / ' + e.energy + ' energy' : ''}</Chip>}
        {e.parentId && <Chip>Follow-up</Chip>}
      </div>
      {editing ? (
        <div className="space-y-2">
          <textarea aria-label="Edit entry text" rows={3} style={inputStyle} className={inputCls} value={draft.text} onChange={(x) => setDraft({ ...draft, text: x.target.value })} />
          <div className="grid grid-cols-3 gap-2">
            <select aria-label="Category" style={inputStyle} className={inputCls} value={draft.category} onChange={(x) => setDraft({ ...draft, category: x.target.value })}>{CATEGORIES.map((c) => <option key={c} style={inputStyle}>{c}</option>)}</select>
            <select aria-label="Experience" style={inputStyle} className={inputCls} value={draft.experience} onChange={(x) => setDraft({ ...draft, experience: x.target.value })}>{EXPERIENCES.map((x) => <option key={x.value} value={x.value} style={inputStyle}>{x.label}</option>)}</select>
            <select aria-label="Importance" style={inputStyle} className={inputCls} value={draft.importance} onChange={(x) => setDraft({ ...draft, importance: x.target.value })}>{IMPORTANCE.map((x) => <option key={x.value} value={x.value} style={inputStyle}>{x.label}</option>)}</select>
          </div>
          <div className="flex gap-2"><button type="button" disabled={busy} onClick={save} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-green-800">Save changes</button><button type="button" onClick={() => setEditing(false)} className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-brand-300">Cancel</button></div>
          <div className="grid sm:grid-cols-2 gap-2"><label className="text-xs">Event date<input type="date" aria-label="Edit event date" value={draft.date} onChange={x => setDraft({...draft,date:x.target.value})} className={inputCls} style={inputStyle}/></label><label className="text-xs">Event time (leave blank if unknown)<input type="time" aria-label="Edit event time" value={draft.time} onChange={x => setDraft({...draft,time:x.target.value})} className={inputCls} style={inputStyle}/></label></div><PlaceField value={draft.place} onChange={place => setDraft({...draft,place})} idPrefix={`edit-${e.id}`} label="Event location"/><p className="text-xs text-gray-500">Saving recalculates the planetary snapshot for this event.</p>{error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        </div>
      ) : (
        <>
          <p className="text-base leading-relaxed text-gray-900 whitespace-pre-wrap break-words">{e.text}</p>
          {e.photo && <img src={e.photo} alt="Attached to this entry" className="mt-2 max-h-40 rounded-lg" />}
          <dl className="ds-snapshot">{[['Mahadasha', a.mahadasha], ['Antardasha', a.antardasha], ['Pratyantardasha', a.pratyantardasha], ['Hora', a.hora], ['Muhurat', a.muhurat], ['Weekday', a.weekday]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not assigned'}</dd></div>)}</dl>
          {(a.mahadasha || a.hora) && (
            <p className="text-[11px] text-gray-600 mt-2 leading-relaxed">
              {a.mahadasha && <>{a.mahadasha} / {a.antardasha} / {a.pratyantardasha} · </>}
              {a.hora && <>{a.hora} Hora · </>}{a.muhurat && <>{a.muhurat} Muhurat · </>}{a.weekday}
              {a.tithi && <> · {a.tithi}</>}{a.nakshatra && <> · {a.nakshatra}</>}{a.lunarPhase && <> · {a.lunarPhase}</>}
              {a.rahuKalam && <> · <strong className="text-red-800">Rahu Kalam</strong></>}{a.yamagandam && <> · Yamagandam</>}{a.gulikaKalam && <> · Gulika Kalam</>}{a.abhijit && <> · Abhijit</>}
              {e.place?.name && <> · {e.place.name}</>}
            </p>
          )}
          {e.astro?.approximate && <p className="text-[11px] text-gray-500">Exact time unknown: Hora and Muhurat were not assigned.</p>}
        </>
      )}
      {!readOnly && !editing && (
        <div className="flex flex-wrap gap-3 mt-2 text-xs font-semibold">
          {!e.parentId && e.kind === 'entry' && <button type="button" onClick={() => onFollowUp(e)} className="text-brand-700 underline">Add follow-up</button>}
          {!e.parentId && e.kind === 'entry' && (
            <label className="text-gray-600 flex items-center gap-1">Outcome:
              <select aria-label="Set the outcome of this entry" style={inputStyle} className="border border-brand-300 rounded px-1 py-0.5 text-xs" value={e.outcome || 'pending'} onChange={(x) => onOutcome(e.id, x.target.value === 'pending' ? null : x.target.value)}>
                <option value="pending" style={inputStyle}>Pending</option>
                {EXPERIENCES.filter((x) => x.value !== 'unknown').map((x) => <option key={x.value} value={x.value} style={inputStyle}>{x.label}</option>)}
              </select></label>
          )}
          <button type="button" onClick={startEdit} className="text-gray-600 underline">Edit</button>
          {confirmDelete
            ? <span className="text-red-800">Delete forever? <button type="button" onClick={() => onDelete(e.id)} className="underline mr-2">Yes, delete</button><button type="button" onClick={() => setConfirmDelete(false)} className="underline">No</button></span>
            : <button type="button" onClick={() => setConfirmDelete(true)} className="text-gray-600 underline">Delete</button>}
        </div>
      )}
      {followUps}
    </article>
  );
}
