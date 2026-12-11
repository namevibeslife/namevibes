// Place lookup for birth place and event location. Typing a name asks the free Open-Meteo geocoding
// service (no key, no account) for coordinates and time zone; the built-in city list works offline.
import { PANCHANG_CITIES } from '../data/panchangCities.js';
import { isValidZone } from './tz.js';

export const cityToPlace = (c) => ({ name: c.name, lat: c.lat, lon: c.lon, tz: c.tz });
export const DEFAULT_PLACE = cityToPlace(PANCHANG_CITIES[0]);

export function searchCities(text) {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  return PANCHANG_CITIES.filter((c) => c.name.toLowerCase().includes(q)).map(cityToPlace);
}

export async function geocode(text, { signal } = {}) {
  const q = text.trim();
  if (q.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('Place search is not available right now.');
  const json = await res.json();
  return (json.results || []).filter((r) => isValidZone(r.timezone)).map((r) => ({
    name: [r.name, r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude, tz: r.timezone,
  }));
}

export function deviceZone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return null; } }

export function devicePlace() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('This browser cannot share your location.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ name: 'My current location', lat: p.coords.latitude, lon: p.coords.longitude, tz: deviceZone() || 'UTC' }),
      () => reject(new Error('Location was not shared. Pick a city instead.')),
      { timeout: 8000, maximumAge: 600000 },
    );
  });
}

export function validPlace(p) {
  return !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && isValidZone(p.tz);
}
