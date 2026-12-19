import { ExperiencePicker } from './visuals.jsx';
import React, { useState } from 'react';
import { Mic, MicOff, Image as ImageIcon, X } from 'lucide-react';
import { CATEGORIES, EXPERIENCES, IMPORTANCE, MAX_TEXT } from '../constants.js';
import { eventContext } from '../context.js';
import { localToUtc, toDateInput, toTimeInput, utcToLocalParts } from '../tz.js';
import { validPlace } from '../place.js';
import PlaceField from './PlaceField.jsx';
import { Card, Chip, GREEN, inputCls, inputStyle, Label, primaryBtn } from './common.jsx';

export const nowForm = (place) => { const p = utcToLocalParts(Date.now(), place.tz); return { date: toDateInput(p), time: toTimeInput(p) }; };

// Voice dictation uses the browser's own speech recognition (not available in every browser)
const Recognition = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

async function compressPhoto(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 640 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  let q = 0.7, url = canvas.toDataURL('image/jpeg', q);
  while (url.length > 180000 && q > 0.3) { q -= 0.1; url = canvas.toDataURL('image/jpeg', q); }
  if (url.length > 180000) throw new Error('That photo is too large to attach.');
  return url;
}

/**
 * Quick entry. `parent` makes it a follow-up of another entry. `kind` 'gratitude' hides category/experience.
 * onSave(form) must return a promise.
 */
