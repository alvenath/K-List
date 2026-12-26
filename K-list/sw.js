// K-List Service Worker (Lightweight PWA Offline Support)
const CACHE_NAME = 'klist-pwa-v1';
const PRECACHE_URLS = [
  'index.html',
  'drama.html',
  'actor.html',
  'watchlist.html',
  'profile.html',
  'manifest.json',
  'assets/css/base.css',
  'assets/css/home.css',
  'assets/js/data.js',
  'assets/js/db.js',
  'assets/js/auth.js',
  'assets/js/watchlist.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && url.origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
