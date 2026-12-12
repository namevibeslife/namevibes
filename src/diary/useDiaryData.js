import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadEntries, loadSettings, saveSettings, createEntry, patchEntry, removeEntry } from './store.js';
import { birthChart, eventContext } from './context.js';
import { DEFAULT_PLACE } from './place.js';
import { localToUtc } from './tz.js';

/** All diary state for one signed-in user. */
export default function useDiaryData(uid) {
  const [entries, setEntries] = useState([]);
  const [settings, setSettingsState] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const uidRef = useRef(uid);
  uidRef.current = uid;

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    Promise.all([loadSettings(uid), loadEntries(uid)])
      .then(([s, list]) => { if (cancelled) return; setSettingsState(s || {}); setEntries(list); setStatus('ready'); })
      .catch((e) => { if (cancelled) return; setError(e?.code === 'permission-denied' ? 'The diary is not enabled on the server yet (security rules need publishing).' : (e?.message || 'Could not load your diary.')); setStatus('error'); });
    return () => { cancelled = true; };
  }, [uid]);

  const chart = useMemo(() => birthChart(settings?.birth), [settings?.birth]);
  const home = settings?.home?.place || DEFAULT_PLACE;

  const updateSettings = useCallback(async (patch) => {
    const previous = settings;
    const next = { ...(settings || {}), ...patch };
    setSettingsState(next); // show the change at once; undo it if saving fails
    try { await saveSettings(uidRef.current, next); } catch (e) { setSettingsState(previous); throw e; }
    return next;
  }, [settings]);

  /** form: { text, category, experience, importance, date:'YYYY-MM-DD', time:'HH:MM'|'', place, kind, milestone, photo, parentId } */
  const addEntry = useCallback(async (form) => {
    const approximate = !form.time;
    const utc = localToUtc({ ...splitDate(form.date), hour: approximate ? 12 : Number(form.time.slice(0, 2)), minute: approximate ? 0 : Number(form.time.slice(3, 5)) }, form.place.tz);
    const astro = eventContext(utc, form.place, chart, approximate);
    const saved = await createEntry(uidRef.current, {
      kind: form.kind || 'entry', energy: form.kind === 'checkin' ? form.energy : null, text: form.text.trim(), category: form.kind === 'gratitude' ? 'Personal' : form.category, experience: form.experience, importance: form.importance || 'normal',
      eventAt: utc, localTime: form.time || '', approximateTime: approximate, place: { name: form.place.name, lat: form.place.lat, lon: form.place.lon, tz: form.place.tz },
      astro, milestone: !!form.milestone || form.importance === 'life_changing', photo: form.photo || null, parentId: form.parentId || null,
    });
    setEntries((list) => [saved, ...list].sort((a, b) => b.eventAt - a.eventAt));
    return saved;
  }, [chart]);

  const editEntry = useCallback(async (id, patch) => {
    const existing = entries.find(e => e.id === id);
    if (existing && patch.date) {
      const place = patch.place || existing.place;
      const approximateTime = !patch.time;
      const eventAt = localToUtc({ ...splitDate(patch.date), hour: approximateTime ? 12 : Number(patch.time.slice(0, 2)), minute: approximateTime ? 0 : Number(patch.time.slice(3, 5)) }, place.tz);
      const { date, time, ...rest } = patch;
      patch = { ...rest, place, eventAt, localTime: time || '', approximateTime, astro: eventContext(eventAt, place, chart, approximateTime) };
    }
    const data = await patchEntry(uidRef.current, id, patch);
    setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...data } : e)).sort((a,b) => b.eventAt-a.eventAt));
  }, [entries, chart]);

  const deleteEntry = useCallback(async (id) => {
    await removeEntry(uidRef.current, id);
    setEntries((list) => list.filter((e) => e.id !== id));
  }, []);

  /** Re-derives the automatic fields of every entry (after birth details change). */
  const recalculateAll = useCallback(async (newChart = chart) => {
    let changed = 0;
    for (const e of entries) {
      if (!e.place || !Number.isFinite(e.eventAt)) continue;
      const astro = eventContext(e.eventAt, e.place, newChart, !!e.approximateTime);
      await patchEntry(uidRef.current, e.id, { astro });
      changed++;
      setEntries((list) => list.map((x) => (x.id === e.id ? { ...x, astro } : x)));
    }
    return changed;
  }, [entries, chart]);

  return { entries, settings, status, error, chart, home, updateSettings, addEntry, editEntry, deleteEntry, recalculateAll };
}

function splitDate(s) { const [year, month, day] = s.split('-').map(Number); return { year, month, day }; }
