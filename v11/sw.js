const CACHE="universe-kids-v11-shell-v4";
const CORE=["./","./index.html","./parent.html","./manifest.webmanifest","../icon-192.png","../icon-512.png","../icon-maskable-512.png","./styles/tokens.css","./styles/app.css","./src/app.js","./src/core/firebase.js","./src/core/router.js","./src/core/session.js","./src/services/attendance.js","./src/services/childProfiles.js","./src/services/children.js","./src/services/dashboard.js","./src/services/finance.js","./src/services/operations.js","./src/services/parentAccess.js","./src/services/pickup.js","./src/services/staff.js","./src/services/tutoring.js","./src/views/attendance.js","./src/views/childProfile.js","./src/views/children.js","./src/views/dashboard.js","./src/views/finance.js","./src/views/operations.js","./src/views/pickup.js","./src/views/reports.js","./src/views/staff.js","./src/views/tutoring.js"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("universe-kids-v11-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=="GET"||url.origin!==self.location.origin||!url.pathname.includes("/v11/"))return;
 if(request.mode==="navigate"){
  event.respondWith(fetch(request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put("./index.html",copy));}return response;}).catch(()=>caches.match("./index.html")));
  return;
 }
 event.respondWith(fetch(request).then(response=>{
  if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}
  return response;
 }).catch(()=>caches.match(request)));
});
