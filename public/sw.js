const CACHE_NAME = 'pejuang-nip-v13';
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
  // SKD pages are stored in IndexedDB only when the user saves an offline pack.
  if (['overview', 'browse', 'practice'].some((name) => url.pathname === '/api/questions/' + name)) return;

  // Question shards use a content version in the URL, so a hit remains valid after deploys.
  if (url.pathname.startsWith('/data/packs/') && url.searchParams.has('v')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
          }
          return res;
        });
      })
    );
    return;
  }

  // Selalu cek versi online dahulu agar perubahan deployment tidak tertahan cache lokal.
  // Cache lama tetap menjadi fallback jika jaringan benar-benar offline.
  if (
    url.pathname === '/api/questions' ||
    url.pathname.startsWith('/api/questions/') ||
    url.pathname === '/data/catalog-manifest.json' ||
    url.pathname.startsWith('/data/packs/')
  ) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
          }
          return res;
        })
        .catch(async () => (await caches.match(request)) ?? Response.error())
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
