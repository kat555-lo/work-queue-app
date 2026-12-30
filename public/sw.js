/* global self, caches, fetch, Response, URL */
/* Lets the queue open without a connection. Gig data is kept by the page. */
const CACHE = 'bn-v1'

const cacheable = (url) =>
  (url.origin === self.location.origin && !url.pathname.startsWith('/api/')) ||
  url.hostname === 'fonts.googleapis.com' ||
  url.hostname === 'fonts.gstatic.com'

async function store(request, response) {
  if (response.ok || response.type === 'opaque') {
    const cache = await caches.open(CACHE)
    await cache.put(request, response.clone())
  }
  return response
}

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) =>
  event.waitUntil(self.clients.claim()),
)

self.addEventListener('message', (event) => {
  if (!Array.isArray(event.data)) return
  event.waitUntil(
    Promise.allSettled(
      event.data
        .filter((u) => cacheable(new URL(u, self.location.origin)))
        .map(async (u) => store(u, await fetch(u))),
    ),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || !cacheable(url)) return

  // Built files carry a hash in their name, so a cached one never goes stale.
  if (
    url.pathname.startsWith('/assets/') ||
    url.hostname.startsWith('fonts.')
  ) {
    event.respondWith(
      caches
        .match(request, { ignoreVary: true })
        .then((hit) => hit ?? fetch(request).then((r) => store(request, r))),
    )
    return
  }

  // Everything else comes from the network, so a new deploy shows at once.
  event.respondWith(
    fetch(request)
      .then((r) => store(request, r))
      .catch(async () => {
        const hit =
          (await caches.match(request, { ignoreVary: true })) ??
          (request.mode === 'navigate' && (await caches.match('/')))
        return hit || Response.error()
      }),
  )
})
