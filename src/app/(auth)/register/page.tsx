import type { Metadata } from "next";
import Link from "next/link";
import { Compass, ListChecks, LogIn, MailCheck, Rocket, Target, UserPlus } from "lucide-react";
import { RegisterForm } from "../auth-forms";

export const metadata: Metadata = { title: "Buat akun" };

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

function RegisterUsageGuide() {
  return (
    <section
      aria-labelledby="alur-eduvive"
      className="grid gap-3.5 rounded-2xl border border-border/80 bg-muted/25 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="alur-eduvive" className="text-sm font-semibold tracking-[-0.01em]">
          Alur memakai Eduvive
        </h2>
        <p className="text-xs text-muted-foreground">7 langkah singkat sebelum mulai</p>
      </div>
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
      <p className="rounded-xl border border-dashed border-border bg-background/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
        Semua dimulai dari satu siklus 12 minggu. Setelah verifikasi email, kamu langsung diarahkan menyusun rencana pertamamu. Sudah
        menjalankan siklus di luar aplikasi? Setelah masuk, buka{" "}
        <Link href="/impor" className="font-medium text-primary underline-offset-4 hover:underline">
          Impor progres
        </Link>
        .
      </p>
    </section>
  );
}

export default function RegisterPage() {
  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <p className="text-xs font-semibold tracking-[0.1em] text-primary uppercase">Mulai dari sini</p>
        <h1 className="display-title text-[1.75rem]">Buat akun</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Gratis. Setelah verifikasi email, kamu langsung menyusun visi 12 minggu pertamamu.</p>
      </div>
      <RegisterUsageGuide />
      <RegisterForm />
    </div>
  );
}
