/** Komunikasi kecil dengan service worker untuk memisahkan cache halaman per pengguna. */

function post(message: { type: string; userId?: string }) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  const sw = navigator.serviceWorker;
  const send = () => sw.controller?.postMessage(message);
  send();
  // Bila controller belum aktif (kunjungan pertama), kirim setelah siap.
  void sw.ready.then(send).catch(() => undefined);
}

export function notifyServiceWorkerUser(userId: string | null) {
  post({ type: "eduvive:user", userId: userId ?? "" });
}

/** Dipanggil sebelum logout agar halaman terautentikasi tidak tertinggal di perangkat. */
export function clearPrivateServiceWorkerCache() {
  post({ type: "eduvive:clear-private" });
}
