// Gym Tracker service worker: network first, cache fallback, so it opens offline in the gym.
const C = "gym-tracker-v10";
const SHELL = ["./", "index.html", "app.css", "app.js", "exercises.js", "library.js", "plan.js", "trainer.js", "social.js", "card.js", "fuel.js", "formcheck.js", "../account.js", "lib/three.module.min.js", "manifest.webmanifest", "icons/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !(u.pathname.includes("/gym/") || u.pathname.endsWith("/account.js"))) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
