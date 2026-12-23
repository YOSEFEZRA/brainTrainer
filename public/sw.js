/**
 * BrainTrainer service worker (Phase 7 — PWA).
 *
 * Strategy:
 * - Navigations: network-first (fresh HTML when online), falling back to the
 *   cached app shell when offline.
 * - Same-origin static assets (hashed JS/CSS/fonts/icons): cache-first,
 *   filled at runtime on first load, so the whole app works offline after
 *   the first visit.
 * - Versioned cache name: bump CACHE_VERSION on every release that changes
 *   the shell; old caches are deleted on activate. skipWaiting + claim make
 *   the new version take over without a manual cache clear.
 *
 * Note: service workers only run in secure contexts (HTTPS or localhost).
 * Over a plain-HTTP LAN address the app still works in the browser and can
 * be added to the home screen as a shortcut, but offline caching and the
 * install prompt need HTTPS (or localhost).
 */
const CACHE_VERSION = 'braintrainer-v4';
// Scope-relative so the same worker works at the site root (LAN build)
// and under a subpath such as GitHub Pages' /brainTrainer/.
const BASE = new URL(self.registration.scope).pathname;
const CORE_ASSETS = [
  BASE,
  `${BASE}index.html`,
  `${BASE}manifest.webmanifest`,
  `${BASE}icons/icon-192.png`,
  `${BASE}icons/icon-512.png`,
  `${BASE}icons/icon-maskable-512.png`,
  `${BASE}icons/apple-touch-icon.png`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(`${BASE}index.html`, copy));
          return response;
        })
        .catch(() =>
          caches.match(`${BASE}index.html`).then((cached) => cached || caches.match(BASE)),
        ),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
