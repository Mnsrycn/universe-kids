importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js");
firebase.initializeApp({
 apiKey:"AIzaSyCPHmk4DieNvuHWNrUbq7TehkPSPuT88co",
 authDomain:"universe-kids.firebaseapp.com",
 projectId:"universe-kids",
 storageBucket:"universe-kids.firebasestorage.app",
 messagingSenderId:"85373932722",
 appId:"1:85373932722:web:89c7252c5d8b5c4b4be5ab"
});
const messaging=firebase.messaging();
messaging.onBackgroundMessage(payload=>{
 const notification=payload.notification||{};
 self.registration.showNotification(notification.title||"Universe Kids",{
  body:notification.body||"لديك إشعار جديد من المؤسسة.",
  icon:"./icons/icon-192.png",
  badge:"./icons/icon-192.png",
  data:{url:payload.data?.url||"./index.html"},
  tag:payload.data?.tag||"universe-kids-notification"
 });
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const target=new URL(event.notification.data?.url||"./index.html",self.location.origin).href;
 event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(clients=>{
  for(const client of clients){if("focus" in client){client.navigate(target);return client.focus();}}
  return self.clients.openWindow(target);
 }));
});
const CACHE="universe-kids-v11-shell-v11";
const CORE=["./","./index.html","./parent.html","./manifest.webmanifest","./config.js","./icons/icon.svg","./styles/tokens.css","./styles/app.css","./src/app.js","./src/core/firebase.js","./src/core/router.js","./src/core/session.js","./src/services/pushNotifications.js","./src/services/attendance.js","./src/services/childProfiles.js","./src/services/children.js","./src/services/dashboard.js","./src/services/finance.js","./src/services/operations.js","./src/services/parentAccess.js","./src/services/pickup.js","./src/services/staff.js","./src/services/tutoring.js","./src/views/attendance.js","./src/views/childProfile.js","./src/views/children.js","./src/views/dashboard.js","./src/views/finance.js","./src/views/operations.js","./src/views/pickup.js","./src/views/reports.js","./src/views/staff.js","./src/views/tutoring.js"];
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
