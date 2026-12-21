import Link from "next/link";
import { ArrowRight, CalendarCheck, Check, Flag, Gauge, ListChecks, Lock, Target, Telescope, Users } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { WeekChart } from "@/components/week-chart";
import { TAGLINE } from "@/lib/constants";
import { TARGET_SCORE } from "@/lib/schedule";
import { getSessionUser } from "@/lib/session";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

const TARGET_SCORE_LABEL = `${TARGET_SCORE}%`;

const STEPS = [
  {
    icon: Telescope,
    title: "Tulis visi",
    text: "Gambarkan hidup yang kamu kejar dengan horizon pilihanmu (1, 3, 5 tahun, atau tanggal sendiri), lalu persempit ke 12 minggu.",
    result: "Visi jangka panjang + visi 12 minggu",
  },
  {
    icon: Flag,
    title: "Uji kepemilikan",
    text: "Sembilan pertanyaan dari buku menguji apakah visi itu benar-benar kamu inginkan, bukan sekadar keinginan orang lain.",
    result: "9 jawaban + partner akuntabilitas",
  },
  {
    icon: Target,
    title: "Pecah jadi target",
    text: "Pilih dua sampai tiga target yang terukur. Lebih sedikit target berarti fokus yang lebih tajam.",
    result: "2–3 target dengan angka awal dan akhir",
  },
  {
    icon: ListChecks,
    title: "Susun taktik",
    text: "Turunkan tiap target menjadi tindakan harian atau mingguan dengan batas waktu. Beban per hari terlihat sebelum kamu mulai.",
    result: "Daftar taktik + jadwal mingguan",
  },
  {
    icon: CalendarCheck,
    title: "Berkomitmen",
    text: "Pilih hari mulai minggu pertama (dalam batas 1 minggu, disarankan Jumat–Minggu), tulis cara menjaga pertanggungjawaban, lalu tanda tangani komitmenmu.",
    result: "Siklus 12 minggu aktif",
  },
];

const SAMPLE = [92, 78, 88, 85, 64, 90, 87].map((score, i) => ({ week: i + 1, planned: 0, completed: 0, score }));

const BENEFITS = [
  {
    icon: Gauge,
    title: "Satu angka tiap minggu",
    text: `Skor = taktik selesai ÷ taktik terjadwal. ${TARGET_SCORE_LABEL} ke atas berarti kamu di jalur yang benar.`,
  },
  {
    icon: Users,
    title: "Partner akuntabilitas",
    text: "Terhubung dengan teman atau mentor untuk berbagi skor harian, saling mengingatkan, dan menjadwalkan PPM mingguan.",
  },
  {
    icon: Lock,
    title: "Datamu milikmu",
    text: "Visi, target, dan catatanmu dienkripsi di database. Admin pun tidak bisa membacanya.",
  },
];