export default function EntryForm({ home, chart, onSave, parent, kind = 'entry', onDone, compact }) {
  const init = nowForm(home);
  const [text, setText] = useState('');
  const [category, setCategory] = useState(parent?.category || 'Personal');
  const [experience, setExperience] = useState('unknown');
  const [importance, setImportance] = useState('normal');
  const [date, setDate] = useState(init.date);
  const [time, setTime] = useState(init.time);
  const [timeKnown, setTimeKnown] = useState(true);
  const [place, setPlace] = useState(home);
  const [photo, setPhoto] = useState(null);
  const [milestone, setMilestone] = useState(false);
  const [finalOutcome, setFinalOutcome] = useState('');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const recRef = React.useRef(null);

  const gratitude = kind === 'gratitude';
  const preview = (() => {
    if (!date || !validPlace(place)) return null;
    try {
      const [y, m, d] = date.split('-').map(Number);
      const [hh, mm] = (timeKnown && time ? time : '12:00').split(':').map(Number);
      return eventContext(localToUtc({ year: y, month: m, day: d, hour: hh, minute: mm }, place.tz), place, chart, !timeKnown || !time);
    } catch { return null; }
  })();

  const toggleVoice = () => {
    if (!Recognition) return;
    if (listening) { recRef.current?.stop(); return; }
    const rec = new Recognition();
    rec.lang = navigator.language || 'en-IN'; rec.interimResults = false; rec.continuous = true;
    rec.onresult = (ev) => { const said = [...ev.results].slice(ev.resultIndex).map((r) => r[0].transcript).join(' '); setText((t) => `${t}${t && !t.endsWith(' ') ? ' ' : ''}${said}`.slice(0, MAX_TEXT)); };
    rec.onend = () => setListening(false);
    rec.onerror = () => { setListening(false); setError('Voice input stopped. Check microphone permission.'); };
    recRef.current = rec; setListening(true); rec.start();
  };

  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (!text.trim()) { setError('Write a line or two first.'); return; }
    if (text.length > MAX_TEXT) { setError(`Please keep an entry under ${MAX_TEXT} characters (this one is ${text.length}).`); return; }
    if (!validPlace(place)) { setError('Choose where this happened.'); return; }
    setBusy(true);
    try {
      await onSave({ text, category, experience: gratitude ? 'positive' : experience, importance, date, time: timeKnown ? time : '', place, kind, milestone, photo, parentId: parent?.id || null, finalOutcome: finalOutcome || null });
      setText(''); setPhoto(null); setMilestone(false); setFinalOutcome(''); setImportance('normal');
      const f = nowForm(home); setDate(f.date); setTime(f.time);
      onDone?.();
    } catch (err) { setError(err?.message || 'Could not save this entry.'); } finally { setBusy(false); }
  };

  const title = gratitude ? 'Daily gratitude' : parent ? 'Add a follow-up' : 'What happened today?';
  return (
    <Card title={compact ? null : title} right={!compact && <Chip>Private</Chip>}>
      <form onSubmit={submit} className="space-y-3" aria-label={title}>
        {parent && <p className="text-xs text-gray-600 border-l-2 border-brand-300 pl-2">Following up: {parent.text.slice(0, 120)}{parent.text.length > 120 ? '...' : ''}</p>}
        <div>
          <Label htmlFor={`ds-text-${kind}-${parent?.id || 'new'}`}>{gratitude ? 'What are you grateful for today?' : 'What happened?'}</Label>
          <div className="relative">
            <textarea id={`ds-text-${kind}-${parent?.id || 'new'}`} rows={gratitude ? 2 : 3} maxLength={MAX_TEXT} style={inputStyle} className={`${inputCls} pr-10`} value={text} onChange={(e) => setText(e.target.value)} placeholder={gratitude ? 'One good thing' : 'Record a moment, experience, thought or decision...'} />
            {Recognition && (
              <button type="button" onClick={toggleVoice} aria-pressed={listening} aria-label={listening ? 'Stop voice input' : 'Speak instead of typing'} className="absolute right-2 top-2 p-1.5 rounded-full border border-brand-300 bg-white/80" style={listening ? { color: '#b91c1c' } : undefined}>
                {listening ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
            )}
          </div>
        </div>
        {!gratitude && (
          <div className="space-y-4">
            <ExperiencePicker value={experience} onChange={setExperience} />
            <fieldset><legend className="ds-field-title">How important was this event?</legend><div className="flex flex-wrap gap-2">{IMPORTANCE.map(x => <button key={x.value} type="button" aria-pressed={importance === x.value} onClick={() => setImportance(x.value)} className={`px-4 py-2 text-sm rounded-full border ${importance === x.value ? 'bg-brand-100 border-brand-500 font-semibold' : 'bg-white/60 border-brand-200'}`}>{x.label}</button>)}</div></fieldset>
            <div><Label htmlFor="ds-cat">Category</Label><select id="ds-cat" style={inputStyle} className={inputCls} value={category} onChange={e => setCategory(e.target.value)}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div>
          </div>
        )}
        {parent && (
          <div><Label htmlFor="ds-final">Does this settle the outcome of the original entry?</Label>
            <select id="ds-final" style={inputStyle} className={inputCls} value={finalOutcome} onChange={(e) => setFinalOutcome(e.target.value)}>
              <option value="" style={inputStyle}>No, still pending</option>
              {EXPERIENCES.filter((x) => x.value !== 'unknown').map((x) => <option key={x.value} value={x.value} style={inputStyle}>Final outcome: {x.label}</option>)}
            </select></div>
        )}
        <div className="grid sm:grid-cols-2 gap-3">
          <div><Label htmlFor="ds-date">Date of the event</Label>
            <input id="ds-date" type="date" required value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={inputStyle} className={inputCls} /></div>
          <div><Label htmlFor="ds-time" hint={timeKnown ? '' : '(approximate)'}>Time</Label>
            <div className="flex items-center gap-2">
              <input id="ds-time" type="time" value={time} disabled={!timeKnown} onChange={(e) => setTime(e.target.value)} style={inputStyle} className={inputCls} />
              <label className="text-xs text-gray-600 flex items-center gap-1 whitespace-nowrap"><input type="checkbox" checked={!timeKnown} onChange={(e) => setTimeKnown(!e.target.checked)} /> Not sure</label>
            </div></div>
        </div>
        <PlaceField value={place} onChange={setPlace} label="Where (please confirm)" idPrefix={`ds-place-${kind}-${parent?.id || 'new'}`} />
        {preview && (
          <div className="text-xs text-gray-700 bg-brand-100/40 border border-brand-200/70 rounded-xl p-2.5" aria-live="polite">
            <p className="font-semibold text-brand-800 mb-1">The diary will record automatically</p>
            {preview.approximate
              ? <p>{preview.weekday}{preview.mahadasha ? ` · ${preview.mahadasha} / ${preview.antardasha} / ${preview.pratyantardasha}` : ''}. The time is approximate, so Hora and Muhurat are not assigned.</p>
              : <p>{preview.weekday}{preview.mahadasha ? ` · ${preview.mahadasha} / ${preview.antardasha} / ${preview.pratyantardasha}` : ''} · {preview.hora ? `${preview.hora} Hora` : 'no Hora (no sunrise here today)'}{preview.muhurat ? ` · ${preview.muhurat} Muhurat` : ''}{preview.tithi ? ` · ${preview.tithi}` : ''}{preview.nakshatra ? ` · ${preview.nakshatra}` : ''}{preview.rahuKalam ? ' · Rahu Kalam' : ''}</p>}
          </div>
        )}
        {!gratitude && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs text-gray-700 flex items-center gap-1.5"><input type="checkbox" checked={milestone} onChange={(e) => setMilestone(e.target.checked)} /> Keep as a life milestone</label>
            {photo ? (
              <span className="inline-flex items-center gap-2"><img src={photo} alt="Attached" className="h-10 w-10 object-cover rounded" /><button type="button" aria-label="Remove photo" onClick={() => setPhoto(null)}><X size={14} /></button></span>
            ) : (
              <label className="text-xs font-semibold text-brand-700 flex items-center gap-1 cursor-pointer"><ImageIcon size={14} aria-hidden="true" /> Add a photo (optional)
                <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setPhoto(await compressPhoto(f)); } catch (er) { setError(er.message); } e.target.value = ''; }} /></label>
            )}
          </div>
        )}
        {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
        <button type="submit" disabled={busy} className={primaryBtn} style={{ backgroundColor: GREEN }}>{busy ? 'Saving...' : gratitude ? 'Save gratitude' : parent ? 'Save follow-up' : 'Save entry'}</button>
      </form>
    </Card>
  );
}
