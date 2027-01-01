/**
 * File: sw.js
 * Purpose: Keep one complete version of the site in the browser, so that it works without internet.
 * Author: Colile
 *
 * web/tools/site.js writes two lines above this file: "version", and "files" with the hash of each file.
 * The cache name starts with our own name, because other sites at the same address share the storage.
 */
/* global version, files */

const ours = "small-language-";
const cacheName = ours + version;

/** Fetch every file. One that does not match its hash makes this fail, so two versions are never mixed; the browser tries again later. */
async function fill() {
  const cache = await caches.open(cacheName);
  await cache.addAll(Object.entries(files).map(([name, integrity]) => new Request(name, { integrity, cache: "no-cache" })));
}

/** Remove older versions. A page that is open already is not taken over; the next page that opens is answered from here. */
async function tidy() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith(ours) && name !== cacheName).map((name) => caches.delete(name)));
}

/** Answer from this version. Anything that is not part of it comes from the network. */
async function answer(request, name) {
  const cache = await caches.open(cacheName);
  const kept = name in files && await cache.match(name);
  if (kept) return kept;
  try {
    return await fetch(request);
  } catch (error) {
    if (request.mode !== "navigate") throw error;
    const page = await cache.match("404.html");
    return new Response(page.body, { status: 404, headers: page.headers });
  }
}

self.addEventListener("install", (event) => event.waitUntil(fill()));
self.addEventListener("activate", (event) => event.waitUntil(tidy()));

self.addEventListener("fetch", (event) => {
  const { scope } = self.registration;
  const address = event.request.url.split(/[?#]/)[0];
  if (event.request.method !== "GET" || !address.startsWith(scope)) return;
  event.respondWith(answer(event.request, address.slice(scope.length) || "index.html"));
});

/** The reader wants this version now. That is possible when no other tab still uses the old one. */
self.addEventListener("message", (event) => event.waitUntil((async () => {
  if (event.data !== "use") return;
  const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const mine = pages.filter(({ url }) => url.startsWith(self.registration.scope));
  if (mine.length > 1) event.source.postMessage("other tabs");
  else await self.skipWaiting();
})()));
