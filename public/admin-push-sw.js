// VisitAdmin Native Push Notification Service Worker
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification && event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (let i = 0; i < windowClients.length; i += 1) {
        const client = windowClients[i];
        if ('focus' in client) {
          client.focus();
          if (targetUrl && 'navigate' in client) {
            try {
              const absolute = new URL(targetUrl, self.location.origin).href;
              return client.navigate(absolute);
            } catch (_) {
              return client;
            }
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        const absolute = new URL(targetUrl, self.location.origin).href;
        return self.clients.openWindow(absolute);
      }
      return undefined;
    })
  );
});
