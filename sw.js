// Lets the app be installed and show notifications
self.addEventListener('fetch', () => {});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(clients.openWindow('./'));
});
