const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

export function isFirebaseMessagingConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.messagingSenderId &&
      firebaseConfig.appId &&
      process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
  );
}

/** URL service worker dengan konfigurasi publik Firebase agar pesan background tetap masuk. */
export function firebaseServiceWorkerUrl(): string {
  const base = isFirebaseMessagingConfigured()
    ? `/sw.js?fb=${encodeURIComponent(btoa(JSON.stringify(firebaseConfig)))}`
    : "/sw.js";
  const version = process.env.NEXT_PUBLIC_BUILD_ID;
  return version ? `${base}${base.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}` : base;
}

export async function subscribeForegroundPush(handler: (payload: { title: string; body: string; href: string }) => void): Promise<() => void> {
  const fb = await getFirebaseMessaging();
  if (!fb) return () => undefined;
  try {
    return fb.onMessage(fb.messaging, (payload) => {
      handler({
        title: payload.notification?.title || "Eduvive",
        body: payload.notification?.body || "",
        href: typeof payload.data?.href === "string" ? payload.data.href : "/notifikasi",
      });
    });
  } catch {
    return () => undefined;
  }
}

export async function getFirebaseMessaging() {
  if (!isFirebaseMessagingConfigured()) return null;
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  const [{ getApps, initializeApp }, { getMessaging, getToken, onMessage, isSupported }] = await Promise.all([
    import("firebase/app"),
    import("firebase/messaging"),
  ]);
  try {
    if (!(await isSupported())) return null;
    const app = getApps().length ? getApps()[0]! : initializeApp(firebaseConfig);
    const messaging = getMessaging(app);
    return { messaging, getToken, onMessage };
  } catch {
    return null;
  }
}

export async function registerFirebaseToken(): Promise<{ token: string | null; platform: "web" | "android" | "ios" | "desktop" }> {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const platform: "web" | "android" | "ios" | "desktop" = /android/i.test(ua)
    ? "android"
    : /iphone|ipad|ipod/i.test(ua)
      ? "ios"
      : /windows|macintosh|linux/i.test(ua) && !/mobile/i.test(ua)
        ? "desktop"
        : "web";
  if (typeof Notification === "undefined" || Notification.permission !== "granted" || !("serviceWorker" in navigator)) {
    return { token: null, platform };
  }
  const fb = await getFirebaseMessaging();
  if (!fb) return { token: null, platform };
  try {
    // Pastikan service worker terbaru (dengan konfigurasi Firebase) sudah terdaftar di scope ini.
    if (firebaseServiceWorkerUrl().includes("fb=")) {
      await navigator.serviceWorker.register(firebaseServiceWorkerUrl());
    }
    const registration = await navigator.serviceWorker.ready;
    const token = await fb.getToken(fb.messaging, {
      vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration,
    });
    return { token: token || null, platform };
  } catch {
    return { token: null, platform };
  }
}
