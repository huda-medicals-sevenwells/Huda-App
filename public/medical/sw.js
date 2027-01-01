// Minimal service worker — exists only to satisfy Chrome's PWA installability
// criteria (needed for the one-tap "Install App" button on Android).
// Deliberately does NOT cache anything and lets HTML/JSON requests go straight
// to the browser network stack without interception stalls.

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
