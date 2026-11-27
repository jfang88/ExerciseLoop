// Offline support: cache the app shell, serve it cache-first, refresh in the background.
// Bump VERSION whenever shipped files change so clients pick up the new build.
const VERSION = 'v3';
const CACHE = `exerciseloop-${VERSION}`;
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'src/app.js',
  'src/coach.js',
  'src/engine.js',
  'src/exercises.js',
  'src/figure.js',
  'src/icons.js',
  'src/presets.js',
  'src/stats.js',
  'src/storage.js',
  'src/timeline.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('exerciseloop-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      return cached || (await network) || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
    }),
  );
});
