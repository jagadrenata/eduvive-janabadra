/* Service worker Eduvive (PRD F18).
   - Aset build bersifat immutable: cache-first.
   - Halaman publik: stale-while-revalidate di cache publik.
   - Halaman terautentikasi: network-first, disimpan terpisah per pengguna agar
     cache tidak bocor antar akun di perangkat yang sama.
   - Modul offline diantrekan di IndexedDB oleh aplikasi lalu dikirim lewat server action.
   - Firebase Cloud Messaging (web/PWA) diinisialisasi bila konfigurasi publik dikirim lewat query `?fb=`. */
const BUILD = (() => {
  try {
    return new URL(self.location.href).searchParams.get("v") || "";
  } catch {
    return "";
  }
})();
const CACHE_PREFIX = "eduvive-";
const VERSION = `eduvive-v3${BUILD ? `-${BUILD}` : ""}`;
const PRIVATE_PREFIX = `${VERSION}-user-`;
const META_CACHE = "eduvive-meta";
const SHELL = ["/", "/offline", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/apple-touch-icon.png"];
const PUBLIC_PATHS = new Set(["/", "/offline", "/manifest.webmanifest", "/lupa-password"]);
const AUTH_PATHS = new Set(["/login", "/register", "/auth", "/api"]);

function readFirebaseConfig() {
  try {
    const raw = new URL(self.location.href).searchParams.get("fb");
    if (!raw) return null;
    const parsed = JSON.parse(atob(raw));
    return parsed && parsed.apiKey && parsed.projectId ? parsed : null;
  } catch {
    return null;
  }
}

function notificationHref(data) {
  if (!data) return "/notifikasi";
  if (typeof data.href === "string") return data.href;
  const fcm = data.FCM_MSG;
  if (!fcm) return "/notifikasi";
  const link = fcm.fcmOptions?.link ?? fcm.notification?.click_action;
  if (typeof link === "string" && link) return link;
  if (typeof fcm.data?.href === "string" && fcm.data.href) return fcm.data.href;
  return "/notifikasi";
}

// Daftarkan sebelum SDK Firebase agar klik notifikasi selalu membuka/mengarahkan tab yang benar.
self.addEventListener("notificationclick", (event) => {
  event.stopImmediatePropagation();
  const href = notificationHref(event.notification.data);
  event.notification.close();
  const target = new URL(href, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (new URL(client.url).origin === self.location.origin) {
          if ("navigate" in client) client.navigate(target).catch(() => undefined);
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});

const firebaseConfig = readFirebaseConfig();
if (firebaseConfig) {
  try {
    importScripts("https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js");
    importScripts("https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js");
    /* global firebase */
    firebase.initializeApp(firebaseConfig);
    // Aktifkan handler background; notifikasi dari payload `notification` ditampilkan FCM.
    firebase.messaging();
  } catch {
    // SDK Firebase gagal dimuat (misalnya offline saat install): web tetap berfungsi.
  }
}

async function readScopeUser() {
  try {
    const cache = await caches.open(META_CACHE);
    const res = await cache.match("/__scope-user");
    return res ? (await res.text()) || null : null;
  } catch {
    return null;
  }
}

async function writeScopeUser(userId) {
  try {
    const cache = await caches.open(META_CACHE);
    if (userId) await cache.put("/__scope-user", new Response(userId));
    else await cache.delete("/__scope-user");
  } catch {
    // Cache meta tidak tersedia: abaikan.
  }
}

async function deletePrivateCaches(keepName) {
  const keys = await caches.keys();
  await Promise.all(
    keys
      .filter((key) => key.startsWith(PRIVATE_PREFIX) && key !== keepName)
      .map((key) => caches.delete(key)),
  );
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;
  if (data.type === "eduvive:user") {
    const userId = typeof data.userId === "string" && data.userId ? data.userId : null;
    event.waitUntil(
      (async () => {
        const previous = await readScopeUser();
        if (previous !== userId) {
          await writeScopeUser(userId);
          await deletePrivateCaches(userId ? `${PRIVATE_PREFIX}${userId}` : undefined);
        }
      })(),
    );
  } else if (data.type === "eduvive:clear-private") {
    event.waitUntil(
      (async () => {
        await writeScopeUser(null);
        await deletePrivateCaches();
      })(),
    );
  }
});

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
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== VERSION && key !== META_CACHE && !key.startsWith(PRIVATE_PREFIX))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isCacheableRequest(request, url) {
  if (request.method !== "GET") return false;
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return false;
  if (AUTH_PATHS.has(url.pathname)) return false;
  return true;
}

function isPublic(url) {
  return PUBLIC_PATHS.has(url.pathname) || url.pathname.startsWith("/icons/") || url.pathname === "/favicon.ico";
}

/** Kunci cache memperhitungkan payload RSC/prefetch agar tidak bertabrakan dengan HTML biasa. */
function cacheKeyFor(request, url, scope) {
  const key = new URL(url.origin + url.pathname + url.search);
  const rsc = request.headers.get("rsc");
  const prefetch = request.headers.get("next-router-prefetch");
  if (rsc || prefetch) key.searchParams.set("__eduvive_rsc", rsc ? "1" : "prefetch");
  if (scope) key.searchParams.set("__eduvive_scope", scope);
  return new Request(key.href, { method: "GET" });
}

async function putCache(cache, key, response) {
  if (!response || !response.ok || response.type !== "basic") return;
  if (response.redirected) return;
  try {
    await cache.put(key, response.clone());
  } catch {
    // Penyimpanan penuh atau respons tidak bisa dikloning: abaikan.
  }
}

async function staleWhileRevalidate(request, cacheName, key) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(key);
  const network = fetch(request)
    .then((response) => {
      void putCache(cache, key, response);
      return response;
    })
    .catch(() => undefined);
  if (cached) {
    void network;
    return cached;
  }
  const fresh = await network;
  if (fresh) return fresh;
  if (request.mode === "navigate") {
    const offline = await caches.match("/offline");
    if (offline) return offline;
  }
  return new Response("Kamu sedang offline dan halaman ini belum tersimpan di perangkat.", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

async function networkFirst(request, cacheName, key) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      void putCache(cache, key, response);
    }
    return response;
  } catch {
    const cached = await cache.match(key);
    if (cached) return cached;
    if (request.mode === "navigate") {
      const offline = await caches.match("/offline");
      if (offline) return offline;
    }
    return new Response("Kamu sedang offline dan halaman ini belum tersimpan di perangkat.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Aset build Next.js bersifat immutable: cache-first di cache publik.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(VERSION).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok) void putCache(cache, request, response);
          return response;
        } catch {
          return cached ?? Response.error();
        }
      }),
    );
    return;
  }

  if (!isCacheableRequest(request, url)) return;

  if (isPublic(url)) {
    const key = cacheKeyFor(request, url, null);
    event.respondWith(
      request.mode === "navigate"
        ? staleWhileRevalidate(request, VERSION, key)
        : staleWhileRevalidate(request, VERSION, key),
    );
    return;
  }

  // Halaman terautentikasi: network-first agar data selalu segar, fallback cache
  // milik pengguna yang sedang aktif (tidak pernah berbagi cache antar akun).
  event.respondWith(
    (async () => {
      const scope = await readScopeUser();
      if (!scope) {
        try {
          const response = await fetch(request);
          return response;
        } catch {
          if (request.mode === "navigate") {
            const offline = await caches.match("/offline");
            if (offline) return offline;
          }
          return new Response("Kamu sedang offline dan halaman ini belum tersimpan di perangkat.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
      }
      const cacheName = `${PRIVATE_PREFIX}${scope}`;
      const key = cacheKeyFor(request, url, scope);
      return networkFirst(request, cacheName, key);
    })(),
  );
});
