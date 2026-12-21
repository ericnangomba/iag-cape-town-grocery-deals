/* IAG Cape Town Grocery Deals & Discounts preview — offline shell for the review build. */
const CACHE = 'ctdeals-preview-v10';

const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/fonts/dm-sans-latin.woff2',
  '/fonts/plus-jakarta-sans-latin.woff2',
  '/fonts/ibm-plex-mono-400.woff2',
  '/fonts/ibm-plex-mono-500.woff2',
  '/fonts/ibm-plex-mono-600.woff2',
  '/images/maize.jpg',
  '/images/rice.jpg',
  '/images/sugar.jpg',
  '/images/margarine.jpg',
  '/images/washing.jpg',
  '/images/cleaning.jpg',
  '/images/softdrink.jpg',
  '/images/dairy.jpg',
  '/images/coffee.jpg',
  '/images/creamer.jpg',
  '/images/meat.jpg',
  '/images/veggies.jpg'
];

/* Vite hashes the JS/CSS filenames, so read them from the built HTML at install time. */
async function appAssets() {
  try {
    const res = await fetch('/index.html', { cache: 'no-store' });
    if (!res.ok) return [];
    const html = await res.text();
    const matches = html.match(/(?:src|href)="(\/assets\/[^"]+)"/g) || [];
    return matches.map((m) => m.match(/\/assets\/[^"]+/)[0]);
  } catch {
    return [];
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    appAssets()
      .then((assets) => caches.open(CACHE).then((cache) => cache.addAll([...SHELL, ...assets])))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ctdeals-preview-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html', { ignoreVary: true }).then((hit) => hit || caches.match('/', { ignoreVary: true })))
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreVary: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
