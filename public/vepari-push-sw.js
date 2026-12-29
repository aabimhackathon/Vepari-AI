/* VEPARI AI — Minimal Same-Origin Web Push Service Worker (Phase 04) */

self.addEventListener('push', (event) => {
  let payload = {
    title: 'VEPARI AI Monitoring Alert',
    body: 'New sector or policy intelligence matched your workspace monitoring rules.',
    deepLinkPath: '/app/monitoring',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        const safePath =
          typeof parsed.deepLinkPath === 'string' &&
          parsed.deepLinkPath.startsWith('/app') &&
          !parsed.deepLinkPath.startsWith('//')
            ? parsed.deepLinkPath
            : '/app/monitoring';
        payload = {
          title:
            typeof parsed.title === 'string' && parsed.title.trim()
              ? parsed.title.slice(0, 140)
              : payload.title,
          body:
            typeof parsed.body === 'string' && parsed.body.trim()
              ? parsed.body.slice(0, 260)
              : payload.body,
          deepLinkPath: safePath,
        };
      }
    } catch {
      // Fall back to safe static copy if payload cannot be parsed cleanly
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      data: { deepLinkPath: payload.deepLinkPath },
      tag: 'vepari-monitoring-alert',
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawPath = event.notification.data?.deepLinkPath;
  const targetPath =
    typeof rawPath === 'string' && rawPath.startsWith('/app') && !rawPath.startsWith('//')
      ? rawPath
      : '/app/monitoring';
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          if ('navigate' in client && typeof client.navigate === 'function') {
            return client.navigate(targetUrl).then(() => client.focus());
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
