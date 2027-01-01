// Root service worker for Huda App PWA installability.
// Deliberately lets HTML, JSON, API, and navigation requests bypass interception
// so live updates and pharmacy catalogues always load fresh with zero stalls.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  try {
    const url = new URL(req.url);
    if (
      url.origin !== self.location.origin ||
      req.mode === 'navigate' ||
      url.pathname.startsWith('/api/') ||
      url.pathname.endsWith('.json') ||
      url.pathname.endsWith('.html')
    ) {
      return;
    }
  } catch {
    return;
  }
  event.respondWith(fetch(req));
});
