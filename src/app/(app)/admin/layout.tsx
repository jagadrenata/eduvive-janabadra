import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { requireUser } from "@/lib/data";
import { AdminTabs } from "./tabs";

// Membaca sesi per permintaan; boleh menunggu server (Cache Components).
export const instant = false;

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const { isAdmin } = await requireUser();
  if (!isAdmin) redirect("/dashboard");
  return (
    <div className="grid gap-6">
      <div className="grid gap-3.5 border-b border-border pb-4">
        <div className="grid gap-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-primary uppercase">Ruang pengelola</p>
          <h1 className="display-title text-2xl">Admin</h1>
        </div>
        <p className="flex items-start gap-2 rounded-2xl border border-border bg-muted/35 p-3.5 text-sm leading-relaxed text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          Halaman ini menampilkan metadata akun. Visi, target, taktik, catatan, dan refleksi pengguna terenkripsi dan tidak bisa dibuka dari sini; satu-satunya
          pengecualian adalah isi tiket bantuan yang dikirim pengguna ke admin, yang didekripsi hanya di halaman Tiket untuk dibalas.
        </p>
        <AdminTabs />
      </div>
      {children}
    </div>
  );
}
