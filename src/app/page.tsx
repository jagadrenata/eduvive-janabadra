import Link from "next/link";
import { ArrowRight, CalendarCheck, Flag, Gauge, ListChecks, Lock, Target, Telescope, Users } from "lucide-react";
import { Logo } from "@/components/common";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { WeekChart } from "@/components/week-chart";
import { TAGLINE } from "@/lib/constants";
import { TARGET_SCORE } from "@/lib/schedule";
import { createClient } from "@/lib/supabase/server";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

const TARGET_SCORE_LABEL = `${TARGET_SCORE}%`;

const STEPS = [
  { icon: Telescope, title: "Tulis visi", text: "Visi jangka panjang dengan horizon pilihanmu: 1, 3, 5 tahun atau tanggal sendiri. Lalu versi 12 minggunya." },
  { icon: Flag, title: "Uji kepemilikan", text: "Jawab 9 pertanyaan yang menyingkap seberapa kamu benar-benar memiliki visi itu." },
  { icon: Target, title: "Pecah jadi target", text: "Dua sampai tiga target 12 minggu yang terukur, masing-masing dengan alasan yang kuat." },
  { icon: ListChecks, title: "Susun taktik", text: "Tindakan harian atau mingguan dengan batas waktu, lengkap dengan beban kerja per hari." },
  { icon: CalendarCheck, title: "Berkomitmen", text: "Tanda tangani komitmen, pilih partner akuntabilitas, lalu lacak kemajuan setiap hari." },
];

const SAMPLE = [92, 78, 88, 85, 64, 90, 87].map((score, i) => ({ week: i + 1, planned: 0, completed: 0, score }));

export default async function Home({ searchParams }: PageProps<"/">) {
  const { akun } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const loggedIn = Boolean(data?.claims?.sub);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4">
          <Logo />
          <nav aria-label="Akun" className="flex items-center gap-2">
            {loggedIn ? (
              <Button asChild>
                <Link href="/dashboard">Buka dashboard</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost">
                  <Link href="/login">Masuk</Link>
                </Button>
                <Button asChild>
                  <Link href="/register">Daftar</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {akun === "dihapus" ? (
          <div className="mx-auto max-w-5xl px-4 pt-6">
            <Alert>
              <AlertDescription>Akun dan seluruh datamu sudah dihapus permanen.</AlertDescription>
            </Alert>
          </div>
        ) : null}

        <section className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[1.1fr_1fr]">
          <div className="grid gap-6">
            <p className="text-sm font-medium text-primary">Metode The 12 Week Year untuk pelajar</p>
            <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">{TAGLINE}</h1>
            <p className="max-w-prose text-lg text-pretty text-muted-foreground">
              Setahun terasa panjang, jadi target mudah ditunda. Eduvive memecah visimu menjadi 12 minggu yang jelas, lalu mengukur eksekusimu
              setiap minggu dengan satu angka.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href={loggedIn ? "/dashboard" : "/register"}>
                  {loggedIn ? "Lanjutkan" : "Mulai 12 minggumu"} <ArrowRight aria-hidden />
                </Link>
              </Button>
              {loggedIn ? null : (
                <Button asChild size="lg" variant="outline">
                  <Link href="/login">Saya sudah punya akun</Link>
                </Button>
              )}
            </div>
          </div>

          <figure className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5">
            <figcaption className="flex items-baseline justify-between gap-2">
              <span className="font-semibold">Contoh skor eksekusi</span>
              <span className="text-sm text-muted-foreground">Target {TARGET_SCORE_LABEL}</span>
            </figcaption>
            <WeekChart scores={[...SAMPLE, ...Array.from({ length: 5 }, (_, i) => ({ week: i + 8, planned: 0, completed: 0, score: null }))]} currentWeek={7} />
          </figure>
        </section>

        <section className="border-t bg-muted/40" aria-labelledby="cara">
          <div className="mx-auto grid max-w-5xl gap-8 px-4 py-14">
            <div className="grid gap-2">
              <h2 id="cara" className="text-2xl font-semibold tracking-tight">
                Dari visi sampai checklist harian
              </h2>
              <p className="max-w-prose text-muted-foreground">Lima langkah, sekitar 30 menit. Setelah itu yang tersisa hanya eksekusi.</p>
            </div>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {STEPS.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="grid content-start gap-2 rounded-xl border bg-card p-4">
                  <div className="flex items-center gap-2">
                    <Icon className="size-5 text-primary" aria-hidden />
                    <span className="text-sm text-muted-foreground tabular">Langkah {i + 1}</span>
                  </div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto grid max-w-5xl gap-6 px-4 py-14 sm:grid-cols-3" aria-label="Keunggulan">
          {[
            { icon: Gauge, title: "Satu angka tiap minggu", text: `Skor = taktik selesai ÷ taktik terjadwal. ${TARGET_SCORE_LABEL} ke atas berarti kamu di jalur yang benar.` },
            { icon: Users, title: "Partner akuntabilitas", text: "Bagikan tautan laporan baca-saja ke mentor atau teman. Cabut kapan saja." },
            { icon: Lock, title: "Datamu milikmu", text: "Visi, target, dan catatanmu dienkripsi di database. Admin pun tidak bisa membacanya." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="grid content-start gap-2">
              <Icon className="size-5 text-primary" aria-hidden />
              <h2 className="font-semibold">{title}</h2>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-muted-foreground">
          <Logo />
          <p>Berdasarkan buku The 12 Week Year karya Brian P. Moran &amp; Michael Lennington.</p>
        </div>
      </footer>
    </div>
  );
}
