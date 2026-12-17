/* Service worker Eduvive (PRD F18): shell + halaman yang pernah dibuka, stale-while-revalidate.
   Perubahan data offline diantrekan di IndexedDB oleh aplikasi lalu dikirim lewat server action. */
const VERSION = "eduvive-v1";
const SHELL = ["/", "/offline", "/manifest.webmanifest", "/icons/icon-192.svg", "/icons/icon-512.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isCacheableRequest(request, url) {
  if (request.method !== "GET") return false;
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return false;
  if (url.pathname === "/login" || url.pathname === "/register" || url.pathname === "/lupa-password") return false;
  return true;
}

async function staleWhileRevalidate(request, cacheKey) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(cacheKey);
  const network = fetch(request)
    .then((response) => {
      if (response && response.ok && response.type === "basic") {
        cache.put(cacheKey, response.clone()).catch(() => undefined);
      }
      return response;
    })
    .catch(() => undefined);
  if (cached) {
    network.catch(() => undefined);
    return cached;
  }
  const fresh = await network;
  if (fresh) return fresh;
  if (request.mode === "navigate") {
    const offline = await cache.match("/offline");
    if (offline) return offline;
  }
  return new Response("Kamu sedang offline dan halaman ini belum tersimpan di perangkat.", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Aset build Next.js bersifat immutable: cache-first.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(VERSION).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone()).catch(() => undefined);
        return response;
      }),
    );
    return;
  }

  if (!isCacheableRequest(request, url)) return;

  if (request.mode === "navigate") {
    // Simpan per halaman (termasuk query) agar /cetak?minggu=... dan halaman lain bisa dibuka offline.
    const key = new Request(`${url.origin}${url.pathname}${url.search}`, { method: "GET" });
    event.respondWith(staleWhileRevalidate(request, key));
    return;
  }

  // Data RSC/prefetch dan aset gambar/ikon: stale-while-revalidate.
  event.respondWith(staleWhileRevalidate(request, request));
});
