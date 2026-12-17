import Link from "next/link";
import { ArrowUpRight, Lock } from "lucide-react";
import { Logo } from "@/components/common";
import { AuthNav } from "@/components/auth-nav";
import { TAGLINE } from "@/lib/constants";
import { getSessionUser } from "@/lib/session";

/** Navbar untuk halaman publik: beranda, masuk, daftar, lupa password. */
export async function SiteHeader() {
  const user = await getSessionUser();
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-6">
          <Logo />
          <nav aria-label="Utama" className="hidden text-sm text-muted-foreground md:block">
            <Link href="/#cara" className="hover:text-foreground">
              Cara kerja
            </Link>
          </nav>
        </div>
        <AuthNav user={user} />
      </div>
    </header>
  );
}

type FooterLink = { href: string; label: string; external?: boolean; download?: boolean };

/**
 * Footer pola "footer-columns" shadcn: kolom merek di kiri, grup tautan berjudul di kanan,
 * baris legal di bawah. Grup tautan menyesuaikan status login.
 */
export async function SiteFooter() {
  const user = await getSessionUser();
  const groups: { title: string; links: FooterLink[] }[] = [
    {
      title: "Metode",
      links: [
        { href: "/#cara", label: "Cara kerja" },
        { href: user ? "/rencana/target" : "/register", label: user ? "Rencana 12 minggu" : "Mulai siklus 12 minggu" },
        { href: "https://12weekyear.com", label: "Buku The 12 Week Year", external: true },
      ],
    },
    user
      ? {
          title: "Aplikasi",
          links: [
            { href: "/hari-ini", label: "Hari ini" },
            { href: "/dashboard", label: "Dashboard" },
            { href: "/skor", label: "Skor eksekusi" },
            { href: "/skor#refleksi", label: "Refleksi mingguan" },
          ],
        }
      : {
          title: "Akun",
          links: [
            { href: "/register", label: "Daftar" },
            { href: "/login", label: "Masuk" },
            { href: "/lupa-password", label: "Lupa password" },
          ],
        },
    ...(user
      ? [
          {
            title: "Akun",
            links: [
              { href: "/profil", label: "Profil dan foto" },
              { href: "/profil/ekspor", label: "Unduh semua data", download: true },
            ],
          },
        ]
      : []),
  ];
  const year = new Date().getFullYear();

  return (
    <footer className="border-t bg-card">
      <div className="mx-auto grid w-full max-w-5xl gap-10 px-4 py-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
        <div className="grid content-start gap-4 border-b pb-8 lg:border-r lg:border-b-0 lg:pr-16 lg:pb-0">
          <Logo />
          <p className="max-w-xs text-sm text-pretty text-muted-foreground">{TAGLINE}</p>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Lock className="size-3.5 shrink-0" aria-hidden /> Visi, catatan, dan refleksimu dienkripsi sebelum disimpan.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {groups.map((g) => (
            <div key={g.title} className="grid content-start gap-3">
              <h2 className="text-sm font-medium">{g.title}</h2>
              <ul className="grid gap-2.5 text-sm">
                {g.links.map((l) => (
                  <li key={l.label}>
                    {l.external ? (
                      <a href={l.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground focus-visible:text-foreground">
                        {l.label}
                        <ArrowUpRight className="size-3.5" aria-hidden />
                        <span className="sr-only">(tab baru)</span>
                      </a>
                    ) : l.download ? (
                      <a href={l.href} download className="text-muted-foreground hover:text-foreground focus-visible:text-foreground">
                        {l.label}
                      </a>
                    ) : (
                      <Link href={l.href} className="text-muted-foreground hover:text-foreground focus-visible:text-foreground">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} Eduvive. Dibuat untuk pelajar dan mahasiswa Indonesia.</p>
          <p>
            Berdasarkan <cite>The 12 Week Year</cite> karya Brian P. Moran &amp; Michael Lennington.
          </p>
        </div>
      </div>
    </footer>
  );
}

/** Footer ringkas di dalam aplikasi (pola "dashboard footer"): hak cipta kiri, tautan kanan. */
export function AppFooter() {
  return (
    <footer className="border-t pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          © Eduvive · Berdasarkan <cite>The 12 Week Year</cite>
        </p>
        <nav aria-label="Footer aplikasi">
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            <li>
              <Link href="/" className="hover:text-foreground">
                Beranda
              </Link>
            </li>
            <li>
              <Link href="/#cara" className="hover:text-foreground">
                Cara kerja
              </Link>
            </li>
            <li>
              <Link href="/profil" className="hover:text-foreground">
                Profil
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
