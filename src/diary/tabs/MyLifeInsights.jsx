import { Journey } from '../ui/visuals.jsx';
import React, { useMemo, useState } from 'react';
import { buildInsights, buildAiPrompt, SUGGESTED_QUESTIONS } from '../insights.js';
import { buildReport, download, entriesToCsv, presetRange, reportToPdf, reportToText } from '../reports.js';
import { makeLock, validPin } from '../lock.js';
import { CATEGORIES, DISCLAIMER } from '../constants.js';
import { btnCls, Card, Chip, GREEN, inputCls, inputStyle, Label, primaryBtn } from '../ui/common.jsx';

const AI = [
  { name: 'Claude', url: 'https://claude.ai/new?q=', home: 'https://claude.ai/new' },
  { name: 'ChatGPT', url: 'https://chatgpt.com/?q=', home: 'https://chatgpt.com/' },
  { name: 'Gemini', url: null, home: 'https://gemini.google.com/app' },
];
const SIGNAL_LABEL = { stronger: 'Clearer signal', early: 'Early signal' };

function Insights({ entries }) {
  const [days, setDays] = useState(90);
  const list = useMemo(() => buildInsights(entries, { days }), [entries, days]);
  return (
    <Card title="Your life insights" subtitle="Observations written from your own entries. They never decide anything for you."
      right={<select aria-label="Time window" style={inputStyle} className="border border-brand-300 rounded-lg px-2 py-1 text-xs" value={days} onChange={(e) => setDays(Number(e.target.value))}>{[30, 90, 180, 365].map((d) => <option key={d} value={d} style={inputStyle}>Past {d} days</option>)}</select>}>
      <ul className="space-y-2.5">
        {list.map((i) => (
          <li key={i.id} className="text-sm text-gray-900 leading-relaxed">
            {i.signal && <Chip className="mr-1.5">{SIGNAL_LABEL[i.signal]}</Chip>}{i.text}
          </li>
        ))}
      </ul>
      <p className="text-xs text-brand-800 mt-3 border-t border-brand-200/60 pt-2"><strong>Suggested reflection:</strong> keep recording both successful and unsuccessful experiences. More observations are needed before deciding whether any pattern is consistent.</p>
    </Card>
  );
}

function AskAI({ entries, settings, updateSettings }) {
  const [question, setQuestion] = useState(SUGGESTED_QUESTIONS[0]);
  const [includeText, setIncludeText] = useState(false);
  const [notice, setNotice] = useState('');
  const optedIn = !!settings?.aiOptIn;
  const prompt = useMemo(() => buildAiPrompt(entries, question, { includeText }), [entries, question, includeText]);
  const go = async (p) => {
    try { await navigator.clipboard.writeText(prompt); } catch { /* clipboard may be blocked */ }
    const url = p.url && prompt.length < 3500 ? `${p.url}${encodeURIComponent(prompt)}` : p.home;
    window.open(url, '_blank', 'noopener');
    setNotice(url === p.home ? `Your question is copied. Paste it into ${p.name}.` : `Opened ${p.name} with your question (also copied).`);
  };
  return (
    <Card title="Ask My Diary" subtitle="Optional. Off until you turn it on. Nothing is sent from here: you choose an assistant and it opens in your own account.">
      <label className="flex items-start gap-2 text-sm text-gray-800 mb-3"><input type="checkbox" className="mt-1" checked={optedIn} onChange={(e) => updateSettings({ aiOptIn: e.target.checked })} /><span>Allow me to prepare my diary for an AI assistant of my choice. I understand the summary leaves this app when I open the assistant.</span></label>
      {optedIn && (
        <div className="space-y-3">
          <div><Label htmlFor="ds-q">Question</Label>
            <div className="grid sm:grid-cols-2 gap-2">{SUGGESTED_QUESTIONS.map(q => <button key={q} type="button" aria-pressed={question === q} onClick={() => setQuestion(q)} className={`${btnCls} text-left ${question === q ? 'bg-brand-100' : 'bg-white/50'}`}>{q}</button>)}</div>
            <input aria-label="Or write your own question" style={inputStyle} className={`${inputCls} mt-2`} placeholder="Or write your own question" value={SUGGESTED_QUESTIONS.includes(question) ? '' : question} onChange={(e) => setQuestion(e.target.value)} /></div>
          <label className="flex items-start gap-2 text-xs text-gray-700"><input type="checkbox" className="mt-0.5" checked={includeText} onChange={(e) => setIncludeText(e.target.checked)} /><span>Also include the text of my 60 most recent entries (off by default: only counts and percentages are shared).</span></label>
          <details className="text-xs"><summary className="cursor-pointer font-semibold text-brand-700">Preview exactly what will be shared</summary><pre className="whitespace-pre-wrap bg-white/60 border border-brand-200/60 rounded-lg p-2 mt-1 max-h-48 overflow-auto">{prompt}</pre></details>
          <div className="flex flex-wrap gap-2">{AI.map((p) => <button key={p.name} type="button" onClick={() => go(p)} className={btnCls}>Ask {p.name}</button>)}</div>
          {notice && <p className="text-xs text-green-800" role="status">{notice}</p>}
        </div>
      )}
    </Card>
  );
}

