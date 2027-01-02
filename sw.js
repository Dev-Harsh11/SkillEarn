const CACHE_NAME = 'skillearn-pwa-v12';
const STATIC_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './src/js/storage.js',
  './src/js/notificationMessages.js',
  './src/js/todoStore.js',
  './src/js/videoResume.js',
  './src/js/notificationsGate.js',
  './src/js/alarmCalls.js',
  './src/js/pwaUpdate.js',
  './assets/logo-192.png',
  './assets/logo-512.png',
  './assets/logo-512-maskable.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  // Stay in waiting state until user clicks Settings -> Update App
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  // Delete ALL existing caches on activation for a guaranteed fresh shell
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification?.data || {};
  const route = data.route || 'home';
  const targetUrl = data.url || `./index.html#${encodeURIComponent(route)}`;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          const focusPromise = client.focus();
          return focusPromise.then((focused) => {
            if (data.url && 'navigate' in focused) {
              return focused.navigate(data.url).catch(() => {
                focused.postMessage({ type: 'NOTIFICATION_NAVIGATE', route, url: targetUrl });
              });
            }
            focused?.postMessage({ type: 'NOTIFICATION_NAVIGATE', route, url: targetUrl });
            return focused;
          });
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
    })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
            }
          })
          .catch(() => {});
        return cached;
      }

      return fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
