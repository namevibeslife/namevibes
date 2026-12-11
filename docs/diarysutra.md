# DiarySUTRA (built 11 December 2026, not pushed or deployed)

Concept: `DIARYSUTRA_Complete_Concept.pdf`. Route `/diary` (plan required, same guard as Hora), menu link "DiarySUTRA", Dashboard card. Logo: transparent `public/brand/diarysutra-logo.png` (900 px) and `-sm.png` (480 px), made from the supplied RGBA image (corners alpha 0).

## Tabs
My Diary (entry in about 15 s, voice via the browser's speech recognition, optional compressed photo, follow-ups, outcome, gratitude, search) / My Dasha (birth details, Vimshottari tree MD > AD > PD, completion reports) / My Timeline (milestones and important events, follow-up chains) / My Patterns / My Life Insights (observations, optional AI hand-off, reports, share with astrologer, privacy and export). A permanent header shows Mahadasha, Antardasha, Pratyantardasha, current Hora and Muhurat (Choghadiya), refreshed every 30 s.

## Code (`src/diary/`)
- `astro.js` Moon (Meeus ch. 47, all 60 longitude terms), Sun, Lahiri ayanamsa, nakshatra/pada, tithi, lunar phase. Tested against Meeus examples 47.a and 25.a.
- `dasha.js` Vimshottari (year = 365.25 days). `tz.js` Intl-based time zones. `context.js` the automatic record for an event (reuses `src/utils/panchangEngine.js` for Hora, Choghadiya, Rahu/Yama/Gulika, Abhijit, Vedic weekday).
- `analytics.js`, `insights.js`, `reports.js` (text, PDF via jsPDF, CSV), `store.js` (Firestore), `lock.js` (PIN), `place.js` (Open-Meteo geocoding, built-in cities, device location, manual lat/lon/zone).
- UI: `src/pages/DiarySutra.jsx`, `src/diary/ui/*`, `src/diary/tabs/*`.

## Data and privacy
`users/{uid}/diary/{id}` and `users/{uid}/diarySettings/main`. Rules (in `firestore.rules`, NOT published by me) allow only the owner; admins are excluded on purpose. Each entry stores an `astro` snapshot taken at save time (hora, muhurat, tithi, nakshatra, dasha, rahu flags...); "Recalculate all entries" re-derives it after birth details change. Unknown time: Hora/Muhurat/time windows are NOT assigned. AI is opt-in and only hands a prompt to the user's own Claude/ChatGPT/Gemini tab; counts only unless "include text" is ticked; nothing is sent by the app.

## Honesty rules in the analytics
Results come only from the user's entries. A bar is greyed under 5 rated entries; a 95% Wilson range is shown; insights say how many entries they rest on and are labelled "early" or "clearer" signal; patterns that contradict tradition are reported the same way. Follow-ups and gratitude notes are excluded from percentages; a recorded outcome replaces the first impression.

## Tests
`npm run test:diary` (35). Browser run in mock mode (`npm run dev:mock`, 42 steps: entries, dasha, follow-up, patterns, insights, PDF/CSV/JSON downloads, PIN lock, delete all, 360 px layout on all tabs, signed-out redirect) passed.

## Not built or not verified
- Live Firestore (rules unpublished), live Open-Meteo place search (sandbox had no internet; offline city list and manual entry work), voice input, photo upload and share-sheet PDF were not exercised in a real phone browser.
- Biometric unlock (PIN only, no encryption), daily reminders (needs push infrastructure), server-side AI analysis, languages other than English (all text is English literals, no locale keys), Indic-script text inside the PDF (shown as a note; Text and CSV exports keep it).
- Dasha dates follow Lahiri ayanamsa and a 365.25-day year; other software can differ by days. Birth Moon accuracy depends on the birth time.
- The sample values in the concept PDF are illustrative: e.g. 26 Nov 2026 10:35 IST in Chennai is a Mercury hora, not Jupiter.