function Reports({ entries, tz }) {
  const [busy, setBusy] = useState('');
  const kinds = [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['yearly', 'My Year in Review']];
  const run = async (kind, as) => {
    const range = presetRange(kind); setBusy(kind);
    try {
      const r = buildReport(entries, { ...range, tz });
      const slug = `DiarySUTRA-${range.title.replace(/[^A-Za-z0-9]+/g, '-')}`;
      if (as === 'pdf') (await reportToPdf(r)).save(`${slug}.pdf`); else download(`${slug}.txt`, reportToText(r));
    } finally { setBusy(''); }
  };
  return (
    <Card title="Reports" subtitle="Downloadable summaries of what you recorded. Daily to yearly here; period completion reports are in My Dasha.">
      <ul className="divide-y divide-brand-200/50">
        {kinds.map(([k, label]) => (
          <li key={k} className="flex items-center justify-between py-2 gap-2"><span className="text-sm font-semibold text-gray-800">{label}</span>
            <span className="flex gap-2"><button type="button" disabled={!!busy} onClick={() => run(k, 'pdf')} className={btnCls}>{busy === k ? 'Preparing...' : 'PDF'}</button><button type="button" disabled={!!busy} onClick={() => run(k, 'text')} className={btnCls}>Text</button></span></li>
        ))}
      </ul>
    </Card>
  );
}

function ShareWithAstrologer({ entries, tz }) {
  const [cats, setCats] = useState(() => new Set());
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [agree, setAgree] = useState(false);
  const chosen = useMemo(() => entries.filter((e) => e.kind !== 'gratitude' && cats.has(e.category) && (!from || e.eventAt >= new Date(from).getTime()) && (!to || e.eventAt < new Date(to).getTime() + 86400000)), [entries, cats, from, to]);
  const make = () => { const f = from ? new Date(from).getTime() : Math.min(...chosen.map((e) => e.eventAt), Date.now()); const t = to ? new Date(to).getTime() + 86400000 : Date.now() + 86400000; return buildReport(chosen, { from: f, to: t, title: 'Diary extract for astrologer', tz }); };
  const sharePdf = async () => {
    const pdf = await reportToPdf(make());
    const blob = pdf.output('blob'); const file = new File([blob], 'DiarySUTRA-extract.pdf', { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'DiarySUTRA extract' }); return; } catch { /* cancelled */ } }
    download('DiarySUTRA-extract.pdf', blob, 'application/pdf');
  };
  return (
    <Card title="Share with my astrologer" subtitle="You choose exactly what leaves your diary. This makes a file you send yourself; nothing is uploaded.">
      <div className="flex flex-wrap gap-1.5 mb-2">{CATEGORIES.map((c) => <label key={c} className="text-xs border border-brand-300 rounded-full px-2 py-1 flex items-center gap-1"><input type="checkbox" checked={cats.has(c)} onChange={() => { const n = new Set(cats); n.has(c) ? n.delete(c) : n.add(c); setCats(n); }} />{c}</label>)}</div>
      <div className="grid grid-cols-2 gap-2 mb-2"><div><Label htmlFor="ds-sf">From</Label><input id="ds-sf" type="date" style={inputStyle} className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></div><div><Label htmlFor="ds-st">To</Label><input id="ds-st" type="date" style={inputStyle} className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></div></div>
      <details className="my-3 text-xs"><summary className="cursor-pointer font-semibold">Preview selected report ({chosen.length} entries)</summary><pre className="whitespace-pre-wrap max-h-64 overflow-auto p-3 bg-white/70 rounded-xl">{reportToText(make())}</pre></details>
      <label className="flex items-start gap-2 text-xs text-gray-700 mb-2"><input type="checkbox" className="mt-0.5" checked={agree} onChange={(e) => setAgree(e.target.checked)} />I consent to sharing these {chosen.length} entr{chosen.length === 1 ? 'y' : 'ies'} with a person of my choice.</label>
      <div className="flex gap-2"><button type="button" disabled={!agree || !chosen.length} onClick={sharePdf} className={btnCls}>Share or download PDF</button><button type="button" disabled={!agree || !chosen.length} onClick={() => download('DiarySUTRA-extract.txt', reportToText(make()))} className={btnCls}>Text file</button></div>
    </Card>
  );
}

