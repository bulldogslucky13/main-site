// Shows reminders, and opens the app when one is tapped. It does not touch how the page loads.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('push', (event) => {
  let message = {};
  try { message = event.data.json(); } catch { /* Show the plain one. */ }
  event.waitUntil(self.registration.showNotification(message.title || 'Daily Bible', {
    body: message.body || 'Today’s readings are waiting.',
    icon: '/daily-bible/icon.png',
    tag: 'today', // A new one replaces the last.
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((pages) => {
    const open = pages.find((page) => new URL(page.url).pathname === '/daily-bible');
    return open ? open.focus() : self.clients.openWindow('/daily-bible');
  }));
});
