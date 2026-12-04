// Loaded by the service worker. Tapping the daily reminder opens Harmony OS on today's quests.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL('./#stats-training', self.registration.scope).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url.startsWith(self.registration.scope))
      if (open) {
        return Promise.resolve(open.navigate ? open.navigate(url) : undefined)
          .catch(() => undefined)
          .then(() => open.focus())
      }
      return self.clients.openWindow(url)
    }),
  )
})
