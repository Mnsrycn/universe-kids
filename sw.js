/* Root compatibility worker: routes the legacy PWA entry to V11 without touching V11 caches. */
'use strict';
const CACHE = 'universe-kids-root-redirect-v11-1';
const ROOT_FILES = ['./', './index.html'];
const ROOT_SCOPE = new URL(self.registration.scope).pathname;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ROOT_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key === 'universe-kids-v10-workspace-ui-1')
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // V11 has its own, narrower service-worker scope and cache lifecycle.
  if (url.pathname.startsWith(ROOT_SCOPE + 'v11/')) return;
  if (request.mode !== 'navigate') return;
  if (url.pathname !== ROOT_SCOPE && url.pathname !== ROOT_SCOPE + 'index.html') return;
  event.respondWith(fetch(request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put('./index.html', copy));
    }
    return response;
  }).catch(async () => {
    const cache = await caches.open(CACHE);
    return await cache.match('./index.html') || Response.error();
  }));
});