export default async function Home({ searchParams }: PageProps<"/">) {
  const { akun } = await searchParams;
  const loggedIn = Boolean(await getSessionUser());

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1">
        {akun === "dihapus" ? (
          <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
            <Alert className="rounded-xl border-success/30 bg-success/5">
              <AlertDescription>Akun dan seluruh datamu sudah dihapus permanen.</AlertDescription>
            </Alert>
          </div>
        ) : null}

        <section className="relative overflow-hidden">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.06fr_minmax(0,0.94fr)] lg:gap-14 lg:py-24">
            <div className="grid animate-rise gap-7">
              <p className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs">
                <span aria-hidden className="size-1.5 rounded-full bg-primary" />
                Metode The 12 Week Year untuk pelajar
              </p>
              <h1 className="display-title text-[2.6rem] text-balance sm:text-6xl xl:text-[4.1rem]">{TAGLINE}</h1>
              <p className="max-w-xl text-[1.0625rem] leading-relaxed text-pretty text-muted-foreground sm:text-lg">
                Setahun terasa panjang, jadi target mudah ditunda. Eduvive memecah visimu menjadi 12 minggu yang jelas, lalu mengukur eksekusimu
                setiap minggu dengan satu angka.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button asChild size="lg" className="justify-center">
                  <Link href={loggedIn ? "/dashboard" : "/register"}>
                    {loggedIn ? "Lanjutkan" : "Mulai 12 minggumu"} <ArrowRight aria-hidden />
                  </Link>
                </Button>
                {loggedIn ? null : (
                  <Button asChild size="lg" variant="outline" className="justify-center">
                    <Link href="/login">Saya sudah punya akun</Link>
                  </Button>
                )}
              </div>
              <dl className="grid max-w-lg grid-cols-3 gap-3 border-t border-border/80 pt-6">
                {[
                  ["12", "minggu per siklus"],
                  ["1", "skor jujur tiap minggu"],
                  ["AES-256", "enkripsi data pribadimu"],
                ].map(([value, label]) => (
                  <div key={label} className="grid gap-0.5">
                    <dt className="sr-only">{label}</dt>
                    <dd className="text-lg font-bold tracking-[-0.02em] tabular sm:text-xl">{value}</dd>
                    <dd className="text-xs leading-snug text-muted-foreground">{label}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <figure className="relative animate-rise [animation-delay:120ms]">
              <div aria-hidden className="absolute -inset-3 -z-10 rounded-[2rem] border border-border/70 bg-muted/50 sm:-inset-4" />
              <div className="surface grid gap-4 rounded-3xl p-5 sm:p-6">
                <figcaption className="flex items-start justify-between gap-3">
                  <div className="grid gap-1">
                    <span className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Contoh skor eksekusi</span>
                    <span className="section-title text-lg">Siklus 12 minggu</span>
                  </div>
                  <span className="rounded-full border border-success/35 bg-success/10 px-2.5 py-1 text-xs font-semibold text-foreground">
                    Target {TARGET_SCORE_LABEL}
                  </span>
                </figcaption>
                <div className="flex items-end justify-between gap-4 border-y border-border/70 py-4">
                  <div className="grid gap-0.5">
                    <span className="text-4xl font-bold tracking-[-0.04em] tabular">87%</span>
                    <span className="text-xs text-muted-foreground">Skor minggu ke-7</span>
                  </div>
                  <div className="grid justify-items-end gap-1 text-right">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-success/35 bg-success/8 px-2.5 py-1 text-xs font-semibold">
                      <span aria-hidden className="size-1.5 rounded-full bg-success" /> Di atas target
                    </span>
                    <span className="text-xs text-muted-foreground">5 dari 7 minggu hijau</span>
                  </div>
                </div>
                <WeekChart scores={[...SAMPLE, ...Array.from({ length: 5 }, (_, i) => ({ week: i + 8, planned: 0, completed: 0, score: null }))]} currentWeek={7} />
              </div>
              <div className="surface absolute -bottom-5 left-3 hidden items-center gap-3 rounded-2xl px-4 py-3 sm:flex">
                <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
                  <CalendarCheck className="size-4" aria-hidden />
                </span>
                <span className="grid gap-0.5">
                  <span className="text-xs font-semibold">Hari ini · 2 dari 3 taktik</span>
                  <span className="text-[11px] text-muted-foreground">Checklist selesai sebelum tengah malam</span>
                </span>
              </div>
            </figure>
          </div>
        </section>

        <section className="border-y border-border/80 bg-card/60" aria-labelledby="cara">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
            <div className="grid content-start gap-4 lg:sticky lg:top-24 lg:self-start">
              <p className="text-xs font-semibold tracking-[0.12em] text-primary uppercase">Cara kerja</p>
              <h2 id="cara" className="display-title text-3xl text-balance sm:text-4xl">
                Dari visi sampai checklist harian
              </h2>
              <p className="max-w-prose leading-relaxed text-pretty text-muted-foreground">
                Lima langkah di Dashboard, sekitar 30 menit. Setiap langkah tersimpan sebagai draf, jadi kamu bisa berhenti dan lanjut kapan saja.
              </p>
              <div className="pt-1">
                <Button asChild variant="outline">
                  <Link href={loggedIn ? "/dashboard" : "/register"}>
                    {loggedIn ? "Lanjutkan rencanamu" : "Mulai langkah 1"} <ArrowRight aria-hidden />
                  </Link>
                </Button>
              </div>
              <div className="surface mt-4 hidden rounded-2xl p-4 lg:grid">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Checklist hari ini</p>
                  <span className="text-xs font-semibold tabular text-primary">2/3</span>
                </div>
                <ul className="mt-3 grid gap-2.5 text-sm" aria-label="Contoh checklist hari ini">
                  {[
                    ["Baca 10 halaman buku", true],
                    ["Latihan soal UTBK 30 menit", true],
                    ["Jalan pagi 20 menit", false],
                  ].map(([label, done]) => (
                    <li key={label as string} className="flex items-center gap-2.5">
                      <span
                        aria-hidden
                        className={
                          done
                            ? "grid size-5 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground"
                            : "size-5 shrink-0 rounded-md border border-input"
                        }
                      >
                        {done ? <Check className="size-3.5" /> : null}
                      </span>
                      <span className={done ? "text-muted-foreground line-through decoration-1" : "font-medium"}>{label as string}</span>
                      <span className="sr-only">{done ? "(selesai)" : "(belum)"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <ol className="grid gap-3">
              {STEPS.map(({ icon: Icon, title, text, result }, i) => (
                <li key={title} className="surface surface-hover grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 rounded-2xl p-4 sm:grid-cols-[3rem_minmax(0,1fr)] sm:p-5">
                  <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div className="grid gap-1.5">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-semibold tabular text-muted-foreground">0{i + 1}</span>
                      <h3 className="section-title text-base sm:text-lg">{title}</h3>
                    </div>
                    <p className="text-sm leading-relaxed text-pretty text-muted-foreground">{text}</p>
                    <p className="flex items-start gap-1.5 text-[13px] font-medium text-foreground">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
                      {result}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="fitur" className="mx-auto grid max-w-6xl gap-5 px-4 py-16 sm:grid-cols-3 sm:px-6 sm:py-20" aria-label="Keunggulan">
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="surface surface-hover grid content-start gap-3 rounded-2xl p-5 sm:p-6">
              <span className="grid size-10 place-items-center rounded-xl bg-muted text-primary">
                <Icon className="size-5" aria-hidden />
              </span>
              <h2 className="section-title text-lg">{title}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20">
          <div className="flex flex-col items-start gap-6 rounded-3xl bg-foreground px-6 py-8 text-background sm:flex-row sm:items-center sm:justify-between sm:px-10 sm:py-10">
            <div className="grid gap-2">
              <p className="text-xs font-semibold tracking-[0.12em] text-background/60 uppercase">Mulai sekarang</p>
              <h2 className="display-title max-w-md text-2xl text-balance sm:text-3xl">Minggu ke-1 dimulai dari satu visi yang jelas.</h2>
              <p className="max-w-md text-sm leading-relaxed text-background/70">Gratis, terenkripsi, dan bisa kamu rencanakan dalam 30 menit.</p>
            </div>
            <Button asChild size="lg" className="shrink-0">
              <Link href={loggedIn ? "/dashboard" : "/register"}>
                {loggedIn ? "Buka dashboard" : "Buat akun gratis"} <ArrowRight aria-hidden />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
