const CACHE_NAME = 'tqtc-v1';
const ASSETS = [
  '/',
  '/logo.jpg',
  '/favicon.ico',
  '/site.webmanifest',
];

// Solo manejar navegación (HTML). Los assets estáticos (JS/CSS/imágenes)
// van directo a la red sin intervención del service worker.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match('/').then((res) => res || new Response('Sin conexión', { status: 503 }))
      )
    );
  }
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});
