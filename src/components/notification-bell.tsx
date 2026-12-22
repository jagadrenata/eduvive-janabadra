"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { Bell } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/**
 * Ikon lonceng notifikasi dengan hitungan belum dibaca. Berlangganan realtime
 * Supabase agar hitungan berubah tanpa memuat ulang halaman.
 */
export function NotificationBell({ initialUnread, userId, className }: { initialUnread: number; userId: string; className?: string }) {
  const [unread, setUnread] = useState(initialUnread);
  const [serverUnread, setServerUnread] = useState(initialUnread);
  const instanceId = useId();

  if (serverUnread !== initialUnread) {
    setServerUnread(initialUnread);
    setUnread(initialUnread);
  }

  useEffect(() => {
    let active = true;
    let cleanup: (() => void) | undefined;
    let supabase: ReturnType<typeof getBrowserClient> | null = null;
    async function refreshUnread() {
      if (!supabase) return;
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("read_at", null);
      if (active) setUnread(count ?? 0);
    }
    function onChanged() {
      void refreshUnread();
    }
    try {
      supabase = getBrowserClient();
      const channel = supabase
        .channel(`bell:${userId}:${instanceId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
          () => void refreshUnread(),
        )
        .subscribe();
      window.addEventListener("eduvive:notifications-changed", onChanged);
      cleanup = () => {
        window.removeEventListener("eduvive:notifications-changed", onChanged);
        void supabase?.removeChannel(channel);
      };
    } catch {
      // Realtime tidak tersedia: hitungan tetap dari server.
    }
    return () => {
      active = false;
      cleanup?.();
    };
  }, [userId, instanceId]);

  return (
    <Link
      href="/notifikasi"
      aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
      className={cn(
        "relative grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <Bell className="size-5" aria-hidden />
      {unread > 0 ? (
        <span className="absolute top-1.5 right-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] leading-4 font-bold text-primary-foreground tabular">
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
