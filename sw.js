const CACHE_NAME = 'coffee-v1';
const DYNAMIC_CACHE = 'coffee-dynamic-v1';

const FILES_TO_CACHE = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/manifest.json',
  '/coffee.jpg',
  '/offline.html'
];

self.addEventListener('message', event => {
  if (event.data && event.data.action === 'skipWaiting') {
    self.skipWaiting();
  }
});

self.addEventListener('install', event => {
  console.log('[SW] Install');
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      console.log('[SW] Caching app shell');
      return cache.addAll(FILES_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  console.log('[SW] Activate');
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME && key !== DYNAMIC_CACHE)
          .map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {

  if (event.request.url.includes('/api/')) {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const clone = response.clone();
          caches.open(DYNAMIC_CACHE).then(cache => {
            cache.put(event.request, clone);
          });
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request)
        .then(networkResponse => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => {
              cache.put(event.request, clone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          if (
            event.request.headers.get('accept') &&
            event.request.headers.get('accept').includes('text/html')
          ) {
            return caches.match('/offline.html');
          }

          return new Response('Офлайн. Ресурс недоступний.', {
            headers: { 'Content-Type': 'text/plain' }
          });
        });
    })
  );
});

self.addEventListener('sync', event => {
  if (event.tag === 'send-order') {
    event.waitUntil(
      fetch('/api/send-order', {
        method: 'POST',
        body: JSON.stringify({ item: 'Лате' })
      })
        .then(() =>
          self.clients.matchAll().then(clients => {
            clients.forEach(client =>
              client.postMessage('Замовлення відправлено!')
            );
          })
        )
        .catch(err => console.log('[SW] Sync error:', err))
    );
  }
});
