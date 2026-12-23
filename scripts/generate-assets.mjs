/**
 * Rasterizes the SVG sources in assets/source/ into the PNG files that
 * app.json references.
 *
 * Why: the repository is maintained through a text-only push flow, so binary
 * PNGs are gitignored and generated instead. The SVGs are the source of
 * truth. Run once after cloning:
 *
 *   npm install
 *   npm run generate-assets
 *   npm start
 *
 * EAS builds run this automatically via the `eas-build-post-install` npm
 * hook (post-install, because @resvg/resvg-js must be installed first).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Resvg } from '@resvg/resvg-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** [svg source, png output, width in px] */
const ASSETS = [
  ['assets/source/icon.svg', 'assets/icon.png', 1024],
  ['assets/source/android-icon-foreground.svg', 'assets/android-icon-foreground.png', 1024],
  ['assets/source/android-icon-background.svg', 'assets/android-icon-background.png', 1024],
  ['assets/source/android-icon-monochrome.svg', 'assets/android-icon-monochrome.png', 1024],
  ['assets/source/splash-icon.svg', 'assets/splash-icon.png', 1024],
  ['assets/source/icon.svg', 'assets/favicon.png', 64],
  // Phase 7 (PWA): icons referenced by public/manifest.webmanifest.
  // The artwork sits inside the maskable safe zone, so the same source
  // serves as the maskable icon.
  ['assets/source/icon.svg', 'public/icons/icon-192.png', 192],
  ['assets/source/icon.svg', 'public/icons/icon-512.png', 512],
  ['assets/source/icon.svg', 'public/icons/icon-maskable-512.png', 512],
  ['assets/source/icon.svg', 'public/icons/apple-touch-icon.png', 180],
];

for (const [source, output, width] of ASSETS) {
  const svg = readFileSync(join(root, source), 'utf8');
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();
  mkdirSync(dirname(join(root, output)), { recursive: true });
  writeFileSync(join(root, output), png);
  console.log(`generated ${output} (${width}x${width}, ${png.length} bytes) from ${source}`);
}
