import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck, Check, CircleHelp, Flag, Gauge, ListChecks, Lock, Package, ShieldCheck, Target, Telescope, Users, Wallet } from "lucide-react";
import { ScoreBadge } from "@/components/common";
import { MetricTrend } from "@/components/metric-trend";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { WeekChart } from "@/components/week-chart";
import { TAGLINE } from "@/lib/constants";
import { PACKAGE_CATALOG, PACKAGE_CODES, packageFeatureList } from "@/lib/packages";
import { TARGET_SCORE } from "@/lib/schedule";
import { getSessionUser } from "@/lib/session";
import { SITE_ADDRESS, SITE_DESCRIPTION, SITE_EMAIL, SITE_LANGUAGE, SITE_NAME, SITE_ORGANIZATION, SITE_URL } from "@/lib/site";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = {
  title: { absolute: `Eduvive — ${TAGLINE}` },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    title: `Eduvive — ${TAGLINE}`,
    description: SITE_DESCRIPTION,
    siteName: SITE_NAME,
  },
};

const TARGET_SCORE_LABEL = `${TARGET_SCORE}%`;

const STEPS = [
  {
    icon: Telescope,
    title: "Tulis visi",
    text: "Gambarkan hidup yang kamu kejar dengan horizon pilihanmu (1, 3, 5 tahun, atau tanggal sendiri), lalu persempit ke 12 minggu.",
    result: "Visi jangka panjang + visi 12 minggu",
  },
  {
    icon: Users,
    title: "Uji kepemilikan",
    text: "Sembilan pertanyaan dari buku menguji apakah visi itu benar-benar kamu inginkan, bukan sekadar keinginan orang lain.",
    result: "9 jawaban + partner akuntabilitas",
  },
  {
    icon: Target,
    title: "Pecah target dan taktik",
    text: "Pilih dua sampai tiga target terukur, lalu turunkan menjadi taktik harian atau mingguan dengan batas waktu. Beban per hari terlihat sebelum kamu mulai.",
    result: "Target terukur + daftar taktik terjadwal",
  },
  {
    icon: Flag,
    title: "Berkomitmen",
    text: "Tulis cara menjaga pertanggungjawaban dan tanda tangani surat komitmen 12 minggumu.",
    result: "Komitmen tertulis",
  },
  {
    icon: ListChecks,
    title: "Baca cara main",
    text: "Pahami aturan skor, paket layanan, EV Coin, penukaran hari Minggu, dan etika partnership sebelum mulai.",
    result: "Aturan dan etika sudah dibaca",
  },
  {
    icon: Package,
    title: "Pilih paket",
    text: "Mulai gratis dengan Free, atau pilih Junior/Senior untuk partnership, mentoring, tampilan lebih banyak, dan fitur cerdas.",
    result: "Paket layanan aktif",
  },
  {
    icon: CalendarCheck,
    title: "Tentukan hari mulai",
    text: "Pilih hari pertama minggu ke-1 dalam rentang satu minggu ke depan (disarankan Jumat–Minggu). Tanggal ini mengunci siklus.",
    result: "Siklus 12 minggu aktif",
  },
];

const SAMPLE = [92, 78, 88, 85, 64, 90, 87].map((score, i) => ({ week: i + 1, planned: 0, completed: 0, score }));

const PACKAGES = PACKAGE_CODES.map((code) => PACKAGE_CATALOG[code]);

function formatRupiah(value: number) {
  return value === 0 ? "Gratis" : `Rp${value.toLocaleString("id-ID")}`;
}

