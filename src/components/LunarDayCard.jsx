import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { computePanchang, addDays, localDateParts } from '../utils/panchangEngine';
import { lunarDay, upcomingObservances, OBSERVANCES } from '../utils/lunarDay';
import { formatClock } from '../i18n/format';

const GREEN = '#105717';
const UPCOMING_DAYS = 60;

/**
 * Small moon drawing. `fraction` = share of the disc that is lit (0..1). Waxing = lit on the right
 * (northern hemisphere view); waning mirrors it. South of the equator the Moon appears the other way
 * round, so the picture is flipped there.
 */
function MoonDisc({ fraction, waxing, southern, label }) {
  const r = 44;
  const c = 50;
  const k = 1 - 2 * fraction; // -1 full ... 0 half ... 1 new
  const rx = Math.abs(k) * r;
  // lit region: outer half-circle on the lit side, closed by the terminator (half ellipse)
  const lit = `M ${c} ${c - r} A ${r} ${r} 0 0 1 ${c} ${c + r} A ${rx} ${r} 0 0 ${k > 0 ? 0 : 1} ${c} ${c - r} Z`;
  const mirror = waxing === southern; // lit on the right for waxing in the north; the reverse otherwise
  return (
    <svg viewBox="0 0 100 100" width="96" height="96" role="img" aria-label={label} className="shrink-0">
      <circle cx={c} cy={c} r={r} fill="#2b2a3a" stroke="#8a6d2b" strokeWidth="2" />
      {fraction > 0.004 && (
        <g transform={mirror ? 'translate(100 0) scale(-1 1)' : undefined}>
          <path d={lit} fill="#f6efd6" />
        </g>
      )}
      <circle cx={c} cy={c} r={r} fill="none" stroke="#8a6d2b" strokeWidth="2" />
    </svg>
  );
}

export default function LunarDayCard({ date, dateStr, place, tz, placeName, sunrise, nextSunrise }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  const day = useMemo(() => lunarDay(sunrise, nextSunrise), [sunrise, nextSunrise]);

  // Next 60 days of observances for this place. Day -1 is context only (see upcomingObservances).
  const upcoming = useMemo(() => {
    const days = [];
    for (let i = -1; i <= UPCOMING_DAYS; i++) {
      const dt = addDays(date.year, date.month, date.day, i);
      const cal = { year: dt.y, month: dt.m, day: dt.d };
      const p = computePanchang(cal, place);
      if (p.error) return null; // polar day or night: no sunrise to anchor on
      days.push({ date: cal, sunrise: p.sunrise, sunset: p.sunset, nextSunrise: p.nextSunrise });
    }
    return upcomingObservances(days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date.year, date.month, date.day, place.lat, place.lon]);

  const untilText = (ms) => {
    if (ms == null) return '';
    const lp = localDateParts(ms, tz);
    const sameDay = lp.year === date.year && lp.month === date.month && lp.day === date.day;
    return t(sameDay ? 'lunar.until' : 'lunar.untilNextDay', { time: formatClock(ms, tz) });
  };

  const dateChip = (d) => {
    try {
      return new Intl.DateTimeFormat(lang, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
        .format(new Date(Date.UTC(d.year, d.month - 1, d.day)));
    } catch { return `${d.year}-${d.month}-${d.day}`; }
  };
  const selectedLabel = (() => {
    try {
      return new Intl.DateTimeFormat(lang, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
        .format(new Date(Date.UTC(date.year, date.month - 1, date.day)));
    } catch { return dateStr; }
  })();

  const [first, ...later] = day.tithis;
  const phase = t(day.moon.waxing ? 'lunar.waxing' : 'lunar.waning');
  const anyKshaya = upcoming && Object.values(upcoming).some((list) => list.some((x) => x.kshaya));

  return (
    <>
      <section className="min-w-0 bg-transparent rounded-2xl border border-brand-200/60 p-5" data-testid="lunar-card">
        <h3 className="text-xl font-bold text-gray-800">{t('lunar.title')}</h3>
        <p className="text-xs text-gray-600 mb-4" data-testid="lunar-sunrise">{t('lunar.sunriseUsed', { time: formatClock(sunrise, tz), place: placeName })}</p>

        <div className="grid gap-5 sm:grid-cols-[auto_1fr_1fr] items-start">
          <div className="flex sm:flex-col items-center gap-3 sm:w-28 sm:text-center">
            <MoonDisc
              fraction={day.moon.fraction}
              waxing={day.moon.waxing}
              southern={place.lat < 0}
              label={t('lunar.moonAlt', { phase, percent: day.moon.percent })}
            />
            <div>
              <p className="font-semibold text-gray-800" data-testid="moon-phase">{phase}</p>
              <p className="text-xs text-gray-600" data-testid="moon-lit">{t('lunar.lit', { percent: day.moon.percent })}</p>
            </div>
          </div>

          <div className="min-w-0" data-testid="tithi-block">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">{t('lunar.tithiLabel')}</p>
            <p className="text-2xl font-bold font-serif break-words" style={{ color: GREEN }} data-testid="tithi-name">{t(`lunar.tithi.${first.number}`)}</p>
            <p className="text-sm text-gray-700" data-testid="tithi-end">{untilText(first.end)}</p>
            {later.map((x) => (
              <p key={x.number} className="text-sm text-gray-700 mt-1 break-words" data-testid="tithi-second">
                {t('lunar.then')} <strong>{t(`lunar.tithi.${x.number}`)}</strong> · {untilText(x.end)}
              </p>
            ))}
          </div>

          <div className="min-w-0" data-testid="nakshatra-block">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">{t('lunar.nakshatraLabel')}</p>
            <p className="text-2xl font-bold font-serif break-words" style={{ color: GREEN }} data-testid="nakshatra-name">{t(`lunar.nakshatra.${day.nakshatra.number}`)}</p>
            <p className="text-sm text-gray-700">{t('lunar.pada', { n: day.nakshatra.pada })} · <span data-testid="nakshatra-end">{untilText(day.nakshatra.end)}</span></p>
          </div>
        </div>
        <p className="text-xs text-gray-500 mt-4">{t('lunar.method')}</p>
      </section>

      {upcoming && (
        <section className="min-w-0 bg-transparent rounded-2xl border border-brand-200/60 p-5" data-testid="lunar-upcoming">
          <h3 className="text-xl font-bold text-gray-800">{t('lunar.comingUp')}</h3>
          <p className="text-xs text-gray-600 mb-3">{t('lunar.comingUpFor', { date: selectedLabel, place: placeName })}</p>
          <div className="divide-y divide-brand-200/40">
            {OBSERVANCES.map(({ key }) => (
              <div key={key} className="py-2 grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-4" data-testid={`upcoming-${key}`}>
                <p className="font-semibold text-gray-800">{t(`lunar.${key}`)}</p>
                {upcoming[key].length === 0 ? (
                  <p className="text-sm text-gray-500">{t('lunar.none')}</p>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {upcoming[key].map((x) => (
                      <li key={`${x.date.year}-${x.date.month}-${x.date.day}-${x.number}`} className="text-sm rounded-lg border border-brand-300/60 px-2 py-1 bg-white/40 break-words" data-testid="upcoming-date">
                        <span className="font-semibold">{dateChip(x.date)}{x.kshaya ? ' *' : ''}</span>
                        <span className="text-gray-600"> · {t(`lunar.tithi.${x.number}`)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
          {anyKshaya && <p className="text-xs text-gray-600 mt-2">{t('lunar.kshayaNote')}</p>}
          <p className="text-xs text-gray-500 mt-2">{t('lunar.rules')}</p>
        </section>
      )}
    </>
  );
}
