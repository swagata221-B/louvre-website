// Louvre Guardian service worker: makes the game (/play/) installable and playable offline.
// It is registered with scope /play/, so it never touches the cinematic website at /.
// The app shell is cached on install; artwork and textures are cached the first time
// they are seen, so galleries you have visited load instantly and work without a network.
const VERSION = 'lg-v2';
const SHELL = ['/play/', '/play/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/images/louvre-hero.jpg'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Pages: network first so updates arrive, cache as the offline fallback.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put('/play/index.html', copy)); return res; }).catch(() => caches.match('/play/index.html')));
    return;
  }
  // Built code, images and textures: cache first (file names of built code change with each release).
  if (/\.(js|css|jpg|jpeg|png|webp|json|webmanifest|woff2?)$/.test(url.pathname)) {
    event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
