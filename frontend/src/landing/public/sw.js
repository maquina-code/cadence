/* global self, caches */
// The app used to live on this domain and installed a service worker here, which would keep showing the
// app's cached pages instead of this one. Browsers fetch /sw.js again on their next visit: this version
// clears the app's caches, removes itself and reloads the open tabs, which then get the landing page.
self.addEventListener('install', () => {
	self.skipWaiting()
})

self.addEventListener('activate', event => {
	event.waitUntil((async () => {
		const keys = await caches.keys()
		await Promise.all(keys.map(key => caches.delete(key)))
		await self.registration.unregister()
		const windows = await self.clients.matchAll({type: 'window'})
		windows.forEach(client => client.navigate(client.url))
	})())
})
