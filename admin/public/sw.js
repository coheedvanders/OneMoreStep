// The admin app's service worker, hand-written. It caches the app's own files, listed here,
// and nothing else: API requests go to other origins and are never touched, because they
// hold player text and the access headers. Always the network first, so a new build shows
// at once; the cache is only for opening the app with no network.
const CACHE = 'oms-admin-shell-v1';
const APP_FILES = [
  '/',
  '/index.html',
  '/assets/admin.js',
  '/assets/admin.css',
  '/manifest.webmanifest',
  '/icons/ios/32.png',
  '/icons/android/launchericon-48x48.png',
  '/icons/android/launchericon-72x72.png',
  '/icons/android/launchericon-96x96.png',
  '/icons/android/launchericon-144x144.png',
  '/icons/android/launchericon-192x192.png',
  '/icons/android/launchericon-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !APP_FILES.includes(url.pathname)) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(url.pathname, copy));
        }
        return response;
      })
      .catch(() => caches.match(url.pathname).then((cached) => cached ?? Response.error())),
  );
});
