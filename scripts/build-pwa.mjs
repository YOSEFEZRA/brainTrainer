/**
 * Build the installable PWA into dist/ (Phase 7).
 *
 *   npm run build:pwa
 *
 * Steps: regenerate PNG icons from SVG, run the Expo web export (single
 * page output — client routing handles /game/[id] etc.), then patch
 * dist/index.html with the PWA head tags. The manifest, service worker and
 * icons live in public/ and are copied into dist/ by the export itself.
 *
 * Why patch instead of app/+html.tsx: +html only applies to static output,
 * and static rendering of this app produced HTML without the JS bundle
 * (verified locally), which would ship a dead page. Single output + head
 * patch keeps the exact bundle the web preview already runs.
 *
 * Serve dist/ from the site root (paths are absolute). For phone install:
 * same Wi-Fi, `npx serve dist` on the computer, open the LAN address in
 * the phone browser, Add to Home Screen. Full install + offline need
 * HTTPS or localhost (service-worker secure-context rule); over plain
 * HTTP LAN it is a home-screen shortcut that needs the computer on.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) {
    console.error(`build-pwa: ${command} ${args.join(' ')} failed`);
    process.exit(result.status ?? 1);
  }
}

// Base path for subpath hosting (GitHub Pages: EXPO_BASE_URL=/brainTrainer).
// Empty = site root, which is what the local LAN build uses. app.config.js
// turns this into Expo's experiments.baseUrl; the head tags below and the
// service worker / manifest are base-relative to match.
const base = (process.env.EXPO_BASE_URL || '').replace(/\/$/, '');

run(process.execPath, ['scripts/generate-assets.mjs']);
run('npx', ['expo', 'export', '--platform', 'web']);

const indexPath = join(root, 'dist', 'index.html');
for (const required of ['dist/manifest.webmanifest', 'dist/sw.js', 'dist/icons/icon-512.png']) {
  if (!existsSync(join(root, required))) {
    console.error(`build-pwa: missing ${required} after export`);
    process.exit(1);
  }
}

const headTags = `
    <meta name="description" content="אפליקציית אימון קוגניטיבי אישית: ארבעה משחקים, XP, הישגים ומגמות — הכול נשמר במכשיר, בלי שרת." />
    <link rel="manifest" href="${base}/manifest.webmanifest" />
    <meta name="theme-color" content="#0B1220" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="BrainTrainer" />
    <link rel="apple-touch-icon" href="${base}/icons/apple-touch-icon.png" />
    <link rel="icon" type="image/png" sizes="192x192" href="${base}/icons/icon-192.png" />
    <style>html, body { background-color: #0B1220; } body { overscroll-behavior-y: none; }</style>
  `;

let html = readFileSync(indexPath, 'utf8');
html = html
  .replace('<html lang="en">', '<html lang="he" dir="rtl">')
  .replace('<title>BrainTrainer</title>', '<title>BrainTrainer — אימון קוגניטיבי</title>');
if (!html.includes('rel="manifest"')) {
  html = html.replace('</head>', `${headTags}</head>`);
}
writeFileSync(indexPath, html);
// SPA fallback for static hosts without rewrites (GitHub Pages serves
// 404.html for unknown paths, so deep links still boot the app), and
// .nojekyll so underscore folders (_expo/) are served as-is.
copyFileSync(indexPath, join(root, 'dist', '404.html'));
writeFileSync(join(root, 'dist', '.nojekyll'), '');
console.log('build-pwa: dist/index.html patched with PWA head tags');
console.log(
  base
    ? `build-pwa: built for base path ${base}/ (deploy dist/ under that path)`
    : 'build-pwa: serve with: npx serve dist   (then open the LAN address on the phone)',
);
