import { Check } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

// Membaca sesi per permintaan; boleh menunggu server (Cache Components).
export const instant = false;

const POINTS = [
  "Visi dan target terukur dalam 12 minggu",
  "Checklist harian yang jujur, satu angka tiap minggu",
  "Refleksi PPM mingguan bersama partner akuntabilitas",
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 py-8 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] lg:gap-16">
        <div className="mx-auto w-full max-w-md animate-rise">
          <div className="surface rounded-3xl p-6 sm:p-8">{children}</div>
        </div>
        <aside className="relative hidden overflow-hidden rounded-3xl bg-primary p-10 text-primary-foreground shadow-xl shadow-primary/20 lg:flex lg:min-h-[34rem] lg:flex-col lg:justify-between">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'%3E%3Cpath d='M48 0H0V48' fill='none' stroke='%23fff' stroke-opacity='.35'/%3E%3C/svg%3E\")",
              backgroundSize: "48px 48px",
            }}
          />
          <div className="relative grid gap-3">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase opacity-80">The 12 Week Year</p>
            <p className="display-title max-w-sm text-[2.5rem] text-balance">
              Visi yang jelas. Dua belas minggu. Satu angka yang tidak bisa berbohong.
            </p>
          </div>
          <ul className="relative grid gap-3.5 pt-10">
            {POINTS.map((point) => (
              <li key={point} className="flex items-start gap-3 text-sm font-medium leading-relaxed">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary-foreground/15">
                  <Check className="size-3" strokeWidth={2.5} aria-hidden />
                </span>
                {point}
              </li>
            ))}
          </ul>
          <div className="relative flex items-end justify-between gap-4 border-t border-primary-foreground/20 pt-6">
            <p className="max-w-[15rem] text-xs leading-relaxed opacity-80">Dibuat untuk pelajar dan mahasiswa Indonesia.</p>
            <div aria-hidden className="flex items-end gap-1">
              {[35, 55, 42, 70, 62, 78, 66, 86, 74, 92, 80, 96].map((h, i) => (
                <span key={i} className="w-2 rounded-sm bg-primary-foreground/70" style={{ height: `${h * 0.42}px` }} />
              ))}
            </div>
          </div>
        </aside>
      </main>
      <SiteFooter />
    </div>
  );
}
