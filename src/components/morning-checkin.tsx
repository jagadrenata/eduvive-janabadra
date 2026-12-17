"use client";

import { useEffect, useRef } from "react";
import { heartbeatCheckin } from "@/app/(app)/actions";
import { localParts } from "@/lib/time";
import { isMorningWindow } from "@/lib/commitment";

/**
 * Heartbeat kotak hijau (PRD F16.1): selama pengguna membuka aplikasi di jendela pagi
 * (05.00–09.00 waktu lokal) dan tab terlihat, kirim heartbeat tiap 30 detik.
 * Server menghitung total detik aktif; kotak baru muncul setelah 5 menit.
 */
export function MorningCheckin({ timezone }: { timezone: string }) {
  const lastSent = useRef(0);

  useEffect(() => {
    let cancelled = false;

    async function tick() {
      if (cancelled || document.visibilityState !== "visible") return;
      const now = Date.now();
      const { minutes } = localParts(now, timezone);
      if (!isMorningWindow(minutes)) return;
      // Cegah dua permintaan berdekatan saat tab baru kembali terlihat.
      if (now - lastSent.current < 20_000) return;
      lastSent.current = now;
      try {
        await heartbeatCheckin();
      } catch {
        // Offline atau sesi berakhir: coba lagi pada heartbeat berikutnya.
        lastSent.current = 0;
      }
    }

    void tick();
    const timer = window.setInterval(() => void tick(), 30_000);
    const onVisible = () => {
      lastSent.current = 0;
      void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [timezone]);

  return null;
}
