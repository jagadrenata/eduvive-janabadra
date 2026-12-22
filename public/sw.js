/* Service worker Eduvive (PRD F18): shell + halaman yang pernah dibuka, stale-while-revalidate.
   Perubahan data offline diantrekan di IndexedDB oleh aplikasi lalu dikirim lewat server action.
   Firebase Cloud Messaging (web/PWA) diinisialisasi bila konfigurasi publik dikirim lewat query `?fb=`. */
const VERSION = "eduvive-v2";
const SHELL = ["/", "/offline", "/manifest.webmanifest", "/icons/icon-192.svg", "/icons/icon-512.svg"];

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
    // eslint-disable-next-line no-undef
    firebase.initializeApp(firebaseConfig);
    // Aktifkan handler background; notifikasi dari payload `notification` ditampilkan FCM.
    // eslint-disable-next-line no-undef
    firebase.messaging();
  } catch {
    // SDK Firebase gagal dimuat (misalnya offline saat install): web tetap berfungsi.
  }
}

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
