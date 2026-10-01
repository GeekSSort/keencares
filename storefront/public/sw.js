/* KeenCares service worker: fast repeat visits + a friendly offline screen.
   Never caches the API, the bag or checkout (those must always be live). */
const VERSION = "kc-v1"
const STATIC = `${VERSION}-static`
const OFFLINE = "/offline.html"

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.addAll([OFFLINE, "/keencares-logo.svg", "/icon-192.png"])))
  self.skipWaiting()
})

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
  )
  self.clients.claim()
})

self.addEventListener("fetch", (e) => {
  const req = e.request
  if (req.method !== "GET") return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // Pages: always network (prices/stock change), offline screen if there's no connection
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match(OFFLINE)))
    return
  }
  // Build assets are content-hashed: cache forever
  if (url.pathname.startsWith("/_next/static/") || /\.(woff2?|png|svg|ico)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              caches.open(STATIC).then((c) => c.put(req, copy))
            }
            return res
          })
      )
    )
  }
})
