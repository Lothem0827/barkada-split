const CACHE = "barkada-split-v4"
const PRECACHE = [
  "/",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/tally-mascot.png",
]
const NAV_TIMEOUT_MS = 2500

function isStaticAsset(url) {
  if (url.pathname.startsWith("/_next/static/")) return true
  if (url.pathname.startsWith("/fonts/")) return true
  if (url.pathname.startsWith("/brand/")) return true
  if (url.pathname.startsWith("/invite/")) return true
  if (url.pathname.startsWith("/settle/")) return true
  return /\.(?:js|css|woff2?|ttf|otf|png|jpe?g|gif|svg|webp|ico)$/i.test(url.pathname)
}

function isNavigationRequest(request) {
  if (request.mode === "navigate") return true
  const accept = request.headers.get("accept") || ""
  return accept.includes("text/html")
}

function isRscRequest(request, url) {
  if (request.headers.get("RSC") === "1") return true
  if (request.headers.get("Next-Router-Prefetch") === "1") return true
  return url.searchParams.has("_rsc")
}

async function putCache(request, response) {
  if (!response || !response.ok) return
  const cache = await caches.open(CACHE)
  await cache.put(request, response.clone())
}

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  await putCache(request, response)
  return response
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(request)
  const fetching = fetch(request)
    .then(async (response) => {
      await putCache(request, response)
      return response
    })
    .catch(() => cached)
  return cached || fetching
}

async function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(request, { signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function matchNavigationFallback(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  return caches.match("/")
}

async function networkThenCache(request, { timeoutMs, navigation }) {
  const cached = await caches.match(request)
  try {
    const response = cached
      ? await fetchWithTimeout(request, timeoutMs)
      : await fetch(request)
    await putCache(request, response)
    return response
  } catch {
    if (cached) return cached
    if (navigation) {
      const fallback = await matchNavigationFallback(request)
      if (fallback) return fallback
    }
    throw new Error("offline")
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith("/_next/webpack-hmr")) return

  if (isStaticAsset(url)) {
    event.respondWith(url.pathname.startsWith("/_next/static/") ? cacheFirst(request) : staleWhileRevalidate(request))
    return
  }

  const navigation = isNavigationRequest(request)
  if (navigation || isRscRequest(request, url)) {
    event.respondWith(networkThenCache(request, { timeoutMs: NAV_TIMEOUT_MS, navigation }))
    return
  }

  event.respondWith(networkThenCache(request, { timeoutMs: NAV_TIMEOUT_MS, navigation: false }))
})

self.addEventListener("push", (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : "" }
  }
  const title = typeof data.title === "string" && data.title ? data.title : "Tally"
  const options = {
    body: typeof data.body === "string" ? data.body : "",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: typeof data.tag === "string" && data.tag ? data.tag : undefined,
    renotify: Boolean(data.tag),
    vibrate: [90, 40, 90],
    data: { url: typeof data.url === "string" && data.url ? data.url : "/" },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const raw = (event.notification.data && event.notification.data.url) || "/"
  let target
  try {
    const url = new URL(raw, self.location.origin)
    target = url.origin === self.location.origin ? url.href : self.location.origin + "/"
  } catch {
    target = self.location.origin + "/"
  }
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
      for (const client of windows) {
        try {
          if (new URL(client.url).origin !== self.location.origin) continue
          await client.focus()
          if (typeof client.navigate === "function") {
            await client.navigate(target).catch(() => {})
          }
          return
        } catch {
          // Try the next window.
        }
      }
      await self.clients.openWindow(target)
    })()
  )
})