const FAQS = [
  {
    q: "Apakah data visi, target, dan catatanku aman?",
    a: "Ya. Kolom visi, target, taktik, catatan harian, dan refleksi dienkripsi AES-256-GCM di server sebelum disimpan ke database. Admin hanya melihat nama, email, dan status akun, bukan isi rencanamu.",
  },
  {
    q: "Apakah EV Coin termasuk judi atau taruhan?",
    a: "Bukan. Paket Junior dan Senior adalah biaya layanan platform untuk fitur Eduvive. EV Coin hanyalah catatan accumulated coin dari paket yang bisa ditukar sesuai ketentuan hari Minggu; tidak ada permainan keberuntungan atau hadiah dari uang pengguna lain.",
  },
  {
    q: "Dari mana coin-nya?",
    a: "Base coin = sisa accumulated coin ÷ sisa kemunculan taktik terjadwal sampai akhir siklus. Makin konsisten menyelesaikan taktik, makin banyak yang terkumpul.",
  },
  {
    q: "Berapa maksimalnya?",
    a: "Tidak pernah melebihi accumulated coin paket. Free tidak memberi EV Coin; Junior hingga 90.000 EV Coin (setara Rp90.000), Senior hingga 180.000 EV Coin (setara Rp180.000).",
  },
  {
    q: "Kapan bisa dicairkan?",
    a: "Hanya hari Minggu pukul 08.00–24.00 waktu setempat lewat halaman Dompet, dengan kurs 1 EV Coin = Rp1.",
  },
  {
    q: "Bagaimana cara kerja partner dan PPM?",
    a: "Paket Junior dan Senior membuka koneksi partner, obrolan, pengingat, streak harian, dan grup Pertemuan Pertanggungjawaban Mingguan (PPM). Partner bisa saling melihat skor harian dan jadwal PPM tanpa membuka visi atau catatan pribadimu.",
  },
  {
    q: "Apakah bisa dipakai gratis dan offline?",
    a: "Paket Free gratis selamanya untuk visi, target, taktik, checklist harian, dan skor mingguan. Checklist dan catatan tetap bisa diisi saat offline lalu disinkronkan otomatis ketika koneksi kembali.",
  },
];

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

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE_ORGANIZATION,
        url: SITE_URL,
        email: SITE_EMAIL,
        address: { "@type": "PostalAddress", ...SITE_ADDRESS },
        logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        inLanguage: SITE_LANGUAGE,
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "WebApplication",
        "@id": `${SITE_URL}/#app`,
        name: SITE_NAME,
        url: SITE_URL,
        applicationCategory: "EducationalApplication",
        applicationSubCategory: "ProductivityApplication",
        operatingSystem: "Web, Android, iOS",
        browserRequirements: "Membutuhkan browser modern dengan JavaScript dan dukungan PWA.",
        inLanguage: SITE_LANGUAGE,
        description: SITE_DESCRIPTION,
        isAccessibleForFree: true,
        isFamilyFriendly: true,
        screenshot: `${SITE_URL}/og-image.png`,
        featureList: [
          "Visi lima horizon dan peta visi interaktif",
          "Target terukur dan taktik 12 minggu",
          "Checklist harian dan skor eksekusi mingguan",
          "Refleksi mingguan format PPM",
          "Partner akuntabilitas, obrolan, dan streak",
          "Mode offline dan PWA",
          "Enkripsi data pribadi AES-256-GCM",
        ],
        audience: { "@type": "EducationalAudience", educationalRole: "student" },
        publisher: { "@id": `${SITE_URL}/#organization` },
        offers: PACKAGES.map((def) => ({
          "@type": "Offer",
          name: `Paket ${def.name}`,
          price: def.price,
          priceCurrency: "IDR",
          description: def.tagline,
          availability: "https://schema.org/InStock",
        })),
      },
      {
        "@type": "HowTo",
        "@id": `${SITE_URL}/#howto`,
        name: "Cara menyusun dan menjalankan target 12 minggu di Eduvive",
        description:
          "Eduvive memakai metode The 12 Week Year: menulis visi, menguji kepemilikan, memecah target menjadi taktik, berkomitmen, lalu mengevaluasi skor eksekusi setiap minggu.",
        inLanguage: SITE_LANGUAGE,
        totalTime: "PT30M",
        step: STEPS.map((step, index) => ({
          "@type": "HowToStep",
          position: index + 1,
          name: step.title,
          text: step.text,
          url: `${SITE_URL}/#cara`,
        })),
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#faq`,
        inLanguage: SITE_LANGUAGE,
        mainEntity: FAQS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SiteHeader />

      <main className="flex-1 pb-24 md:pb-0">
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
                <WeekChart
                  scores={[...SAMPLE, ...Array.from({ length: 5 }, (_, i) => ({ week: i + 8, planned: 0, completed: 0, score: null }))]}
                  currentWeek={7}
                  titleId="landing-week-chart"
                />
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

        <section id="pratinjau" className="mx-auto grid max-w-6xl gap-6 px-4 pb-16 sm:px-6 sm:pb-20" aria-labelledby="pratinjau-judul">
          <div className="grid max-w-2xl gap-2">
            <p className="text-xs font-semibold tracking-[0.12em] text-primary uppercase">Pratinjau nyata</p>
            <h2 id="pratinjau-judul" className="display-title text-3xl text-balance sm:text-4xl">
              Yang kamu lihat tiap hari di Eduvive
            </h2>
            <p className="leading-relaxed text-pretty text-muted-foreground">
              Komponen di bawah memakai tampilan dan logika yang sama dengan aplikasi: skor mingguan, tren target, dan refleksi format PPM.
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <article className="surface grid content-start gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="pratinjau-skor">
              <h3 id="pratinjau-skor" className="section-title text-lg">Skor minggu berjalan</h3>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-3xl font-bold tracking-[-0.03em] tabular">87%</span>
                <ScoreBadge score={87} />
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">7 dari 8 taktik terjadwal selesai minggu ini. Dihitung jujur dari checklist, bukan perasaan.</p>
            </article>
            <article className="surface grid content-start gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="pratinjau-tren">
              <h3 id="pratinjau-tren" className="section-title text-lg">Tren target terukur</h3>
              <MetricTrend
                title="Halaman buku dibaca"
                unit="halaman"
                target={40}
                points={[
                  { value: 8, label: "Awal" },
                  { value: 16, label: "Minggu 1" },
                  { value: 24, label: "Minggu 2" },
                  { value: 32, label: "Minggu 3" },
                ]}
              />
              <p className="text-sm leading-relaxed text-muted-foreground">Perbarui angka target kapan saja; riwayatnya tersimpan untuk melihat arah perkembangan.</p>
            </article>
            <article className="surface grid content-start gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="pratinjau-refleksi">
              <h3 id="pratinjau-refleksi" className="section-title text-lg">Refleksi mingguan PPM</h3>
              <dl className="grid gap-2.5 text-sm">
                <div className="rounded-xl border border-border bg-muted/25 p-3">
                  <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Niat minggu depan</dt>
                  <dd className="mt-1 leading-relaxed">Kerjakan latihan soal sebelum membuka ponsel.</dd>
                </div>
                <div className="rounded-xl border border-border bg-muted/25 p-3">
                  <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Teknik yang sukses</dt>
                  <dd className="mt-1 leading-relaxed">Belajar 25 menit lalu istirahat 5 menit.</dd>
                </div>
              </dl>
              <p className="text-sm leading-relaxed text-muted-foreground">Draf tersimpan otomatis di perangkat sebelum kamu menekan simpan.</p>
            </article>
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
                Tujuh langkah di Dashboard, sekitar 30 menit. Setiap langkah tersimpan sebagai draf, jadi kamu bisa berhenti dan lanjut kapan saja.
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

        <section id="ev-coin" className="border-y border-border/80 bg-card/60" aria-labelledby="ev-coin-judul">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 sm:py-20">
            <div className="grid max-w-3xl gap-3">
              <p className="text-xs font-semibold tracking-[0.12em] text-primary uppercase">Sebelum kamu bayar</p>
              <h2 id="ev-coin-judul" className="display-title text-3xl text-balance sm:text-4xl">
                Yang kamu bayarkan bisa balik lagi?
              </h2>
              <p className="text-lg font-semibold text-balance sm:text-xl">Bisa, selama taktikmu selesai</p>
              <p className="leading-relaxed text-pretty text-muted-foreground">
                Paket Junior dan Senior adalah biaya layanan platform. <strong>Setiap taktik yang selesai mengubah usaha itu jadi EV Coin.</strong> Dengan kurs 1 EV Coin = Rp1, seluruh biaya paket secara teori bisa kembali — tetapi jumlahnya mengikuti taktik yang benar-benar kamu selesaikan.
              </p>
            </div>

            <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Alur EV Coin">
              {[
                { icon: Wallet, title: "Bayar paket", text: "Junior Rp90.000 atau Senior Rp180.000." },
                { icon: ListChecks, title: "Kerjakan taktik", text: "Tiap taktik terjadwal yang selesai menambah EV Coin." },
                { icon: Check, title: "Kumpulkan", text: "Maksimal 90.000 / 180.000 EV Coin per siklus, tidak pernah melebihi paketnya." },
                { icon: CalendarCheck, title: "Tukar hari Minggu", text: "1 EV Coin = Rp1, pukul 08.00–24.00 waktu setempat, diproses admin satu per satu." },
              ].map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="surface grid content-start gap-2.5 rounded-2xl p-4 sm:p-5">
                  <span className="flex items-center justify-between gap-2">
                    <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="size-4.5" aria-hidden />
                    </span>
                    <span className="text-xs font-semibold tabular text-muted-foreground">0{i + 1}</span>
                  </span>
                  <h3 className="section-title text-base">{title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
                </li>
              ))}
            </ol>

            <div className="flex flex-col items-start gap-3 border-t border-border/70 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Sudah jelas cara kerjanya? Lihat angka EV Coin di tiap paket dan pilih yang <strong>sesuai besar komitmenmu.</strong>
              </p>
            </div>
          </div>
        </section>

        <section id="paket" className="mx-auto grid max-w-6xl gap-6 px-4 pt-16 pb-16 sm:px-6 sm:pt-20 sm:pb-20" aria-labelledby="paket-judul">
          <div className="grid max-w-2xl gap-2">
            <p className="text-xs font-semibold tracking-[0.12em] text-primary uppercase">Paket layanan</p>
            <h2 id="paket-judul" className="display-title text-3xl text-balance sm:text-4xl">
              Mulai gratis, naik saat butuh partner
            </h2>
            <p className="leading-relaxed text-pretty text-muted-foreground">
              Semua pembayaran paket adalah biaya layanan platform untuk fitur Eduvive, bukan taruhan atau perjudian.
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {PACKAGES.map((def) => (
              <article key={def.code} className="surface grid content-start gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby={`landing-paket-${def.code}`}>
                <div className="grid gap-1">
                  <h3 id={`landing-paket-${def.code}`} className="section-title text-xl">{def.name}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{def.tagline}</p>
                </div>
                <div className="grid gap-0.5">
                  <p className="text-2xl font-bold tracking-[-0.03em] tabular">{formatRupiah(def.price)}</p>
                  <p className="text-xs text-muted-foreground">
                    {def.accumulatedCoin ? `Accumulated coin ${def.accumulatedCoin.toLocaleString("id-ID")} EV Coin` : "Tanpa biaya · tanpa EV Coin"}
                  </p>
                </div>
                <ul className="grid gap-2 text-sm">
                  {packageFeatureList(def).map((feature) => (
                    <li key={feature} className="flex items-start gap-2 leading-snug">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild variant={def.code === "junior" ? "default" : "outline"} className="max-sm:w-full">
                  <Link href={loggedIn ? "/paket" : "/register"}>
                    {def.code === "free" ? "Mulai gratis" : loggedIn ? `Lihat paket ${def.name}` : `Daftar paket ${def.name}`}
                  </Link>
                </Button>
              </article>
            ))}
          </div>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-success" aria-hidden /> Data dienkripsi AES-256</span>
            <span className="inline-flex items-center gap-1.5"><Wallet className="size-3.5 text-primary" aria-hidden /> EV Coin bukan judi</span>
            <span>Harga dalam rupiah, tanpa biaya tersembunyi.</span>
          </p>
        </section>

        <section id="faq" className="border-y border-border/80 bg-card/60" aria-labelledby="faq-judul">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-16">
            <div className="grid content-start gap-3">
              <p className="text-xs font-semibold tracking-[0.12em] text-primary uppercase">Tanya jawab</p>
              <h2 id="faq-judul" className="display-title text-3xl text-balance sm:text-4xl">Pertanyaan yang sering muncul</h2>
              <p className="leading-relaxed text-muted-foreground">Belum menemukan jawabannya? Masuk ke aplikasi lalu buka halaman Tiket untuk bertanya langsung ke admin.</p>
            </div>
            <div className="grid gap-2.5">
              {FAQS.map((item) => (
                <details key={item.q} className="group rounded-2xl border border-border bg-background/70 p-4 open:bg-background sm:p-5">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-sm font-semibold leading-snug">
                    <span className="flex items-start gap-2">
                      <CircleHelp className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      {item.q}
                    </span>
                    <span aria-hidden className="text-lg leading-none text-muted-foreground transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 border-t border-border/70 pt-3 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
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

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-background/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl supports-[backdrop-filter]:bg-background/85 md:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{loggedIn ? "Lanjutkan siklusmu" : "Mulai gratis, 7 langkah"}</p>
            <p className="truncate text-xs text-muted-foreground">{loggedIn ? "Checklist dan skor menunggumu." : "Sekitar 30 menit di Dashboard."}</p>
          </div>
          <Button asChild className="shrink-0">
            <Link href={loggedIn ? "/dashboard" : "/register"}>
              {loggedIn ? "Lanjutkan" : "Daftar"} <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
