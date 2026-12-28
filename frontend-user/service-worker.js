const CACHE_NAME = "webstore-user-v2.6";
const APP_SHELL = ["./", "./index.html", "./animation.html", "./offline.html", "./css/style.css", "./js/app.js", "./js/config.js", "./js/api.js", "./js/theme.js", "./js/consent-gate.js", "./js/pwa-install-prompt.js", "./pages/project.html", "./pages/categories.html", "./pages/contact.html", "./pages/conditions.html", "./pages/confidentialite.html", "./pages/cookies.html", "./pages/developer.html", "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png"];
self.addEventListener("install", event => { event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("webstore-user-") && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim())); });
async function refresh(request, cache) { try { const response = await fetch(request, { cache: "no-cache" }); if (response && response.ok) await cache.put(request, response.clone()); return response; } catch (_) { return null; } }
self.addEventListener("fetch", event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (req.destination === "image" && /(?:icon|logo|project)/i.test(url.pathname)) {
    event.respondWith((async () => { const cache = await caches.open(CACHE_NAME); const cached = await cache.match(req); const update = refresh(req, cache); if (cached) { event.waitUntil(update); return cached; } return (await update) || Response.error(); })()); return;
  }
  if (req.mode === "navigate" || req.destination === "document") {
    event.respondWith((async () => { const cache = await caches.open(CACHE_NAME); const cached = await cache.match(req, { ignoreSearch: true }); const update = refresh(req, cache); if (cached) { event.waitUntil(update); return cached; } const fresh = await update; if (fresh) return fresh; return (await cache.match("./offline.html")) || new Response("Vous êtes hors ligne.", { headers: { "Content-Type": "text/plain; charset=utf-8" } }); })()); return;
  }
  event.respondWith((async () => { const cache = await caches.open(CACHE_NAME); const cached = await cache.match(req); const update = refresh(req, cache); if (cached) { event.waitUntil(update); return cached; } return (await update) || Response.error(); })());
});


/* Notifications WEB STORE — visiteurs et utilisateurs abonnés. */
self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (_) {}
  event.waitUntil(self.registration.showNotification(data.title || "WEB STORE", {
    body: data.body || "Vous avez une nouvelle information.",
    icon: "./icons/icon-192.png",
    badge: "./icons/icon-192.png",
    data: { url: data.url || "/" }
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const requested = new URL(event.notification.data && event.notification.data.url || "/", self.location.origin);
  const target = requested.origin === self.location.origin ? requested.href : new URL("/", self.location.origin).href;
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsList) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.navigate(target);
        return client.focus();
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(target);
  })());
});
