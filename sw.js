/* Universe Kids V8 Pro — versioned offline shell and safe asset refresh. */
'use strict';
const CACHE = 'universe-kids-v9-design-1';
const LOCAL = [
  './','./index.html','./config.js','./extras.js','./pickup.js','./recap.js',
  './monthly.js','./plus.js','./v8pro.js','./v8pro.css','./manifest.json',
  './logo.svg','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./icon-180.png'
];
const SDK = ['app','auth','firestore','functions'].map(function(name) {
  return 'https://www.gstatic.com/firebasejs/10.12.2/firebase-' + name + '-compat.js';
});
function isAppAsset(request) {
  return ['document','script','style','image','font'].includes(request.destination) ||
    LOCAL.some(function(path) { return new URL(path, self.registration.scope).pathname === new URL(request.url).pathname; });
}
async function precacheSafe(cache, urls) {
  await Promise.allSettled(urls.map(async function(url) {
    try {
      const response = await fetch(url, { cache:'no-cache' });
      if (response.ok) await cache.put(url, response);
    } catch (_) {}
  }));
}
self.addEventListener('install', function(event) {
  event.waitUntil(caches.open(CACHE)
    .then(function(cache) { return precacheSafe(cache, LOCAL.concat(SDK)); })
    .then(function() { return self.skipWaiting(); }));
});
self.addEventListener('activate', function(event) {
  event.waitUntil(caches.keys()
    .then(function(keys) {
      return Promise.all(keys.filter(function(key) {
        return key.indexOf('universe-kids-') === 0 && key !== CACHE;
      }).map(function(key) { return caches.delete(key); }));
    })
    .then(function() { return self.clients.claim(); })
    .then(async function() {
      const windows = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
      windows.forEach(function(client) {
        client.postMessage({ type:'SW_UPDATED', cache:CACHE });
      });
    }));
});
self.addEventListener('fetch', function(event) {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (SDK.indexOf(request.url) !== -1) {
    event.respondWith(caches.open(CACHE).then(async function(cache) {
      const cached = await cache.match(request);
      const refresh = fetch(request).then(function(response) {
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      }).catch(function() { return null; });
      return cached || await refresh || Response.error();
    }));
    return;
  }

  if (url.origin !== self.location.origin || !isAppAsset(request)) return;
  event.respondWith(fetch(request).then(function(response) {
    if (response && response.ok && response.type === 'basic') {
      const key = url.search ? new Request(url.origin + url.pathname) : request;
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(function(cache) { return cache.put(key, copy); }));
    }
    return response;
  }).catch(async function() {
    const cache = await caches.open(CACHE);
    const exact = await cache.match(request);
    if (exact) return exact;
    const plain = await cache.match(url.origin + url.pathname);
    if (plain) return plain;
    if (request.mode === 'navigate') {
      return await cache.match('./index.html') || Response.error();
    }
    return Response.error();
  }));
});
self.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
