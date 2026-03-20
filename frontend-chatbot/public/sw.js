const CACHE_NAME = "travelmate-pwa-v2"
const OFFLINE_URL = "/"
const PRECACHE_URLS = ["/", "/manifest.webmanifest"]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)),
  )
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey)),
        ),
      ),
  )
  self.clients.claim()
})

function shouldCache(request, response) {
  if (request.method !== "GET") return false
  if (!response || response.status !== 200) return false

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return false

  const cacheControl = response.headers.get("Cache-Control") || ""
  if (cacheControl.includes("no-store")) return false

  return true
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return

  const url = new URL(request.url)
  const acceptsHtml = (request.headers.get("accept") || "").includes("text/html")

  if (request.mode === "navigate" || acceptsHtml) {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL)),
    )
    return
  }

  if (url.pathname.startsWith("/_next/")) return

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse

      return fetch(request)
        .then((networkResponse) => {
          const responseClone = networkResponse.clone()

          if (shouldCache(request, networkResponse)) {
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone).catch(() => {})
            })
          }

          return networkResponse
        })
        .catch(() => caches.match(OFFLINE_URL))
    }),
  )
})
