"use client";

import Link from "next/link";
import { Compass, ListChecks, LogIn, MailCheck, Rocket, Target, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const GUIDE_STEPS = [
  {
    icon: UserPlus,
    title: "Daftar akun gratis",
    text: "Isi nama lengkap, email aktif, dan password minimal 8 karakter.",
  },
  {
    icon: MailCheck,
    title: "Cek email dan verifikasi",
    text: "Buka tautan verifikasi dari Eduvive. Bila belum masuk, periksa folder spam atau promosi.",
  },
  {
    icon: LogIn,
    title: "Masuk ke Eduvive",
    text: "Gunakan email dan password yang baru saja kamu buat.",
  },
  {
    icon: Compass,
    title: "Buat visi",
    text: "Tetapkan visi 12 minggu yang jelas sebagai arah siklus pertamamu.",
  },
  {
    icon: Target,
    title: "Tentukan target",
    text: "Pecah visi menjadi target terukur yang ingin kamu capai.",
  },
  {
    icon: ListChecks,
    title: "Susun taktik",
    text: "Tulis taktik harian, mingguan, atau bertenggat beserta jadwal dan buktinya.",
  },
  {
    icon: Rocket,
    title: "Eksekusi taktik",
    text: "Pilih paket dan tanggal mulai, lalu tandai taktik selesai tiap hari di halaman Hari ini.",
  },
] as const;

export function RegisterGuide() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-fit">
          <ListChecks aria-hidden /> Lihat alur memakai Eduvive
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Alur memakai Eduvive</DialogTitle>
          <DialogDescription>7 langkah singkat sebelum mulai.</DialogDescription>
        </DialogHeader>
        <ol className="grid gap-3">
          {GUIDE_STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={step.title} className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-4" strokeWidth={2} aria-hidden />
                </span>
                <div className="grid gap-0.5">
                  <p className="text-sm font-semibold leading-snug">
                    <span className="mr-1 text-primary tabular">{index + 1}.</span>
                    {step.title}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{step.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="rounded-xl border border-dashed border-border bg-muted/25 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          Semua dimulai dari satu siklus 12 minggu. Setelah verifikasi email, kamu langsung diarahkan menyusun rencana pertamamu. Sudah
          menjalankan siklus di luar aplikasi? Setelah masuk, buka{" "}
          <Link href="/impor" className="font-medium text-primary underline-offset-4 hover:underline">
            Impor progres
          </Link>
          .
        </p>
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  );
}
