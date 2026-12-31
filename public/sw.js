// v5 (2026-12-31): intermittent "Application error: a client-side
// exception" after deploys. Root causes fixed here: (1) error
// responses (404 for a deleted old JS chunk) were cached and then
// served forever; (2) a failed JS/CSS fetch fell back to a PNG,
// which the browser tried to parse as script; (3) the cache name
// had not changed across several deploys, so stale HTML/chunks
// survived. Version bump purges every older cache on activate.
const CACHE_NAME = "swalekhani-shell-v5-chunkfix";
const OFFLINE_URL = "/offline";
const APP_SHELL = [
  "/",
  "/offline",
  // "/tools" was removed 2026-12-04: next.config.ts 308-redirects it to
  // /templates, so caching it stored a redirect, not a page. Cache the
  // real destinations instead: the template gallery and the studio
  // (the highest-priority page in sitemap.ts).
  "/templates",
  "/tools/letterpad-generator",
  "/about",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/favicon-16x16.png",
  "/favicon-32x32.png",
  "/apple-touch-icon.png",
  "/icon-192.png",
  "/icon-512.png",
  "/brand/site-logo.png",
  "/googlec504a98589d31ca6.html",
];

self.addEventListener("install", (event) => {
  // cache.addAll() is atomic: one failed URL (a 404, a redirect loop,
  // an offline first visit) aborts the whole install. Cache each URL
  // individually so one bad entry can no longer break offline support.
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        APP_SHELL.map((url) => cache.add(url).catch(() => undefined))
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

const NETWORK_ONLY_PREFIXES = ["/dashboard", "/super-admin", "/admin", "/api/"];

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  // Authenticated/private areas and APIs: never cached, never served
  // from cache — straight to the network every time.
  if (NETWORK_ONLY_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // Only cache successful pages; caching an error page would
          // serve it again on the next offline/flaky load.
          if (response.ok) {
            const cloned = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cloned));
          }
          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(event.request);
          return cachedPage || caches.match(OFFLINE_URL) || caches.match("/");
        })
    );
    return;
  }

  // Next.js build assets: hashed filenames change every deploy and
  // old chunks are deleted. Network-first so a stale cached chunk
  // (or a cached 404) can never break a fresh page; cache is only
  // an offline fallback, and only successful responses are stored.
  if (url.pathname.startsWith("/_next/")) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const cloned = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cloned));
          } else {
            // Deleted chunk: purge any stale copy so it is not
            // served again; the error boundary reloads the page
            // once to pick up the new build.
            caches.open(CACHE_NAME).then((cache) => cache.delete(event.request));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached) return cached;
          throw new Error("offline and not cached");
        })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const cloned = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cloned));
          }
          return response;
        })
        .catch(() => {
          // Image fallback only for images. Returning a PNG for a
          // script/style request causes a client-side exception.
          if (event.request.destination === "image") {
            return caches.match("/logo4-icon-192.png");
          }
          throw new Error("offline and not cached");
        });
    })
  );
});

/* ──────────────────────────────────────────────────────────────────────────
   WORKSTREAM 4 (2026-12-04) — Web Push handlers. APPENDED ONLY; nothing
   above this block was changed. (Workstream 3 owns the cache logic above —
   this section only handles `push` and `notificationclick`.)
   - `push`: shows a notification. With no message body (the /api/push/test
     ping) it shows a fixed test message. With a JSON body { title, body,
     url } it shows that instead. Real content pushes need the `web-push`
     package — see docs/push-newsletter-setup.md.
   - `notificationclick`: focuses an already-open Swalekhani tab, or opens
     the notification's URL (home page by default). Closing the
     notification dismisses it; no tracking is sent anywhere.
   ────────────────────────────────────────────────────────────────────────── */
self.addEventListener("push", (event) => {
  let title = "Test notification from Swalekhani";
  let body = "Notifications are working. You can turn them off any time in Notification settings.";
  let url = "/";

  if (event.data) {
    try {
      const data = event.data.json();
      if (typeof data.title === "string" && data.title) title = data.title;
      if (typeof data.body === "string" && data.body) body = data.body;
      if (
        typeof data.url === "string" &&
        data.url.startsWith("/") &&
        !data.url.startsWith("//") &&
        !data.url.startsWith("/\\") &&
        !/[\s\u0000-\u001f\u007f]/.test(data.url)
      ) url = data.url;
    } catch {
      // Non-JSON push body: keep the default test message.
    }
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/logo4-icon-192.png",
      badge: "/logo4-icon-192.png",
      data: { url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    })
  );
});
