// Prints tithi, nakshatra and end times for sample dates in Chennai, to compare with a printed panchang.
//   node scripts/print-panchang-check.mjs            (10 default dates)
//   node scripts/print-panchang-check.mjs 2026-12-25 2027-01-14 ...   (your own dates, YYYY-MM-DD)
// Times are Indian Standard Time. "Day" = sunrise to the next sunrise.
import { computePanchang } from '../src/utils/panchangEngine.js';
import { PANCHANG_CITIES } from '../src/data/panchangCities.js';
import { lunarDay } from '../src/utils/lunarDay.js';
import { TITHI_NAMES, NAKSHATRAS } from '../src/diary/astro.js';
import { moonSidereal, sunSidereal, tithiOf, nakshatraOf } from '../src/diary/astro.js';

const city = PANCHANG_CITIES.find((c) => c.id === 'chennai');
const TZ = city.tz;
const DATES = process.argv.length > 2 ? process.argv.slice(2)
  : ['2026-02-15', '2026-03-03', '2026-03-19', '2026-03-26', '2026-04-19', '2026-07-29', '2026-09-14', '2026-10-20', '2026-11-08', '2026-12-19'];

const tithiName = (n) => {
  const inPaksha = ((n - 1) % 15) + 1;
  const paksha = n <= 15 ? 'Shukla' : 'Krishna';
  if (inPaksha === 15) return n === 15 ? 'Purnima' : 'Amavasya';
  return `${paksha} ${TITHI_NAMES[inPaksha - 1]}`;
};
const fmt = (ms) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));
const hm = (ms) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));

console.log(`Chennai (${city.lat}N, ${city.lon}E), IST. Lahiri ayanamsa. Tithi and nakshatra are those running at sunrise.\n`);
for (const d of DATES) {
  const [year, month, day] = d.split('-').map(Number);
  const p = computePanchang({ year, month, day }, { lat: city.lat, lon: city.lon });
  const L = lunarDay(p.sunrise, p.nextSunrise);
  const weekday = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
  console.log(`${d} ${weekday}   sunrise ${hm(p.sunrise)}   sunset ${hm(p.sunset)}`);
  L.tithis.forEach((t, i) => console.log(`   Tithi ${i ? 'then ' : '     '}: ${tithiName(t.number).padEnd(22)} ${t.start ? `from ${fmt(t.start)} ` : ''}ends ${t.end ? fmt(t.end) : '-'}`));
  console.log(`   Nakshatra  : ${NAKSHATRAS[L.nakshatra.number - 1].padEnd(22)} pada ${L.nakshatra.pada}   ends ${L.nakshatra.end ? fmt(L.nakshatra.end) : '-'}`);
  console.log(`   Moon       : ${L.moon.waxing ? 'Waxing' : 'Waning'}, ${L.moon.percent}% lit at sunrise`);

  // Independent cross-check: the diary's own Meeus-series Moon/Sun at the same instants
  const mTithi = tithiOf(moonSidereal(p.sunrise), sunSidereal(p.sunrise)).number;
  const mNak = nakshatraOf(moonSidereal(p.sunrise));
  const tOk = mTithi === L.tithis[0].number;
  const nOk = mNak.index + 1 === L.nakshatra.number && mNak.pada === L.nakshatra.pada;
  console.log(`   cross-check vs diary (Meeus) engine at sunrise: tithi ${tOk ? 'same' : 'DIFFERENT ' + mTithi}, nakshatra+pada ${nOk ? 'same' : 'DIFFERENT ' + (mNak.index + 1) + '/' + mNak.pada}`);
  console.log('');
}
