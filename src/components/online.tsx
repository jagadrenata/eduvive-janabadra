"use client";

import { useSyncExternalStore } from "react";
import { CloudOff } from "lucide-react";

function subscribe(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getSnapshot() {
  return navigator.onLine;
}

function getServerSnapshot() {
  return true;
}

/** Status koneksi browser; dipakai memblokir aksi keuangan dan tanda tangan saat offline (PRD F18.6). */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Pesan jelas untuk aksi yang tidak boleh dilakukan offline (PRD F18.6). */
export function OfflineNotice({ action }: { action: string }) {
  const online = useOnline();
  if (online) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm">
      <CloudOff className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <span>
        Kamu sedang offline. {action} tidak bisa dilakukan tanpa koneksi internet. Taktik dan catatan harian tetap bisa dikerjakan dan akan disinkronkan saat online.
      </span>
    </p>
  );
}
