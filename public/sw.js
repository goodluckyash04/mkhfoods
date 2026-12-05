/**
 * MKH Catalog Service Worker
 *
 * Strategy:
 *   - Public catalog pages + images: stale-while-revalidate (serve cached
 *     immediately, fetch update in background, never more than 24 h stale).
 *   - Static assets (_next/static): cache-first / immutable (they are
 *     content-hashed so stale = wrong file; they never change once deployed).
 *   - Admin, login, auth, api routes: ALWAYS pass through to the network;
 *     never cache, never intercept POST bodies (server actions).
 *   - Offline fallback: navigation requests that fail (no network, no cache)
 *     get /offline.
 *   - Basket is stored in localStorage — the SW does NOT touch it.
 *
 * Cache names are versioned; old caches are deleted on activate.
 */

const CACHE_VERSION = "v1";
const STATIC_CACHE = `mkh-static-${CACHE_VERSION}`;
const DYNAMIC_CACHE = `mkh-dynamic-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline";

/** Routes that must NEVER be served from cache. */
const BYPASS_PREFIXES = [
  "/admin",
  "/login",
  "/api/",
  "/auth/",
  "/_next/data/", // server-side data fetches for admin pages
];

/** Max age for dynamic (catalog/image) cache entries in milliseconds. */
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

// ---------------------------------------------------------------------------
// Install — pre-cache the offline page and key static assets
// ---------------------------------------------------------------------------
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      // Precache offline page; ignore errors (e.g. offline during install)
      try {
        await cache.add(OFFLINE_URL);
      } catch {
        // If we can't reach the network during install, /offline won't be
        // cached yet — it will be cached lazily on first visit.
      }
      self.skipWaiting();
    })()
  );
});

// ---------------------------------------------------------------------------
// Activate — delete old cache versions
// ---------------------------------------------------------------------------
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== DYNAMIC_CACHE)
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

// ---------------------------------------------------------------------------
// Fetch
// ---------------------------------------------------------------------------
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. Only handle same-origin GET requests.
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return; // let the browser handle it
  }

  const path = url.pathname;

  // 2. Never cache admin/auth/api routes.
  if (BYPASS_PREFIXES.some((p) => path.startsWith(p))) {
    return; // pass-through
  }

  // 3. Immutable static assets (_next/static/**) — cache-first.
  if (path.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // 4. Navigation requests (HTML pages) — network-first with offline fallback.
  if (request.mode === "navigate") {
    event.respondWith(networkFirstWithOfflineFallback(request));
    return;
  }

  // 5. Everything else (catalog JSON, images, fonts, manifests) —
  //    stale-while-revalidate.
  event.respondWith(staleWhileRevalidate(request, DYNAMIC_CACHE, event));
});

// ---------------------------------------------------------------------------
// Strategy helpers
// ---------------------------------------------------------------------------

/**
 * Cache-first: serve from cache; fetch from network only on cache miss and
 * store the response.
 */
async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response("Offline", { status: 503 });
  }
}

/**
 * Stale-while-revalidate: serve cached response immediately (even if stale),
 * always fetch in the background to refresh the cache.
 * Entries older than MAX_AGE_MS are treated as missing (fetch-only).
 */
async function staleWhileRevalidate(request, cacheName, event) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const fetchAndStore = fetch(request)
    .then((response) => {
      if (response.ok) {
        // Store with a timestamp header so we can check age later.
        const toStore = response.clone();
        // We can't mutate Response headers directly; wrap in a new Response.
        const stamped = new Response(toStore.body, {
          status: toStore.status,
          statusText: toStore.statusText,
          headers: new Headers(toStore.headers),
        });
        stamped.headers.set("x-sw-cached-at", Date.now().toString());
        cache.put(request, stamped);
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    // Check age
    const cachedAt = Number(cached.headers.get("x-sw-cached-at") ?? 0);
    if (cachedAt && Date.now() - cachedAt < MAX_AGE_MS) {
      // Serve stale; keep worker alive while background revalidation finishes.
      if (event && typeof event.waitUntil === "function") {
        event.waitUntil(fetchAndStore);
      }
      return cached;
    }
    // Too old — wait for fresh response.
  }

  const fresh = await fetchAndStore;
  if (fresh) return fresh;

  // No network and nothing in cache.
  return new Response("Offline", { status: 503 });
}

/**
 * Network-first for navigation: try the network; on failure serve cache;
 * if neither works, serve /offline.
 */
async function networkFirstWithOfflineFallback(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      // Cache successful page loads so they're available offline.
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    // Network failed — try cache.
    const cached = await caches.match(request);
    if (cached) return cached;

    // Nothing — serve offline page.
    const offlineCached = await caches.match(OFFLINE_URL);
    if (offlineCached) return offlineCached;

    // Offline page not cached yet (first visit while offline). Best effort.
    return new Response(
      "<!doctype html><html><head><meta charset=utf-8><title>Offline</title></head><body><h1>You are offline</h1><p>Please check your internet connection.</p></body></html>",
      { status: 503, headers: { "Content-Type": "text/html" } }
    );
  }
}
