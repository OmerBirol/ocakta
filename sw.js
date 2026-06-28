const CACHE = "ocakta-v33";
const ASSETS = ["/", "/index.html", "/explore.html", "/css/style.css", "/css/home.css"];
const AUTH_PAGES = new Set(["/login.html", "/register.html"]);
const LIVE_JS = new Set([
  "/js/api.js",
  "/js/config.js",
  "/js/store.js",
  "/js/login.js",
  "/js/recipe.js",
  "/js/profile.js",
  "/js/nutrition-client.js",
  "/js/shopping.js",
  "/js/notifications.js",
  "/js/realtime.js",
  "/js/app.js",
  "/js/home.js",
  "/js/sidebar.js",
]);

function isHtmlRequest(request) {
  const accept = request.headers.get("accept") || "";
  if (accept.includes("text/html")) return true;
  const path = new URL(request.url).pathname;
  return path.endsWith(".html") || path === "/";
}

function isLiveJs(pathname) {
  if (LIVE_JS.has(pathname)) return true;
  return pathname.startsWith("/js/");
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api/")) return;

  if (AUTH_PAGES.has(url.pathname) || isLiveJs(url.pathname)) {
    event.respondWith(
      fetch(new Request(event.request, { cache: "no-store" })).catch(() =>
        caches.match(event.request)
      )
    );
    return;
  }

  if (isHtmlRequest(event.request)) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
