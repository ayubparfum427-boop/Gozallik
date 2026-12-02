// Beauty Luxe AI — oddiy service worker: ilovani o'rnatish imkonini beradi.
// Ma'lumotlar har doim internetdan olinadi (narx va ombor har doim yangi bo'lishi uchun); internet bo'lmasa — oflayn sahifa.
const OFFLINE = "/offline.html";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open("bl-v1").then((c) => c.addAll([OFFLINE, "/icon-192.png", "/admin-icon-192.png"])));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE)));
  }
});
