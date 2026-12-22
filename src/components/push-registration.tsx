"use client";

import { useCallback, useEffect, useId, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { registerFirebaseToken, subscribeForegroundPush } from "@/lib/firebase-client";
import { deleteNotification, markAllNotificationsRead, markNotificationRead, savePushToken } from "@/app/(app)/notifikasi/actions";

const PUSH_EVENT = "eduvive:push-refresh";

const subscribeNoop = () => () => {};
const browserPushSupported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "Notification" in window;
const browserPermission = (): NotificationPermission => (typeof Notification !== "undefined" ? Notification.permission : "default");

/** Mendaftarkan token FCM saat izin sudah diberikan; tidak meminta izin tanpa aksi pengguna. */
export function PushRegistration() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || typeof Notification === "undefined") return;
    let cancelled = false;
    async function register() {
      if (Notification.permission !== "granted") return;
      const { token, platform } = await registerFirebaseToken();
      if (cancelled || !token) return;
      await savePushToken({ token, platform });
    }
    void register();
    const onRefresh = () => void register();
    window.addEventListener(PUSH_EVENT, onRefresh);
    // Saat service worker baru mengambil alih (misalnya setelah update), daftarkan ulang token.
    navigator.serviceWorker.addEventListener("controllerchange", onRefresh);
    let unsubscribe: (() => void) | undefined;
    void subscribeForegroundPush((payload) => {
      if (cancelled) return;
      toast.message(payload.title, {
        description: payload.body,
        action: { label: "Buka", onClick: () => window.location.assign(payload.href) },
      });
      window.dispatchEvent(new Event("eduvive:notifications-changed"));
    }).then((fn) => {
      if (cancelled) fn();
      else unsubscribe = fn;
    });
    return () => {
      cancelled = true;
      window.removeEventListener(PUSH_EVENT, onRefresh);
      navigator.serviceWorker.removeEventListener("controllerchange", onRefresh);
      unsubscribe?.();
    };
  }, []);
  return null;
}

