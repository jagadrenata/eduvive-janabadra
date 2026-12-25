"use client";

import { useEffect } from "react";
import { notifyServiceWorkerUser } from "@/lib/sw-cache";

/** Memberi tahu service worker pengguna aktif agar cache halaman privat terpisah per akun. */
export function ServiceWorkerUser({ userId }: { userId: string }) {
  useEffect(() => {
    notifyServiceWorkerUser(userId);
    return () => {
      // Jangan hapus saat pindah halaman; pembersihan terjadi saat logout atau ganti akun.
    };
  }, [userId]);
  return null;
}
