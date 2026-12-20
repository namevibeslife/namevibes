import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/authStore';
import { nextNakshatraVisit, datesTouched, monthBounds } from '../utils/nakshatraFinder';
import { localDateParts } from '../utils/panchangEngine';
import { formatClock } from '../i18n/format';

const GREEN = '#105717';
const MIN_GAP = 24 * 86400000;
const STAR_COUNT = 27;

// Everything about the birth star is read on the click, from the user's own diary settings (a read, never a write).
async function readBirthStar(uid) {
  const [{ loadSettings }, { birthChart }] = await Promise.all([import('../diary/store.js'), import('../diary/context.js')]);
  const settings = await loadSettings(uid);
  const birth = settings?.birth;
  if (!birth?.date || !birth.place || birth.place.lat == null) return { status: 'missing' };
  if (birth.timeKnown === false || !birth.time) return { status: 'noTime' };
  const chart = birthChart(birth);
  if (!chart) return { status: 'missing' };
  return { status: 'ok', index: chart.nakshatra.index };
}

/** Calls step() until it says it is done, giving the browser a breath between steps so a phone never freezes. */
function useSteppedWork() {
  const timer = useRef(null);
  const run = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (stepFn) => {
    clearTimeout(timer.current);
    const id = ++run.current;
    const tick = () => {
      if (id !== run.current) return;
      if (!stepFn()) timer.current = setTimeout(tick, 0);
    };
    tick();
  };
}

