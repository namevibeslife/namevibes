// Fails if a non-main build could ever contain the live Firebase config, or if the build-mode rules break.
//   node scripts/test-preview-build.mjs      (runs four real `vite build`s into a temp folder, ~1 minute)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { decideBuildMode } from './build-mode.mjs';
import { PREVIEW_BANNER_TEXT } from './mock-preview-plugin.mjs';

let pass = 0, failed = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message.split('\n')[0]); } };
const quiet = { warn: () => {}, log: () => {} };

t('build mode: only CF_PAGES_BRANCH exactly "main" is live; any other value, empty or missing is mock', () => {
  assert.equal(decideBuildMode('production', { CF_PAGES_BRANCH: 'main' }, quiet).mode, 'production');
  for (const b of ['feature/tithi-nakshatra-moon', 'Main', 'MAIN', ' main', 'main ', 'main2', 'release', 'master', ''])
    assert.equal(decideBuildMode('production', { CF_PAGES_BRANCH: b }, quiet).mode, 'mock', JSON.stringify(b));
  assert.equal(decideBuildMode('production', {}, quiet).mode, 'mock');
  assert.equal(decideBuildMode('mock', { CF_PAGES_BRANCH: 'main' }, quiet).mode, 'mock', 'explicit --mode mock stays mock');
});
t('build mode: a missing CF_PAGES_BRANCH prints a loud warning', () => {
  let said = ''; decideBuildMode('production', {}, { warn: (m) => { said += m; } });
  assert.match(said, /WARNING: CF_PAGES_BRANCH is not set/); assert.match(said, /MOCK mode/);
});

// The live config values, read from src/firebase.js so the test follows any future change there.
// authDomain is the public site domain (it also appears in canonical links), so it is not a marker.
const live = fs.readFileSync(new URL('../src/firebase.js', import.meta.url), 'utf8');
const block = live.match(/firebaseConfig\s*=\s*\{([\s\S]*?)\}/)[1];
const markers = [...block.matchAll(/(\w+)\s*:\s*["']([^"']+)["']/g)].filter(([, k]) => k !== 'authDomain').map(([, , v]) => v);
t('live config markers found in src/firebase.js', () => assert.ok(markers.length >= 5, 'markers: ' + markers.length));

const vite = path.resolve('node_modules/vite/bin/vite.js');
function build(branch) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'nv-build-'));
  const env = { ...process.env }; delete env.CF_PAGES_BRANCH; if (branch !== undefined) env.CF_PAGES_BRANCH = branch;
  const r = spawnSync(process.execPath, [vite, 'build', '--outDir', out, '--emptyOutDir'], { env, encoding: 'utf8' });
  assert.equal(r.status, 0, 'build failed: ' + (r.stderr || r.stdout).slice(-400));
  const files = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : files.push(p); } }; walk(out);
  return { out, files, log: r.stdout + r.stderr, read: (f) => fs.readFileSync(f, 'latin1'), index: fs.readFileSync(path.join(out, 'index.html'), 'utf8') };
}
const liveHits = (b) => b.files.filter((f) => { const s = b.read(f); return markers.some((m) => s.includes(m)); }).map((f) => path.relative(b.out, f));
const isMockHtml = (html) => html.includes(PREVIEW_BANNER_TEXT) && /name="robots" content="noindex, nofollow"/.test(html) && /Content-Security-Policy/.test(html);

for (const [label, branch] of [['feature branch', 'feature/tithi-nakshatra-moon'], ['missing CF_PAGES_BRANCH', undefined], ['"Main" (wrong case)', 'Main']]) {
  t(`non-main build (${label}): no live Firebase config in ANY output file; banner, noindex and CSP present`, () => {
    const b = build(branch);
    assert.deepEqual(liveHits(b), [], 'live config found in: ' + liveHits(b).join(', '));
    assert.ok(isMockHtml(b.index), 'index.html is not the mock preview page');
    if (branch === undefined) assert.match(b.log, /WARNING: CF_PAGES_BRANCH is not set/);
    fs.rmSync(b.out, { recursive: true, force: true });
  });
}
t('main build: contains the live config (so the scan above really works) and none of the preview additions', () => {
  const b = build('main');
  assert.ok(liveHits(b).length > 0, 'live config not found in the main build');
  assert.ok(!b.index.includes(PREVIEW_BANNER_TEXT) && !b.index.includes('noindex') && !b.index.includes('Content-Security-Policy'));
  fs.rmSync(b.out, { recursive: true, force: true });
});
console.log(`\n${pass} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
