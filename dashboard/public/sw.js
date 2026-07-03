const CACHE_NAME = 'centro-ganancias-v4'
const API_CACHE_NAME = 'centro-ganancias-api-v2'
const PAGES_CACHE_NAME = 'centro-ganancias-pages-v1'

const STATIC_CACHE = ['/offline.html']

const API_CACHE_URLS = [
  '/api/auth/me',
  '/api/stats',
  '/api/grupos',
  '/api/turnos',
  '/api/income-chart',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_CACHE))
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && key !== API_CACHE_NAME && key !== PAGES_CACHE_NAME) {
            return caches.delete(key)
          }
        })
      )
    )
  )
  self.clients.claim()
})

function shouldCacheAPI(pathname) {
  return API_CACHE_URLS.some((api) => pathname.startsWith(api))
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  // APIs — network first, cache fallback
  if (url.pathname.startsWith('/api/')) {
    if (shouldCacheAPI(url.pathname)) {
      event.respondWith(
        fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone()
              caches.open(API_CACHE_NAME).then((cache) => cache.put(request, copy))
            }
            return response
          })
          .catch(() =>
            caches.match(request).then((cached) =>
              cached ||
              new Response(JSON.stringify({ error: 'offline' }), {
                status: 503,
                headers: { 'Content-Type': 'application/json' },
              })
            )
          )
      )
    }
    return
  }

  // HTML pages — network first, cache fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone()
            caches.open(PAGES_CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() =>
          caches.match(request, { cacheName: PAGES_CACHE_NAME })
            .then((cached) => cached || caches.match(request))
            .then((cached) => {
              if (cached) return cached

              if (url.pathname === '/' || url.pathname === '') {
                return caches.match('/dashboard', { cacheName: PAGES_CACHE_NAME })
                  .then((c) => c || caches.match('/admin', { cacheName: PAGES_CACHE_NAME }))
                  .then((c) => c || caches.match('/offline.html'))
              }

              return caches.match('/offline.html')
            })
        )
    )
    return
  }

  // Static assets — cache first
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
    )
  )
})

self.addEventListener('message', (event) => {
  // Clear user data on logout
  if (event.data?.type === 'CLEAR_USER_CACHE') {
    event.waitUntil(
      Promise.all([caches.delete(API_CACHE_NAME), caches.delete(PAGES_CACHE_NAME)])
    )
  }

  // Pre-cache pages on successful authentication
  if (event.data?.type === 'USER_AUTHENTICATED') {
    const { rol } = event.data

    if (!rol || !['admin', 'usuario'].includes(rol)) return

    event.waitUntil(
      caches.open(PAGES_CACHE_NAME).then(async (cache) => {
        const pages = ['/dashboard']
        if (rol === 'admin') pages.push('/admin')

        for (const page of pages) {
          try {
            const response = await fetch(page)
            if (response.ok) await cache.put(page, response)
          } catch {
            // Non-critical — page will be cached on next visit
          }
        }
      })
    )
  }
})