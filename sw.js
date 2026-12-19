const CACHE = 'universe-kids-v5-static-2';
const ASSETS = ['./manifest.json','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./icon-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>(k.startsWith('universe-kids-v4-static-')||k.startsWith('universe-kids-v5-static-'))&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch', e => { const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==self.location.origin) return; if(!ASSETS.some(a=>new URL(a,self.registration.scope).href===u.href)) return; e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request))||fetch(e.request))); });
