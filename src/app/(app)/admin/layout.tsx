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
      <div className="grid gap-3 border-b pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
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
