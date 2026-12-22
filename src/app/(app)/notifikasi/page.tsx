import type { Metadata } from "next";
import { Bell } from "lucide-react";
import { PageHeader } from "@/components/common";
import { NotificationList } from "@/components/push-registration";
import { requireUser } from "@/lib/data";

export const instant = false;

export const metadata: Metadata = { title: "Notifikasi" };

export type NotificationRow = {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

export default async function NotificationsPage() {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, kind, title, body, href, read_at, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  const missing = error?.code === "42P01" || error?.code === "PGRST205";
  const items = (data ?? []) as NotificationRow[];

  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader
        eyebrow="Pusat kabar"
        title="Notifikasi"
        description="Pesan partner, pengingat, streak, paket, dan EV Coin. Aktifkan notifikasi push agar kabar penting tetap masuk saat aplikasi tertutup, baik di ponsel maupun laptop."
      >
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <Bell className="size-4 text-primary" aria-hidden /> {items.filter((i) => !i.read_at).length} belum dibaca
        </span>
      </PageHeader>

      {missing ? (
        <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm leading-relaxed text-destructive">
          Tabel notifikasi belum tersedia. Jalankan migrasi paket, EV Coin, streak, realtime, dan notifikasi di Supabase.
        </p>
      ) : error ? (
        <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm leading-relaxed text-destructive">
          Notifikasi gagal dimuat. Coba muat ulang halaman.
        </p>
      ) : (
        <NotificationList initialItems={items} currentUserId={userId} />
      )}
    </div>
  );
}
