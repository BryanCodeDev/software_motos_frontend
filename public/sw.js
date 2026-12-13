const CACHE_NAME = 'tqtc-v1';
const ASSETS = [
  '/',
  '/logo.jpg',
  '/favicon.ico',
  '/site.webmanifest',
];

// Estrategia: network-first para páginas, cache-first para assets estáticos.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Solo manejar peticiones del mismo origen
  if (url.origin !== self.location.origin) return;

  // Para navegación HTML: intentar red primero, fallback a caché del inicio.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match('/').then((res) => res || new Response('Sin conexión', { status: 503 }))
      )
    );
    return;
  }

  // Para assets estáticos: caché primero, luego red.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).catch(() => {
        // Si falla todo y es una imagen, devolver un placeholder vacío o fallar silenciosamente.
        if (request.destination === 'image') {
          return new Response('', { status: 204, headers: { 'Content-Type': 'image/png' } });
        }
        return new Response('Recurso no disponible sin conexión', { status: 503 });
      });
    })
  );
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});
