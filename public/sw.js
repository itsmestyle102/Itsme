// ITSME Safe Minimal Service Worker v2 (PWA)
// - Auto-purges legacy v1 cache on activation so no browser ever gets stuck on stale HTML/CSS!
// - NEVER intercepts /_astro/ hashed CSS/JS assets, /admin, /admin1, /ql, /lich-lam-viec, or external APIs.
// - Strictly verifies Content-Type before caching to prevent MIME-mismatch stylesheet poisoning.
const CACHE_NAME = 'itsme-pwa-v3';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // NEVER intercept Admin, Counter, Redirects (/r/, /go/), APIs (/api/), Service Worker, or Astro versioned CSS/JS bundles!
  if (
    url.pathname.startsWith('/_astro/') ||
    url.pathname === '/r' ||
    url.pathname.startsWith('/r/') ||
    url.pathname === '/go' ||
    url.pathname.startsWith('/go/') ||
    url.pathname === '/api' ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/ql') ||
    url.pathname.startsWith('/kol') ||
    url.pathname.startsWith('/lich-lam-viec') ||
    url.pathname === '/sw.js' ||
    req.destination === 'style' ||
    req.destination === 'script' ||
    /\.(?:css|js|mjs|map)$/i.test(url.pathname)
  ) {
    return;
  }

  // Only provide offline fallback for top-level HTML page navigations (strictly Network-First!)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const ct = String(res.headers.get('content-type') || '').toLowerCase();
          if (res && res.status === 200 && res.type === 'basic' && ct.includes('text/html')) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req)),
    );
  }
});