export function PushPermissionButton() {
  const supported = useSyncExternalStore(subscribeNoop, browserPushSupported, () => false);
  const currentPermission = useSyncExternalStore(subscribeNoop, browserPermission, () => "default");
  const [requestedPermission, setRequestedPermission] = useState<NotificationPermission | null>(null);
  const permission = requestedPermission ?? currentPermission;
  const [busy, setBusy] = useState(false);

  async function enable() {
    if (!("Notification" in window)) return;
    setBusy(true);
    try {
      const result = await Notification.requestPermission();
      setRequestedPermission(result);
      if (result === "granted") {
        window.dispatchEvent(new Event(PUSH_EVENT));
        toast.success("Notifikasi push diaktifkan untuk perangkat ini.");
      } else if (result === "denied") {
        toast.error("Izin notifikasi ditolak. Aktifkan lewat pengaturan browser bila ingin menerima push.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!supported) return null;
  if (permission === "granted") {
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Bell className="size-3.5 text-success" aria-hidden /> Notifikasi push aktif di perangkat ini.
      </p>
    );
  }
  if (permission === "denied") {
    return (
      <p className="text-xs text-muted-foreground">Notifikasi push diblokir browser. Buka pengaturan situs untuk mengizinkan kembali.</p>
    );
  }
  return (
    <Button type="button" size="sm" variant="outline" className="max-sm:h-10" disabled={busy} onClick={enable}>
      {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Bell aria-hidden />}
      {busy ? "Meminta izin…" : "Aktifkan notifikasi push"}
    </Button>
  );
}

export function NotificationList({
  initialItems,
  currentUserId,
}: {
  initialItems: {
    id: string;
    kind: string;
    title: string;
    body: string;
    href: string | null;
    read_at: string | null;
    created_at: string;
  }[];
  currentUserId: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [serverItems, setServerItems] = useState(initialItems);
  const [busy, setBusy] = useState<string | null>(null);
  const instanceId = useId();
  const router = useRouter();

  if (serverItems !== initialItems) {
    setServerItems(initialItems);
    setItems(initialItems);
  }

  const refresh = useCallback(() => {
    router.refresh();
  }, [router]);

  useEffect(() => {
    let active = true;
    let remove: (() => void) | undefined;
    void import("@/lib/supabase/client").then(({ getBrowserClient }) => {
      if (!active) return;
      try {
        const supabase = getBrowserClient();
        const channel = supabase
          .channel(`notifications:${currentUserId}:${instanceId}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${currentUserId}` },
            () => refresh(),
          )
          .subscribe();
        remove = () => {
          void supabase.removeChannel(channel);
        };
      } catch {
        // Realtime tidak tersedia: data tetap dari server.
      }
    });
    return () => {
      active = false;
      remove?.();
    };
  }, [currentUserId, instanceId, refresh]);

  async function markRead(id: string) {
    setBusy(id);
    const result = await markNotificationRead(id);
    if (result.ok) {
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read_at: item.read_at ?? new Date().toISOString() } : item)));
      window.dispatchEvent(new Event("eduvive:notifications-changed"));
    } else {
      toast.error("Notifikasi gagal ditandai.");
    }
    setBusy(null);
  }

  async function markAll() {
    setBusy("all");
    const result = await markAllNotificationsRead();
    if (result.ok) {
      setItems((prev) => prev.map((item) => ({ ...item, read_at: item.read_at ?? new Date().toISOString() })));
      window.dispatchEvent(new Event("eduvive:notifications-changed"));
    } else {
      toast.error("Notifikasi gagal ditandai.");
    }
    setBusy(null);
  }

  async function removeItem(id: string) {
    setBusy(`del-${id}`);
    const result = await deleteNotification(id);
    if (result.ok) {
      setItems((prev) => prev.filter((item) => item.id !== id));
      window.dispatchEvent(new Event("eduvive:notifications-changed"));
    } else {
      toast.error("Notifikasi gagal dihapus.");
    }
    setBusy(null);
  }

  async function open(item: (typeof items)[number]) {
    if (!item.read_at) await markRead(item.id);
    if (item.href) router.push(item.href);
  }

  const unread = items.filter((i) => !i.read_at).length;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {unread > 0 ? `${unread} notifikasi belum dibaca` : "Semua notifikasi sudah dibaca"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <PushPermissionButton />
          {unread > 0 ? (
            <Button type="button" size="sm" variant="outline" className="max-sm:h-10" disabled={busy !== null} onClick={() => void markAll()}>
              {busy === "all" ? <Loader2 className="animate-spin" aria-hidden /> : <CheckCheck aria-hidden />}
              Tandai semua dibaca
            </Button>
          ) : (
            <Button type="button" size="sm" variant="outline" className="max-sm:h-10" onClick={() => refresh()}>
              <RefreshCw aria-hidden /> Muat ulang
            </Button>
          )}
        </div>
      </div>

      {items.length ? (
        <ul className="grid gap-2">
          {items.map((item) => (
            <li
              key={item.id}
              className={`surface flex flex-wrap items-start justify-between gap-3 rounded-2xl p-4 ${item.read_at ? "opacity-75" : "border-primary/35 bg-primary/[0.025]"}`}
            >
              <button type="button" className="grid min-w-0 flex-1 gap-1 text-left" onClick={() => void open(item)} disabled={busy === item.id}>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{item.title}</span>
                  {!item.read_at ? <span aria-label="Belum dibaca" className="size-2 rounded-full bg-primary" /> : null}
                </span>
                {item.body ? <span className="text-sm leading-relaxed text-muted-foreground">{item.body}</span> : null}
                <span className="text-xs text-muted-foreground">
                  {new Date(item.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </button>
              {!item.read_at ? (
                <Button type="button" size="sm" variant="ghost" className="max-sm:h-10" disabled={busy === item.id} onClick={() => void markRead(item.id)}>
                  {busy === item.id ? <Loader2 className="animate-spin" aria-hidden /> : null}
                  Tandai dibaca
                </Button>
              ) : null}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Hapus notifikasi: ${item.title}`}
                className="size-10 text-muted-foreground sm:size-8"
                disabled={busy === `del-${item.id}`}
                onClick={() => void removeItem(item.id)}
              >
                {busy === `del-${item.id}` ? <Loader2 className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
          Belum ada notifikasi. Kabar paket, EV Coin, partner, streak, dan pengingat akan muncul di sini.
        </p>
      )}
    </div>
  );
}
