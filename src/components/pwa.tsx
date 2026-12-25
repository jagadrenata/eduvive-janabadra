"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveDailyNote, setCompletionTime, setLog } from "@/app/(app)/hari-ini/actions";
import { firebaseServiceWorkerUrl } from "@/lib/firebase-client";
import { offlineQueueCount, readOfflineQueue, removeOfflineItem } from "@/lib/offline-queue";

let flushing = false;

/** Kirim antrean perubahan offline ke server satu per satu; yang gagal tetap di antrean. */
export async function flushOfflineQueue(): Promise<number> {
  if (flushing || typeof navigator === "undefined" || !navigator.onLine) return 0;
  flushing = true;
  let sent = 0;
  try {
    const items = (await readOfflineQueue()).sort((a, b) => a.createdAt - b.createdAt);
    for (const item of items) {
      if (item.id === undefined) continue;
      let ok = false;
      let permanent = false;
      const isPermanent = (message?: string) => Boolean(message && /tidak valid|terkunci|tidak ditemukan|belum tiba|tidak dikenal/i.test(message));
      if (item.kind === "log") {
        const result = await setLog(item.payload);
        ok = result.ok;
        permanent = !result.ok && isPermanent(result.error);
      } else if (item.kind === "time") {
        const result = await setCompletionTime(item.payload.tacticId, item.payload.date, item.payload.time);
        ok = result.ok;
        permanent = !result.ok && isPermanent(result.error);
      } else if (item.kind === "dailyNote") {
        const result = await saveDailyNote(item.payload.date, item.payload.note);
        ok = result.ok;
        permanent = !result.ok && isPermanent(result.error);
      }
      if (ok || permanent) {
        await removeOfflineItem(item.id);
        if (ok) sent += 1;
      }
    }
  } catch {
    // Masih offline atau jaringan putus di tengah: sisa antrean dicoba lagi nanti.
  } finally {
    flushing = false;
    window.dispatchEvent(new Event("eduvive:queue"));
  }
  if (sent > 0) {
    toast.success(`${sent} perubahan offline tersinkron.`);
    window.dispatchEvent(new Event("eduvive:synced"));
  }
  return sent;
}

/** Daftarkan service worker, tampilkan status offline dan jumlah antrean sinkronisasi. */
export function PwaManager() {
  const router = useRouter();
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const refresh = useCallback(async () => {
    setOffline(typeof navigator !== "undefined" && !navigator.onLine);
    setPending(await offlineQueueCount());
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register(firebaseServiceWorkerUrl()).catch(() => {
        // SW gagal didaftarkan (misalnya http non-localhost): aplikasi tetap jalan online.
      });
    }
    const onOnline = () => {
      void refresh();
      void flushOfflineQueue();
    };
    const onOffline = () => void refresh();
    const onQueue = () => void refresh();
    const onSynced = () => {
      void refresh();
      router.refresh();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("eduvive:queue", onQueue);
    window.addEventListener("eduvive:synced", onSynced);
    const onFocus = () => {
      void refresh();
      void flushOfflineQueue();
    };
    window.addEventListener("focus", onFocus);
    const initial = window.setTimeout(() => {
      void refresh();
      // Sinkronkan antrean yang tersisa saat aplikasi dibuka kembali dalam keadaan online.
      void flushOfflineQueue();
    }, 0);
    const timer = window.setInterval(() => void refresh(), 15_000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("eduvive:queue", onQueue);
      window.removeEventListener("eduvive:synced", onSynced);
      window.removeEventListener("focus", onFocus);
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [refresh, router]);

  if (!offline && pending === 0) return null;

  return (
    <div
      role="status"
      className="no-print fixed inset-x-0 top-0 z-50 flex flex-wrap items-center justify-center gap-2 border-b bg-card px-3 py-2 text-xs text-foreground shadow-sm"
    >
      {offline ? <CloudOff className="size-4 text-warning" aria-hidden /> : null}
      <span>
        {offline
          ? `Mode offline${pending ? ` — ${pending} perubahan menunggu sinkron` : ""}. Taktik dan edit tetap bisa dilakukan.`
          : `${pending} perubahan offline menunggu sinkron.`}
      </span>
      {pending > 0 ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={syncing || offline}
          onClick={() => {
            setSyncing(true);
            void flushOfflineQueue().finally(() => setSyncing(false));
          }}
        >
          <RefreshCw className={syncing ? "size-3.5 animate-spin" : "size-3.5"} aria-hidden /> Sinkronkan sekarang
        </Button>
      ) : null}
    </div>
  );
}
