const CACHE = "housie-v1";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/manifest.webmanifest", "/icon.svg"]))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const keep = (key) => (res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(key, c)); } return res; };
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).then(keep("/")).catch(() => caches.match("/")));
  else if (url.pathname.startsWith("/assets/")) e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep(e.request))));
});
