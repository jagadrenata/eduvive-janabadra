import type { Metadata } from "next";
import { headers } from "next/headers";
import { Download, Link2, LogOut, Users } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { getCurrentCycle, getProfile, requireUser } from "@/lib/data";
import { logout } from "../../(auth)/actions";
import { createShareLink, revokeShareLink } from "./actions";
import { AvatarForm, CopyLink, DeleteAccountForm, ProfileForm } from "./profile-forms";

export const metadata: Metadata = { title: "Profil" };

function Card({ title, description, children, tone }: { title: string; description?: string; children: React.ReactNode; tone?: "danger" }) {
  return (
    <section className={`surface grid gap-4 rounded-2xl p-4 sm:p-5 ${tone === "danger" ? "border-destructive/40" : ""}`}>
      <div className="grid gap-1.5">
        <h2 className="section-title text-lg">{title}</h2>
        {description ? <p className="text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export default async function ProfilePage() {
  const { supabase, email } = await requireUser();
  const [profile, cycle] = await Promise.all([getProfile(), getCurrentCycle()]);
  const { data: link } = await supabase.from("share_links").select("token").is("revoked_at", null).maybeSingle();
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? `https://${h.get("host")}`;

  return (
    <div className="grid max-w-3xl gap-5 sm:gap-6">
      <PageHeader eyebrow="Akun" title="Profil" description={email}>
        <form action={logout}>
          <Button type="submit" variant="outline" className="max-sm:w-full">
            <LogOut aria-hidden /> Keluar
          </Button>
        </form>
      </PageHeader>

      <Card title="Foto profil" description="Tampil di navbar dan menu akun.">
        <AvatarForm name={profile.full_name || email} avatarUrl={profile.avatar_url} />
      </Card>

      <Card title="Data diri">
        <ProfileForm fullName={profile.full_name} timezone={profile.timezone} />
      </Card>

      <Card
        title="Tautan laporan untuk partner"
        description={`Partner bisa membaca skor dan refleksi mingguanmu tanpa login. Visi dan jawaban kepemilikan tidak ikut dibagikan.${cycle?.partner_name ? ` Partnermu: ${cycle.partner_name}.` : ""}`}
      >
        {cycle?.status === "active" ? (
          link ? (
            <div className="grid gap-3">
              <CopyLink url={`${origin}/laporan/${link.token}`} />
              <form action={revokeShareLink}>
                <Button type="submit" variant="ghost" className="max-sm:w-full">
                  Cabut tautan
                </Button>
              </form>
            </div>
          ) : (
            <form action={createShareLink}>
              <Button type="submit" variant="outline" className="max-sm:w-full">
                <Link2 aria-hidden /> Buat tautan laporan
              </Button>
            </form>
          )
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Users className="size-4" aria-hidden /> Tersedia setelah rencanamu aktif.
          </p>
        )}
      </Card>

      <Card title="Privasi data" description="Visi, target, taktik, catatan, dan refleksimu dienkripsi AES-256 sebelum disimpan. Admin hanya melihat nama, email, dan status akun.">
        <Button asChild variant="outline" className="justify-self-start max-sm:w-full">
          <a href="/profil/ekspor" download>
            <Download aria-hidden /> Unduh semua data (JSON)
          </a>
        </Button>
      </Card>

      <Card title="Hapus akun" description="Akun dan seluruh data rencana dihapus permanen. Tindakan ini tidak bisa dibatalkan." tone="danger">
        <DeleteAccountForm />
      </Card>
    </div>
  );
}