function Privacy({ data, onRecalc, onDeleteAll, keepUnlocked }) {
  const { settings, updateSettings, entries } = data;
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [confirm, setConfirm] = useState('');
  const locked = !!settings?.lock;
  const setLock = async () => { if (!validPin(pin)) return setMsg('Use 4 to 8 digits.'); keepUnlocked(); await updateSettings({ lock: await makeLock(pin) }); setPin(''); setMsg('PIN lock is on. It will ask for the PIN each time you open the diary in a new session.'); };
  return (
    <Card title="Privacy and my data" subtitle="Your diary is private to your account. Administrators are not given access to it.">
      <div className="space-y-4">
        <div>
          <p className="text-sm font-semibold text-gray-800 mb-1">Diary lock {locked && <Chip className="!bg-green-100 !border-green-400">On</Chip>}</p>
          {locked ? <button type="button" className={btnCls} onClick={async () => { await updateSettings({ lock: null }); setMsg('PIN lock removed.'); }}>Remove PIN lock</button> : (
            <div className="flex gap-2 items-end"><div><Label htmlFor="ds-newpin">New PIN (4 to 8 digits)</Label><input id="ds-newpin" type="password" inputMode="numeric" autoComplete="new-password" style={inputStyle} className={inputCls} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))} /></div><button type="button" className={primaryBtn} style={{ backgroundColor: GREEN }} onClick={setLock}>Turn on lock</button></div>)}
          <p className="text-[11px] text-gray-500 mt-1">The PIN hides the diary screens. It does not encrypt what is stored, and fingerprint or face unlock is not available yet.</p>
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-800 mb-1">Export my diary</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnCls} onClick={() => download('DiarySUTRA-export.json', JSON.stringify({ exportedAt: new Date().toISOString(), settings: { birth: settings?.birth || null, home: settings?.home || null }, entries }, null, 2), 'application/json')}>Download JSON</button>
            <button type="button" className={btnCls} onClick={() => download('DiarySUTRA-export.csv', entriesToCsv(entries), 'text/csv')}>Download CSV</button>
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-800 mb-1">Planetary details</p>
          <button type="button" className={btnCls} onClick={async () => { setMsg('Recalculating...'); const n = await onRecalc(); setMsg(`Recalculated ${n} entr${n === 1 ? 'y' : 'ies'}.`); }}>Recalculate all entries</button>
          <p className="text-[11px] text-gray-500 mt-1">Use after changing birth details.</p>
        </div>
        <div className="border-t border-red-300/60 pt-3">
          <p className="text-sm font-semibold text-red-800 mb-1">Delete all diary entries</p>
          <p className="text-xs text-gray-600 mb-2">This permanently removes every entry. Export first if you want a copy. Type DELETE to confirm.</p>
          <div className="flex gap-2"><input aria-label="Type DELETE to confirm" style={inputStyle} className={`${inputCls} max-w-[10rem]`} value={confirm} onChange={(e) => setConfirm(e.target.value)} /><button type="button" disabled={confirm !== 'DELETE'} className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-red-700 disabled:opacity-40" onClick={async () => { await onDeleteAll(); setConfirm(''); setMsg('All entries deleted.'); }}>Delete everything</button></div>
        </div>
        {msg && <p className="text-sm text-gray-800" role="status">{msg}</p>}
      </div>
    </Card>
  );
}

export default function MyLifeInsights({ data, tz, onDeleteAll, keepUnlocked }) {
  const { entries, settings, updateSettings, recalculateAll } = data;
  return (
    <div className="space-y-4">
      <Journey entries={entries} />
      {entries.filter(e => e.kind === 'entry').length >= 30 && <Insights entries={entries} />}
      <AskAI entries={entries} settings={settings} updateSettings={updateSettings} />
      <Reports entries={entries} tz={tz} />
      <ShareWithAstrologer entries={entries} tz={tz} />
      <Privacy data={data} onRecalc={() => recalculateAll()} onDeleteAll={onDeleteAll} keepUnlocked={keepUnlocked} />
      <p className="text-xs text-gray-500 text-center px-4">{DISCLAIMER}</p>
    </div>
  );
}
