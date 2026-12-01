// Keeps exsylite on the phone, so it opens with no signal. The app's own
// files are kept here and served straight away; newer ones are fetched in
// the background and used the next time it opens. Google (sign-in, Drive)
// is never kept - your records stay in the browser's own database.
//
// A new release changes VERSION: the new files are kept, the old ones go.

const VERSION = 'exsylite-0.10.1';
const FILES = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'fonts/Inter-Regular.ttf',
  'fonts/Inter-Medium.ttf',
  'fonts/Inter-SemiBold.ttf',
  'fonts/SpaceGrotesk-Medium.ttf',
  'fonts/SpaceGrotesk-SemiBold.ttf',
  'icons/Icon-192.png',
  'icons/apple-touch-icon.png',
  'icons/favicon.png',
  'icons/apps/gpay.png',
  'icons/apps/supermoney.png',
  'icons/apps/phonepe.png',
  'icons/apps/yono.png',
  'vendor/hash-wasm-argon2-4.12.0.min.js',
  ...['accounts', 'add', 'apps', 'attention', 'backup', 'calendar', 'categories', 'charts', 'edit', 'format', 'fox', 'google', 'history', 'home', 'icons', 'island',
    'insights', 'main', 'month', 'numbers', 'sample', 'settings', 'sheet', 'spaces', 'stats', 'store', 'sync', 'txlist', 'ui', 'welcome',
  ].map((m) => `js/${m}.js`),
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('exsylite-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // Google: straight to the network
  // About, privacy and the like are pages of their own, not the app.
  if (req.mode === 'navigate' && url.pathname.endsWith('.html') && !url.pathname.endsWith('/index.html')) return;
  // The page itself (any address in the app, with a #token from Google or not).
  const key = req.mode === 'navigate' ? 'index.html' : req;
  event.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const kept = await cache.match(key, { ignoreSearch: req.mode === 'navigate' });
      const fresh = fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') cache.put(key, res.clone());
          return res;
        })
        .catch(() => null);
      if (kept) {
        event.waitUntil(fresh);
        return kept;
      }
      return (await fresh) ?? new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }),
  );
});
