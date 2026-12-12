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
Results come only from the user's entries. A percentage bar is suppressed under 5 rated entries; a 95% Wilson range is shown; insights say how many entries they rest on and are labelled "early" or "clearer" signal; patterns that contradict tradition are reported the same way. Follow-ups, gratitude notes and daily check-ins are excluded from event percentages. First impressions and later outcomes stay separate; My Patterns offers an explicit measure selector.

## Tests
`npm run test:diary` (35). Browser run in mock mode (`npm run dev:mock`, 42 steps: entries, dasha, follow-up, patterns, insights, PDF/CSV/JSON downloads, PIN lock, delete all, 360 px layout on all tabs, signed-out redirect) passed.

## Not built or not verified
- Live Firestore (rules unpublished), live Open-Meteo place search (sandbox had no internet; offline city list and manual entry work), voice input, photo upload and share-sheet PDF were not exercised in a real phone browser.
- Biometric unlock (PIN only, no encryption), daily reminders (needs push infrastructure), server-side AI analysis, languages other than English (all text is English literals, no locale keys), Indic-script text inside the PDF (shown as a note; Text and CSV exports keep it).
- Dasha dates follow Lahiri ayanamsa and a 365.25-day year; other software can differ by days. Birth Moon accuracy depends on the birth time.
- The sample values in the concept PDF are illustrative: e.g. 26 Nov 2026 10:35 IST in Chennai is a Mercury hora, not Jupiter.


## DiarySUTRA UI/UX refinement - 12 December 2026 (UI deployed)

- Applied the supplied screenshot guidance while preserving the Namasutra gold background, logo and five tabs. Wider desktop layout; blue/green/purple Dasha cards with actual date progress, upcoming lords and days remaining; separate Hora/Muhurat with transition countdowns.
- Visual experience buttons (unrated by default), importance chips, memory cards with structured snapshots, and a separate persisted daily mood/energy check-in. Historical date/time/place edits now recalculate the saved snapshot; unknown time omits precise timings.
- Timeline grouped by month/year with category icons, photos, follow-ups, filters and calculated Dasha transition markers. Patterns include a real-data donut, all seven Hora rows, activity/Hora heatmap and added Tithi/Yamagandam/Gulika dimensions. Initial impressions and final outcomes are separate; check-ins/gratitude/follow-ups excluded from event statistics. Small groups do not receive percentage bars; reflection milestone shown before 30 entries.
- Astrologer categories now start unchecked and offer a report preview; AI remains explicit opt-in with preview and no new backend integration.
- Validation: 35 Node tests; production build; scripts/test-diary-ui.mjs against local mock mode (save/reload, check-in, historical edits, unknown timing, populated/empty charts, outcome filtering, transition markers, all tabs at 390px, desktop screenshots, consent defaults, PDF/text downloads). Screenshots and synthetic exports in artifacts/diary-ui/.
- Deployment: pushed UI commit 1730283 to main; Cloudflare Pages reported success. Verified https://namasutra.life/diary returns HTTP 200 and serves index-54e52378.js / DiarySutra.8e4cbc69.js containing the new check-in, heatmap and historical editing UI. Firebase CLI is signed into an account without access to namevibes-life (HTTP 403); rule publication and live owner-isolation checks remain unverified. No live diary data touched. The screenshot's five-day horoscope discrepancy requires an independent matching birth-data/reference comparison; dates were not manually shifted. Push reminders and built-in AI remain future work. Existing unrelated merchandise work preserved.
