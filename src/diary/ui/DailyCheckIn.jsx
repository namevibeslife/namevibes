import React, { useState } from 'react';
import { Card, btnCls, inputCls, inputStyle } from './common.jsx';
import { ExperiencePicker } from './visuals.jsx';
import { nowForm } from './EntryForm.jsx';
export default function DailyCheckIn({ home, entries, onSave }) {
  const [mood,setMood]=useState('unknown'),[energy,setEnergy]=useState('Normal'),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const date=nowForm(home).date;
  const existing=entries.find(e=>e.kind==='checkin' && e.astro?.localDate===date);
  async function save(e){e.preventDefault();setBusy(true);setError('');try{await onSave({kind:'checkin',text:note.trim() || 'Daily reflection',experience:mood,energy,category:'Personal',date,time:'',place:home});setNote('');}catch(err){setError(err.message || 'Could not save your check-in.');}finally{setBusy(false);}}
  return <Card title="My daily check-in" subtitle="A few seconds to remember an ordinary day. Kept separate from event patterns.">{existing ? <p className="text-sm text-green-800">Today's reflection is saved. You can find and edit it in your diary below.</p> : <form onSubmit={save} className="space-y-4"><ExperiencePicker label="How was your day?" value={mood} onChange={setMood}/><fieldset><legend className="ds-field-title">How was your energy level?</legend><div className="flex gap-2">{['Low','Normal','High'].map(x=><button key={x} type="button" aria-pressed={energy===x} onClick={()=>setEnergy(x)} className={`${btnCls} flex-1 ${energy===x ? 'bg-brand-100' : ''}`}>{x}</button>)}</div></fieldset><textarea aria-label="Daily check-in note" rows={2} maxLength={4000} className={inputCls} style={inputStyle} placeholder="Anything you would like to remember? (Optional)" value={note} onChange={e=>setNote(e.target.value)}/><button className={btnCls} disabled={busy || mood==='unknown'}>{busy ? 'Saving...' : 'Save daily check-in'}</button>{error && <p role="alert" className="text-sm text-red-800">{error}</p>}</form>}</Card>;
}
