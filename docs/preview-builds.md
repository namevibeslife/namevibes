# Mock-only preview builds

- `vite build` decides the mode in `scripts/build-mode.mjs`: only `CF_PAGES_BRANCH` exactly `main` builds the live site. Any other branch is a mock build. If the variable is missing or empty, the build prints a loud warning and builds mock. `npm run build:mock` is always mock.
- Local live build on purpose: `CF_PAGES_BRANCH=main npm run build`. A plain local `npm run build` is now a mock build (with the warning).
- Mock builds (`scripts/mock-preview-plugin.mjs`, never loaded for main):
  - `src/firebase.js` is replaced by `src/mock/firebase.js`, and the Firebase SDK by the fakes in `src/mock`. The bundle has no live project config, test data lives in the visitor's browser, and payments are simulated (Razorpay/PayPal scripts are never added).
  - Every page shows a fixed "PREVIEW - TEST DATA ONLY" banner. `index.html` has `noindex, nofollow`.
  - Network lock-down: a Content-Security-Policy allowing only the site itself plus the Open-Meteo place search, and a fetch guard that refuses the site's own `/api/*` and `/__/*` server routes (Cloudflare Functions could reach live data through preview variables) and Google/Firebase/Razorpay/PayPal hosts.
- The main build output is byte-identical to the output before this change (209 files, same SHA-256, checked 19 December 2026).
- Tests: `node scripts/test-preview-build.mjs` (build-mode rules; real builds for a feature branch, a missing variable and "Main": no live config value from src/firebase.js in any output file; the main build still has it). `node scripts/test-preview-network.mjs` against a served mock build (`CF_PAGES_BRANCH=feature/x npx vite build --outDir <dir>`, `npx vite preview --outDir <dir> --port 5300`): walks sign-in, profile, simulated payment, analysis, diary and Hora, and fails on any request to Google/Firebase/Razorpay/PayPal or to /api and /__.
- Not covered by the build switch: a runtime hostname check in the main build. Adding one would change the main build and production behaviour on other hostnames, so it is left to an owner decision.
