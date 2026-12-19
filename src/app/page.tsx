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

export default async function Home({ searchParams }: PageProps<"/">) {
  const { akun } = await searchParams;
  const loggedIn = Boolean(await getSessionUser());

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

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
          <div className="mx-auto grid max-w-5xl gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
            <div className="grid content-start gap-3 lg:sticky lg:top-8 lg:self-start">
              <h2 id="cara" className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                Dari visi sampai checklist harian
              </h2>
              <p className="max-w-prose text-pretty text-muted-foreground">
                Empat langkah di Dashboard, sekitar 30 menit. Setiap langkah tersimpan sebagai draf, jadi kamu bisa berhenti dan lanjut kapan saja.
              </p>
              <div>
                <Button asChild variant="outline" className="mt-2">
                  <Link href={loggedIn ? "/dashboard" : "/register"}>
                    {loggedIn ? "Lanjutkan rencanamu" : "Mulai langkah 1"} <ArrowRight aria-hidden />
                  </Link>
                </Button>
              </div>
            </div>

            <ol className="grid">
              {STEPS.map(({ icon: Icon, title, text, result }, i) => (
                <li key={title} className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 pb-8">
                  {/* Garis penghubung antarlangkah. */}
                  <span aria-hidden className="absolute top-10 bottom-0 left-5 w-px -translate-x-1/2 bg-border" />
                  <span className="relative grid size-10 place-items-center rounded-full border bg-card text-sm font-semibold tabular">
                    {i + 1}
                  </span>
                  <div className="grid gap-1.5 pt-1.5">
                    <h3 className="flex items-center gap-2 font-semibold">
                      <Icon className="size-4 text-primary" aria-hidden />
                      {title}
                    </h3>
                    <p className="text-sm text-pretty text-muted-foreground">{text}</p>
                    <p className="text-sm">
                      <span className="text-muted-foreground">Hasil: </span>
                      <span className="font-medium">{result}</span>
                    </p>
                  </div>
                </li>
              ))}
              <li className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4">
                <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
                  <ListChecks className="size-5" aria-hidden />
                </span>
                <div className="grid gap-3 rounded-xl border bg-card p-4">
                  <div className="grid gap-1">
                    <h3 className="font-semibold">Setiap hari: centang taktikmu</h3>
                    <p className="text-sm text-pretty text-muted-foreground">
                      Halaman Hari ini hanya berisi taktik yang terjadwal hari itu. Di akhir minggu, skor eksekusimu dihitung otomatis.
                    </p>
                  </div>
                  <ul className="grid gap-2 text-sm" aria-label="Contoh checklist hari ini">
                    {[
                      ["Baca 10 halaman buku", true],
                      ["Latihan soal UTBK 30 menit", true],
                      ["Jalan pagi 20 menit", false],
                    ].map(([label, done]) => (
                      <li key={label as string} className="flex items-center gap-2">
                        <span
                          aria-hidden
                          className={
                            done
                              ? "grid size-5 place-items-center rounded-md bg-primary text-primary-foreground"
                              : "size-5 rounded-md border"
                          }
                        >
                          {done ? <Check className="size-3.5" /> : null}
                        </span>
                        <span className={done ? "text-muted-foreground line-through" : undefined}>{label as string}</span>
                        <span className="sr-only">{done ? "(selesai)" : "(belum)"}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="border-t pt-3 text-sm">
                    <span className="font-semibold tabular">2 dari 3</span> <span className="text-muted-foreground">taktik selesai hari ini</span>
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <section className="mx-auto grid max-w-5xl gap-6 px-4 py-14 sm:grid-cols-3" aria-label="Keunggulan">
          {[
            { icon: Gauge, title: "Satu angka tiap minggu", text: `Skor = taktik selesai ÷ taktik terjadwal. ${TARGET_SCORE_LABEL} ke atas berarti kamu di jalur yang benar.` },
            { icon: Users, title: "Partner akuntabilitas", text: "Terhubung dengan teman atau mentor untuk berbagi skor harian, saling mengingatkan, dan menjadwalkan PPM mingguan." },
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

      <SiteFooter />
    </div>
  );
}
