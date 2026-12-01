const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const ORIGIN = "https://uniform.example.test";
const ROUTES = ["/", "/issues", "/issues/new", "/garments", "/backup", "/about"];
const SOURCE = fs.readFileSync(path.join(__dirname, "..", "public", "sw.js"), "utf8");

function chunkName(route) {
  return route === "/" ? "home" : route.slice(1).replace("/", "-");
}

function document(route) {
  return `<title>${route}</title><link rel="stylesheet" href="/_next/static/site.css"><script src="/_next/static/${chunkName(route)}.js"></script><link rel="icon" href="/icon.svg?v=1&amp;size=any">`;
}

function worker() {
  const events = new Map();
  const cacheEntries = new Map();
  const cacheNames = new Set(["other-app", "uil-shell-old"]);
  const requests = [];
  let online = true;
  let skipped = 0;
  let claimed = 0;

  function cacheKey(input) {
    const url = new URL(typeof input === "string" ? input : input.url, ORIGIN);
    return `${url.pathname}${url.search}`;
  }

  const cache = {
    async match(key) {
      return cacheEntries.get(cacheKey(key))?.clone();
    },
    async put(key, response) {
      cacheEntries.set(cacheKey(key), response.clone());
    },
  };

  vm.runInNewContext(SOURCE, {
    self: {
      addEventListener(name, callback) {
        events.set(name, callback);
      },
      location: { origin: ORIGIN },
      skipWaiting() {
        skipped++;
      },
      clients: {
        claim() {
          claimed++;
        },
      },
    },
    caches: {
      async open(name) {
        cacheNames.add(name);
        return cache;
      },
      async keys() {
        return [...cacheNames];
      },
      async delete(name) {
        return cacheNames.delete(name);
      },
    },
    URL,
    Response,
    async fetch(input, options) {
      const key = cacheKey(input);
      requests.push({ key, options });
      if (!online) throw new TypeError("Network is offline");
      if (ROUTES.includes(key)) return new Response(document(key));
      if (key === "/_next/static/issues.js") return new Response('load("static/shared.js")');
      return new Response(`Payload for ${key}`);
    },
  });

  async function lifecycle(name) {
    const pending = [];
    events.get(name)({ waitUntil: (promise) => pending.push(promise) });
    await Promise.all(pending);
  }

  function request(pathname, mode = "navigate", method = "GET") {
    const [pending, work] = [[], []];
    events.get("fetch")({
      request: { url: new URL(pathname, ORIGIN).href, method, mode },
      waitUntil: (promise) => work.push(promise),
      respondWith: (promise) => pending.push(promise),
    });
    return Promise.all(pending).then(async ([response]) => {
      await Promise.all(work);
      return response;
    });
  }

  return {
    cacheEntries,
    cacheNames,
    lifecycle,
    requests,
    request,
    goOffline() {
      online = false;
    },
    lifecycleCalls() {
      return { skipped, claimed };
    },
  };
}

test("service worker precaches HTML and unique script bundles for every app route on install", async () => {
  const sw = worker();
  await sw.lifecycle("install");
  for (const route of ROUTES) {
    assert.equal(await sw.cacheEntries.get(route).text(), document(route));
    assert.ok(sw.cacheEntries.has(`/_next/static/${chunkName(route)}.js`));
    const request = sw.requests.find(({ key }) => key === route);
    assert.equal(request.options.headers.Accept, "text/html");
  }
  assert.equal(sw.lifecycleCalls().skipped, 1);
});

test("install caches nested chunks, shared styles, and install icons", async () => {
  const sw = worker();
  await sw.lifecycle("install");
  for (const asset of [
    "/_next/static/shared.js",
    "/_next/static/site.css",
    "/icon.svg?v=1&size=any",
    "/manifest.webmanifest",
    "/icon-192.png",
    "/icon-512.png",
  ]) {
    assert.ok(sw.cacheEntries.has(asset), `${asset} was not cached`);
  }
  assert.equal(sw.requests.filter(({ key }) => key === "/_next/static/site.css").length, 1);
});

test("activation drops stale app caches and claims the current client", async () => {
  const sw = worker();
  await sw.lifecycle("install");
  await sw.lifecycle("activate");
  assert.equal(sw.cacheNames.has("uil-shell-old"), false);
  assert.equal(sw.cacheNames.has("other-app"), true);
  assert.equal(sw.lifecycleCalls().claimed, 1);
});

for (const [pathname, shell] of [
  ["/issues?status=exchange", "/issues"],
  ["/issues/unknown/return", "/issues"],
  ["/issues/new/unvisited", "/issues/new"],
  ["/garments/unknown/edit/", "/garments"],
  ["/backup/unvisited", "/backup"],
]) {
  test(`offline first navigation to ${pathname} opens its route family`, async () => {
    const sw = worker();
    await sw.lifecycle("install");
    sw.goOffline();
    const response = await sw.request(pathname);
    assert.equal(await response.text(), document(shell));
  });
}

test("offline precached assets are available to the navigation shell", async () => {
  const sw = worker();
  await sw.lifecycle("install");
  sw.goOffline();
  const response = await sw.request("/_next/static/site.css", "no-cors");
  assert.equal(await response.text(), "Payload for /_next/static/site.css");
});

test("an unknown offline path does not silently show the home dashboard", async () => {
  const sw = worker();
  await sw.lifecycle("install");
  sw.goOffline();
  const response = await sw.request("/unknown");
  assert.equal(response.status, 503);
  assert.match(await response.text(), /オフライン/);
});

test("worker excludes requests to a foreign origin and non-GET requests", async () => {
  const sw = worker();
  assert.equal(await sw.request("https://elsewhere.example.test/_next/static/site.css"), undefined);
  assert.equal(await sw.request("/issues", "navigate", "POST"), undefined);
  assert.deepEqual(sw.requests, []);
});