export default function NakshatraFinder({ tz, placeName }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const user = useAuthStore((s) => s.user);
  const stepped = useSteppedWork();

  const nowParts = localDateParts(Date.now(), tz);
  const [star, setStar] = useState(() => 0);
  const [year, setYear] = useState(nowParts.year);
  const [month, setMonth] = useState(String(nowParts.month)); // '1'..'12' or 'next12'
  const [visits, setVisits] = useState([]);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [birth, setBirth] = useState(null); // null | {status:'missing'|'noTime'|'error'} | {status:'ok', index, next:[]}
  const [now, setNow] = useState(Date.now());

  const range = useMemo(() => {
    if (month === 'next12') {
      // twelve whole months, starting with the current one
      return [monthBounds(nowParts.year, nowParts.month, tz)[0], monthBounds(nowParts.year + 1, nowParts.month, tz)[0]];
    }
    return monthBounds(year, Number(month), tz);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month, tz]);

  // Find the visits one at a time (about a millisecond each); the list fills as it goes.
  useEffect(() => {
    setVisits([]); setFailed(false); setWorking(true); setNow(Date.now());
    const [from, to] = range;
    let cursor = from;
    const found = [];
    stepped(() => {
      try {
        if (cursor >= to) { setWorking(false); return true; }
        const v = nextNakshatraVisit(star, cursor);
        if (!v || v.start >= to) { setWorking(false); return true; }
        found.push(v);
        setVisits(found.slice());
        cursor = v.end + MIN_GAP;
        return false;
      } catch { setFailed(true); setWorking(false); return true; }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [star, range]);

  const useMyStar = async () => {
    setBirth(null);
    try {
      const r = await readBirthStar(user.uid);
      if (r.status !== 'ok') { setBirth({ status: r.status }); return; }
      const next = [];
      let cursor = Date.now();
      for (let i = 0; i < 3; i++) {
        const v = nextNakshatraVisit(r.index, cursor);
        if (!v) break;
        next.push(v);
        cursor = v.end + MIN_GAP;
      }
      setBirth({ status: 'ok', index: r.index, next });
      setStar(r.index);
    } catch { setBirth({ status: 'error' }); }
  };

  const fmt = (opts) => {
    try { return new Intl.DateTimeFormat(lang, { timeZone: tz, ...opts }); } catch { return new Intl.DateTimeFormat('en', { timeZone: tz, ...opts }); }
  };
  const dayChip = (ms) => fmt({ weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(ms));
  const calChip = (d) => {
    try {
      return new Intl.DateTimeFormat(lang, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
        .format(new Date(Date.UTC(d.year, d.month - 1, d.day)));
    } catch { return `${d.year}-${d.month}-${d.day}`; }
  };
  const when = (ms) => `${dayChip(ms)}, ${formatClock(ms, tz)}`;
  const monthName = (m) => {
    try { return new Intl.DateTimeFormat(lang, { timeZone: 'UTC', month: 'long' }).format(new Date(Date.UTC(2026, m - 1, 15))); } catch { return String(m); }
  };
  const starName = (i) => t(`lunar.nakshatra.${i + 1}`);

  const years = [];
  for (let y = nowParts.year - 1; y <= nowParts.year + 5; y++) years.push(y);
  const field = 'w-full min-w-0 border border-brand-300/60 rounded-lg px-3 py-2 bg-white/60 text-gray-800';

  return (
    <section className="min-w-0 bg-transparent rounded-2xl border border-brand-200/60 p-5" data-testid="finder">
      <h3 className="text-xl font-bold text-gray-800">{t('finder.title')}</h3>
      <p className="text-sm text-gray-700 mb-4">{t('finder.intro')}</p>

      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] items-end">
        <label className="block min-w-0">
          <span className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1">{t('finder.starLabel')}</span>
          <select className={field} value={star} onChange={(e) => setStar(Number(e.target.value))} data-testid="finder-star">
            {Array.from({ length: STAR_COUNT }, (_, i) => <option key={i} value={i}>{i + 1}. {starName(i)}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-[1fr_auto] gap-2 min-w-0">
          <label className="block min-w-0">
            <span className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1">{t('finder.monthLabel')}</span>
            <select className={field} value={month} onChange={(e) => setMonth(e.target.value)} data-testid="finder-month">
              {Array.from({ length: 12 }, (_, i) => <option key={i} value={String(i + 1)}>{monthName(i + 1)}</option>)}
              <option value="next12">{t('finder.next12')}</option>
            </select>
          </label>
          {month !== 'next12' && (
            <label className="block min-w-0">
              <span className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1">{t('finder.yearLabel')}</span>
              <select className={field} value={year} onChange={(e) => setYear(Number(e.target.value))} data-testid="finder-year">
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
          )}
        </div>
        <button type="button" onClick={useMyStar} data-testid="finder-mystar"
          className="min-w-0 px-4 py-2 rounded-lg text-white font-semibold break-words" style={{ backgroundColor: GREEN }}>
          {t('finder.myStar')}
        </button>
      </div>

      {birth && (birth.status === 'missing' || birth.status === 'noTime' || birth.status === 'error') && (
        <div className="mt-3 text-sm rounded-lg border border-amber-300 bg-amber-100/60 text-amber-900 p-3 break-words" role="status" data-testid="finder-birth-message">
          <p>{t(birth.status === 'missing' ? 'finder.needBirth' : birth.status === 'noTime' ? 'finder.needTime' : 'finder.loadFailed')}</p>
          {birth.status !== 'error' && (
            <Link to="/diary?tab=dasha" className="inline-block mt-1 font-semibold underline">{t('finder.needBirthLink')}</Link>
          )}
        </div>
      )}

      {birth?.status === 'ok' && (
        <div className="mt-3 rounded-lg border border-brand-300/60 bg-white/40 p-3 min-w-0" data-testid="finder-birth-star">
          <p className="font-semibold break-words" style={{ color: GREEN }}>{t('finder.birthStarIs', { name: starName(birth.index) })}</p>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-600 mt-2">{t('finder.nextThree')}</p>
          <ul className="mt-1 space-y-1">
            {birth.next.map((v) => (
              <li key={v.start} className="text-sm text-gray-800 break-words" data-testid="finder-birth-next">
                {datesTouched(v, tz).map(calChip).join(' · ')} <span className="text-gray-600">({when(v.start)} – {when(v.end)})</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500 mt-2">{t('finder.birthPrivacy')}</p>
        </div>
      )}

      <p className="text-xs text-gray-600 mt-4">{t('finder.forPlace', { place: placeName })}</p>

      {failed && <p className="mt-2 text-sm text-red-800" role="alert" data-testid="finder-error">{t('finder.error')}</p>}
      {!failed && !working && visits.length === 0 && <p className="mt-2 text-sm text-gray-600" data-testid="finder-empty">{t('finder.none')}</p>}

      <ul className="mt-2 space-y-3" data-testid="finder-results">
        {visits.map((v) => {
          const running = now >= v.start && now < v.end;
          const touched = datesTouched(v, tz);
          return (
            <li key={v.start} data-testid="finder-visit" data-start={v.start} data-end={v.end}
              className={`min-w-0 rounded-xl border p-3 ${running ? 'border-green-700/60 bg-green-600/10' : 'border-brand-200/60 bg-white/30'}`}>
              <p className="font-bold font-serif break-words" style={{ color: GREEN }} data-testid="finder-visit-dates">
                {touched.map(calChip).join(' · ')}
                {running && <span className="ml-2 text-xs font-bold uppercase tracking-wide text-green-800" data-testid="finder-now">{t('finder.today')}</span>}
              </p>
              <p className="text-sm text-gray-800 break-words"><span className="text-gray-600">{t('finder.from')}</span> {when(v.start)}</p>
              <p className="text-sm text-gray-800 break-words"><span className="text-gray-600">{t('finder.to')}</span> {when(v.end)}</p>
            </li>
          );
        })}
      </ul>
      {working && <p className="mt-2 text-xs text-gray-500" data-testid="finder-working">{t('finder.working')}</p>}
      <p className="text-xs text-gray-500 mt-3">{t('finder.method')}</p>
    </section>
  );
}
