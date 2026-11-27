// Offline support.
//
// Network first: every time the app opens online it asks the server for the
// latest files (cheap 304s when nothing changed), so a new deploy shows up on
// the next open. The cached copy is used when offline, or when the network
// takes longer than a few seconds.
//
// Keep VERSION in step with src/version.js (a test checks this) and bump both
// whenever shipped files change.
const VERSION = 'v7';
const CACHE = `exerciseloop-${VERSION}`;
const NETWORK_TIMEOUT_MS = 3000;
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
  'src/version.js',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the browser's HTTP cache, so a new version never
  // gets stocked with stale copies of the old files.
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter((k) => k.startsWith('exerciseloop-') && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (!old.length) return; // first install, nothing to upgrade
    // Tell open windows a new version is ready. The app reloads itself when
    // no workout is on screen. Windows that don't answer are running an older
    // app that can't do that, so reload those directly.
    const windows = await self.clients.matchAll({ type: 'window' });
    await Promise.all(windows.map(async (w) => {
      if (await ask(w)) return;
      const url = new URL(w.url);
      url.searchParams.set('updated', VERSION);
      // Don't await: the reload's own requests can't be served until this
      // worker finishes activating, so waiting here would deadlock.
      w.navigate(url.href).catch(() => {});
    }));
  })());
});

/** Post "new version ready" to a window; resolves true if the app replied. */
function ask(client) {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(false), 800);
    channel.port1.onmessage = () => {
      clearTimeout(timer);
      resolve(true);
    };
    client.postMessage({ type: 'new-version', version: VERSION }, [channel.port2]);
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const key = url.origin + url.pathname; // ignore ?updated= and other query strings

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const network = fetch(key, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
      if (res.ok) cache.put(key, res.clone());
      return res;
    });
    const cached = (await cache.match(key)) || (req.mode === 'navigate' ? await cache.match('index.html') : undefined);
    if (!cached) return network.catch(() => Response.error());
    const slow = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_TIMEOUT_MS));
    return Promise.race([network.catch(() => cached), slow]);
  })());
});
