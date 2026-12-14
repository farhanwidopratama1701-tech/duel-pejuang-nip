const CACHE_NAME = 'pejuang-nip-v10';
const APP_SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/data/catalog-manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CACHE_OFFLINE_PACK') {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) =>
        cache
          .addAll([
            '/',
            '/data/catalog-manifest.json',
            '/api/questions/meta',
            '/api/questions/twk',
            '/api/questions/tiu',
            '/api/questions/tkp',
            '/api/questions/tracks',
            '/api/questions',
            '/manifest.webmanifest',
          ])
          .catch(() => {})
      )
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Endpoint /api/questions/meta selalu network-first dengan fallback cache offline
  if (url.pathname === '/api/questions/meta') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Cache bank soal inti & manifest katalog (/api/questions*, /data/catalog-manifest.json).
  // Shard /data/packs/* (5-12 MB per modul) disimpan via IndexedDB + HTTP Cache-Control agar
  // tidak membebani stream cloning SW saat modul dibuka pertama kali.
  if (
    url.pathname === '/api/questions' ||
    url.pathname.startsWith('/api/questions/') ||
    url.pathname === '/data/catalog-manifest.json'
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  // Skip Supabase / API mutasi & session tryout agar skor & auth tidak pernah stale
  if (url.pathname.startsWith('/api/')) return;

  // Navigation requests: network-first, fallback to cached shell
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('/')))
    );
    return;
  }

  // Model GLB 3D (cache-first agar pergantian hero & arena langsung instan)
  if (url.pathname.startsWith('/models/') && url.pathname.endsWith('.glb')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Static assets: stale-while-revalidate
  // Next.js chunks are hashed. Use network-first for CSS/JS so a freshly deployed
  // HTML can never keep using stale framework bundles or mismatched styles.
  if (
    url.pathname.startsWith('/_next/static/') &&
    (url.pathname.endsWith('.js') || url.pathname.endsWith('.css'))
  ) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.ico') ||
    url.pathname.endsWith('.svg')
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
