import '../diary/diary.css';
import React, { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import useDiaryData from '../diary/useDiaryData.js';
import { TABS, DISCLAIMER } from '../diary/constants.js';
import { isUnlocked, setUnlocked } from '../diary/lock.js';
import DashaBar from '../diary/ui/DashaBar.jsx';
import LockScreen from '../diary/ui/LockScreen.jsx';
import MyDiary from '../diary/tabs/MyDiary.jsx';
import MyDasha from '../diary/tabs/MyDasha.jsx';
import MyTimeline from '../diary/tabs/MyTimeline.jsx';
import MyPatterns from '../diary/tabs/MyPatterns.jsx';
import MyLifeInsights from '../diary/tabs/MyLifeInsights.jsx';

const recentSignIn = (user) => { const t = Date.parse(user?.metadata?.lastSignInTime || ''); return Number.isFinite(t) && Date.now() - t < 5 * 60000; };

function Diary({ user }) {
  const data = useDiaryData(user.uid);
  const [params, setParams] = useSearchParams();
  const logout = useAuthStore((s) => s.logout);
  const [unlocked, setUnlockedState] = useState(() => isUnlocked(user.uid));
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'diary';
  const tz = data.home.tz;

  const save = useCallback(async (form) => {
    const saved = await data.addEntry(form);
    if (form.parentId && form.finalOutcome) await data.editEntry(form.parentId, { outcome: form.finalOutcome });
    return saved;
  }, [data]);
  const setOutcome = useCallback((id, outcome) => data.editEntry(id, { outcome }), [data]);
  const saveBirth = useCallback(async (birth) => { await data.updateSettings({ birth }); }, [data]);
  const keepUnlocked = useCallback(() => { setUnlocked(user.uid, true); setUnlockedState(true); }, [user.uid]);
  const deleteAll = useCallback(async () => { for (const e of [...data.entries]) await data.deleteEntry(e.id); }, [data]);

  const body = useMemo(() => {
    const common = { data, tz };
    switch (tab) {
      case 'dasha': return <MyDasha {...common} onBirthSave={saveBirth} onRecalc={async () => { await data.recalculateAll(); }} />;
      case 'timeline': return <MyTimeline {...common} />;
      case 'patterns': return <MyPatterns {...common} />;
      case 'insights': return <MyLifeInsights {...common} onDeleteAll={deleteAll} keepUnlocked={keepUnlocked} />;
      default: return <MyDiary data={data} onSave={save} onOutcome={setOutcome} />;
    }
  }, [tab, data, tz, save, saveBirth, setOutcome, deleteAll, keepUnlocked]);

  if (data.status === 'loading') return <p className="text-center text-gray-600 py-16" role="status">Opening your diary...</p>;
  if (data.status === 'error') return <p className="text-center text-red-800 py-16 max-w-md mx-auto" role="alert">{data.error}</p>;
  if (data.settings?.lock && !unlocked) {
    return <LockScreen lock={data.settings.lock} onUnlock={() => { setUnlocked(user.uid, true); setUnlockedState(true); }}
      canReset={recentSignIn(user)} onReset={async () => { await data.updateSettings({ lock: null }); setUnlockedState(true); }} onSignOut={logout} />;
  }
  return (
    <>
      <DashaBar chart={data.chart} place={data.home} />
      <nav className="flex gap-1 overflow-x-auto border-b border-brand-200/70" role="tablist" aria-label="DiarySUTRA sections">
        {TABS.map((t) => (
          <button key={t.id} id={`ds-tab-${t.id}`} role="tab" aria-selected={tab === t.id} aria-controls="ds-panel" type="button"
            onClick={() => setParams({ tab: t.id }, { replace: true })}
            className={`px-3 sm:px-4 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px ${tab === t.id ? 'border-brand-600 text-brand-800' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>{t.label}</button>
        ))}
      </nav>
      <div id="ds-panel" role="tabpanel" aria-labelledby={`ds-tab-${tab}`} className="space-y-4">{body}</div>
      <p className="text-[11px] text-gray-500 text-center">{DISCLAIMER} <Link to="/learn-more" className="underline">Learn more</Link></p>
    </>
  );
}

export default function DiarySutra() {
  const user = useAuthStore((s) => s.user);
  return (
    <div className="min-h-screen site-background">
      <div className="diary-shell max-w-5xl mx-auto px-3 sm:px-4 py-4 space-y-4">
        <header className="text-center">
          <img src="/brand/diarysutra-logo.png" alt="DiarySUTRA: Your Life. Your Time. Your Patterns." width="900" height="465" className="mx-auto w-56 sm:w-72 h-auto" draggable="false" />
        </header>
        {user ? <Diary key={user.uid} user={user} /> : null}
      </div>
    </div>
  );
}
