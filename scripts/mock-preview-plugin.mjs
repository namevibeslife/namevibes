// Vite plugin used ONLY in mock mode (never in the live main build, whose output must stay unchanged).
//
//  - Always in mock mode: src/firebase.js (live project config) is replaced by src/mock/firebase.js.
//  - In mock BUILDS (previews) also: a "PREVIEW - TEST DATA ONLY" banner on every page, a noindex meta tag,
//    and a network lock-down: a Content-Security-Policy that only allows this site (plus the Open-Meteo
//    place search used by the diary), and a fetch guard that refuses the site's own /api/* and /__/* server
//    routes and the Google/Firebase/Razorpay/PayPal hosts. Server routes on a preview deployment could reach
//    live data through Cloudflare variables, so a preview page never calls them.
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const PREVIEW_BANNER_TEXT = 'PREVIEW - TEST DATA ONLY';
export const BLOCKED_HOSTS = ['firebaseio', 'googleapis', 'identitytoolkit', 'securetoken', 'firebaseinstallations', 'gstatic', 'google-analytics', 'googletagmanager', 'razorpay', 'paypal'];

const root = fileURLToPath(new URL('..', import.meta.url));
const LIVE_FIREBASE = path.join(root, 'src', 'firebase.js');
const MOCK_FIREBASE = path.join(root, 'src', 'mock', 'firebase.js');
const same = (a, b) => path.normalize(a).toLowerCase() === path.normalize(b).toLowerCase();

const GUARD = `(function(){var B=${JSON.stringify(BLOCKED_HOSTS)};var f=window.fetch;window.fetch=function(i,o){var u;try{u=new URL(i&&i.url?i.url:String(i),location.href)}catch(e){return f.apply(this,arguments)}var own=u.origin===location.origin&&(u.pathname.indexOf('/api/')===0||u.pathname.indexOf('/__/')===0);if(own||B.some(function(h){return u.hostname.indexOf(h)>=0})){(window.__previewBlocked=window.__previewBlocked||[]).push(u.hostname+u.pathname);return Promise.reject(new TypeError('Blocked in preview (test data only): '+u.hostname+u.pathname))}return f.apply(this,arguments)}})();`;
const GUARD_HASH = createHash('sha256').update(GUARD).digest('base64');
export const PREVIEW_CSP = [
  "default-src 'self'",
  `script-src 'self' 'sha256-${GUARD_HASH}'`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://geocoding-api.open-meteo.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "media-src 'self' data: blob:",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

export function mockPreviewPlugin({ build }) {
  return {
    name: 'mock-preview',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!/(^|\/)firebase(\.js)?$/.test(source) || !importer) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      return resolved && same(resolved.id.split('?')[0], LIVE_FIREBASE) ? MOCK_FIREBASE : null;
    },
    transformIndexHtml: build ? () => [
      { tag: 'script', children: GUARD, injectTo: 'head-prepend' },
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: PREVIEW_CSP }, injectTo: 'head-prepend' },
      { tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' }, injectTo: 'head-prepend' },
      { tag: 'style', children: 'body{padding-top:28px}.site-navigation{top:28px!important}#preview-banner{position:fixed;top:0;left:0;right:0;height:28px;z-index:100000;background:#b91c1c;color:#fff;font:700 13px/28px system-ui,sans-serif;letter-spacing:.08em;text-align:center}', injectTo: 'head' },
      { tag: 'div', attrs: { id: 'preview-banner', role: 'status' }, children: PREVIEW_BANNER_TEXT, injectTo: 'body-prepend' },
    ] : undefined,
  };
}
