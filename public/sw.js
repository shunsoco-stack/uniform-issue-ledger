const CACHE_PREFIX = "uil-shell-";
const CACHE_NAME = CACHE_PREFIX + "v1";
const ROUTES = ["/", "/issues", "/issues/new", "/garments", "/backup", "/about"];
const PUBLIC_ASSETS = ["/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

function dependencyUrls(source) {
  const paths = new Set();
  const chunks = /(?:\/_next\/)?static\/[\w./%-]+\.(?:js|css)(?:\?[\w%&=.-]+)?/gi;
  for (const match of source.matchAll(chunks)) {
    const path = match[0];
    paths.add(path.startsWith("/_next/") ? path : "/_next/" + path);
  }
  for (const match of source.matchAll(/href=["'](\/icon\.svg(?:\?[^"'<>\s]*)?)["']/gi)) {
    paths.add(match[1].replace(/&amp;/g, "&"));
  }
  return paths;
}

async function cacheAsset(cache, path, pending) {
  if (pending.has(path)) return;
  pending.add(path);

  const cached = await cache.match(path);
  if (cached) return;

  const response = await fetch(path, { cache: "reload" });
  if (!response.ok) throw new Error("Unavailable asset: " + path);
  const dependencies = /\.js(?:\?|$)/i.test(path)
    ? dependencyUrls(await response.clone().text())
    : [];
  await Promise.all(
    Array.from(dependencies, (dependency) => cacheAsset(cache, dependency, pending)),
  );
  await cache.put(path, response);
}

async function cacheDocument(cache, path, response, pending) {
  const html = await response.clone().text();
  await Promise.all(Array.from(dependencyUrls(html), (asset) => cacheAsset(cache, asset, pending)));
  await cache.put(path, response);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const pending = new Set();
      await Promise.all([
        ...ROUTES.map(async (path) => {
          const response = await fetch(path, { cache: "reload", headers: { Accept: "text/html" } });
          if (!response.ok) throw new Error("Unavailable route: " + path);
          await cacheDocument(cache, path, response, pending);
        }),
        ...PUBLIC_ASSETS.map((asset) => cacheAsset(cache, asset, pending)),
      ]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

function routeShell(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (ROUTES.includes(path)) return path;
  return ROUTES.slice(1)
    .reverse()
    .find((route) => path.startsWith(route + "/"));
}

async function navigate(request, url, event) {
  const cache = await caches.open(CACHE_NAME);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const shell = routeShell(path);
  try {
    const response = await fetch(request);
    if (response.ok && ROUTES.includes(path) && !url.search) {
      event.waitUntil(cacheDocument(cache, path, response.clone(), new Set()).catch(() => {}));
    }
    if (response.ok || response.status < 500) return response;
    const fallback = shell ? await cache.match(shell) : null;
    return fallback ?? response;
  } catch {
    const fallback = shell ? await cache.match(shell) : null;
    return (
      fallback ??
      new Response("オフラインです。", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    );
  }
}

async function serveAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(navigate(request, url, event));
  } else if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/icon.svg" ||
    PUBLIC_ASSETS.includes(url.pathname)
  ) {
    event.respondWith(serveAsset(request));
  }
});
