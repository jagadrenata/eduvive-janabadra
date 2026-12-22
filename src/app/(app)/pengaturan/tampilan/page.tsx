import type { Metadata } from "next";
import Link from "next/link";
import { ImageUp } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { getProfile, requireUser } from "@/lib/data";
import { loadUserPackage } from "@/lib/package-data";
import { getPreferencesOptional } from "@/lib/preferences";
import { AppearanceForm } from "./appearance-form";

export const instant = false;

export const metadata: Metadata = { title: "Tampilan" };

export default async function AppearancePage() {
  const { supabase, userId } = await requireUser();
  const [profile, preferences, userPackage] = await Promise.all([
    getProfile(),
    getPreferencesOptional(),
    loadUserPackage(supabase, userId),
  ]);

  return (
    <div className="grid max-w-3xl gap-5 sm:gap-6">
      <PageHeader eyebrow="Pengaturan" title="Tema dan tampilan" description="Sesuaikan warna, mode, ornamen, dan karakter profil sesuai kenyamananmu.">
        <Button asChild variant="outline" className="max-sm:w-full">
          <Link href="/profil">
            <ImageUp aria-hidden /> Atur foto profil
          </Link>
        </Button>
      </PageHeader>
      <p className="surface rounded-2xl p-3.5 text-sm leading-relaxed text-muted-foreground">
        Paket <strong className="font-semibold text-foreground">{userPackage.name}</strong> mendukung{" "}
        <strong className="font-semibold text-foreground">{userPackage.appearanceLimit} pengaturan tampilan</strong> dari default (warna, mode, ornamen,
        karakter profil, kutipan harian, dan foto profil). Upgrade di{" "}
        <Link href="/paket" className="font-semibold text-primary underline-offset-4 hover:underline">
          Paket layanan
        </Link>{" "}
        bila ingin lebih banyak.
      </p>
      {profile.avatar_url ? (
        <p className="surface rounded-2xl p-3.5 text-sm leading-relaxed text-muted-foreground">
          Kamu sedang memakai foto profil. Karakter di bawah akan tampil setelah foto dihapus di halaman Profil.
        </p>
      ) : null}
      <AppearanceForm initial={preferences} hasPhoto={Boolean(profile.avatar_url)} limit={userPackage.appearanceLimit} packageName={userPackage.name} />
    </div>
  );
}
