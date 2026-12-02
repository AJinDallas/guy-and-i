/* Wayward Paws service worker — offline safety net for the store build.
 *
 * What it does:
 * - Pages (navigations): try the network first; if there is no connection,
 *   show a small offline page instead of a raw browser error.
 * - Same-origin static files (icons, images, styles): stale-while-revalidate,
 *   so the app still opens its shell when offline.
 * - Everything else passes straight through untouched.
 *
 * What it never does:
 * - It never reads, writes, or deletes reports, photos, or settings. Those
 *   live in on-device localStorage and are owned by the app page only.
 * - It never caches cross-origin requests (place-name lookups, fonts, chat).
 */
const CACHE_NAME = 'waywardpaws-v1';

const OFFLINE_HTML = '<!doctype html><html lang="en"><head><meta charset="utf-8">'
  + '<meta name="viewport" content="width=device-width, initial-scale=1">'
  + '<title>Wayward Paws — You are offline</title>'
  + '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;'
  + 'background:#050208;color:#f5efff;font-family:system-ui,sans-serif;text-align:center;padding:24px}'
  + 'h1{font-size:22px;margin:0 0 12px}p{margin:0 0 8px;line-height:1.5;color:#cfc4e8}'
  + 'a{color:#ff5ca8}</style></head><body><main>'
  + '<h1>🐾 You are offline</h1>'
  + '<p>Wayward Paws needs a connection for place names and sharing.</p>'
  + '<p>Your saved reports are still on this phone.</p>'
  + '<p>Check your connection and <a href="./">try again</a>.</p>'
  + '</main></body></html>';

self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(function () {
        return new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html' } });
      })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(req).then(function (cached) {
        return fetch(req).then(function (res) {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        }).catch(function () {
          return cached || new Response('Offline', { status: 503, statusText: 'Offline' });
        });
      });
    })
  );
});
