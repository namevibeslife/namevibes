// Decides whether a `vite build` is the live production build or a mock (test data only) build.
//
// Only a build whose CF_PAGES_BRANCH is exactly "main" is a live build. Every other branch is mock.
// If CF_PAGES_BRANCH is missing or empty we do not guess: a loud warning is printed and the build is mock.
// To build the live site locally on purpose:  CF_PAGES_BRANCH=main npm run build
// An explicit `--mode mock` (npm run build:mock) is always mock; other explicit modes are left alone.
export const LIVE_BRANCH = 'main';

export function decideBuildMode(requestedMode, env = process.env, log = console) {
  if (requestedMode !== 'production') return { mode: requestedMode, reason: `--mode ${requestedMode}` };
  const branch = env.CF_PAGES_BRANCH;
  if (branch === LIVE_BRANCH) return { mode: 'production', reason: `CF_PAGES_BRANCH=${LIVE_BRANCH}` };
  if (branch === undefined || branch === null || branch === '') {
    const line = '!'.repeat(78);
    log.warn([
      '', line,
      '!!  WARNING: CF_PAGES_BRANCH is not set.',
      '!!  Not guessing: this build is in MOCK mode (test data only, no live Firebase, no real payments).',
      '!!  For the live production build set CF_PAGES_BRANCH=main.',
      line, '',
    ].join('\n'));
    return { mode: 'mock', reason: 'CF_PAGES_BRANCH missing' };
  }
  log.warn(`\n[build-mode] Branch "${branch}" is not "${LIVE_BRANCH}": building in MOCK mode (preview, test data only).\n`);
  return { mode: 'mock', reason: `CF_PAGES_BRANCH=${branch}` };
}
