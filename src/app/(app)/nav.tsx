"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarCheck,
  ChartLine,
  LayoutDashboard,
  Network,
  NotebookPen,
  Palette,
  Printer,
  ShieldCheck,
  Target,
  UserRound,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/hari-ini", label: "Hari ini", icon: CalendarCheck },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/rencana", label: "Rencana", icon: Target },
  { href: "/peta-visi", label: "Peta visi", icon: Network },
  { href: "/skor", label: "Skor", icon: ChartLine },
  { href: "/refleksi", label: "Refleksi", icon: NotebookPen },
  { href: "/dompet", label: "Dompet", icon: Wallet },
  { href: "/cetak", label: "Cetak", icon: Printer },
  { href: "/pengaturan/tampilan", label: "Tampilan", icon: Palette },
  { href: "/profil", label: "Profil", icon: UserRound },
];

// Urutan bar bawah: "Hari ini" sengaja di tengah sebagai aksi utama harian.
const MOBILE_SIDE = { left: ["/dashboard", "/rencana"], right: ["/skor", "/profil"] };

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const items = isAdmin ? [...ITEMS, { href: "/admin", label: "Admin", icon: ShieldCheck }] : ITEMS;
  return (
    <nav aria-label="Navigasi utama">
      <ul className="grid gap-0.5">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href) || (href === "/pengaturan/tampilan" && pathname.startsWith("/pengaturan"));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-2 py-2 text-sm",
                  active ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MobileItem({ href, pathname }: { href: string; pathname: string }) {
  const item = ITEMS.find((i) => i.href === href)!;
  const active = isActive(pathname, href);
  const Icon = item.icon;
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex min-h-14 flex-col items-center justify-center gap-1 text-[11px]",
          active ? "font-medium text-primary" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {/* Penanda aktif selain warna: garis kecil di atas ikon. */}
        <span aria-hidden className={cn("absolute top-0 h-0.5 w-8 rounded-full", active ? "bg-primary" : "bg-transparent")} />
        <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
        {item.label}
      </Link>
    </li>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const todayActive = isActive(pathname, "/hari-ini");
  return (
    <nav
      aria-label="Navigasi utama"
      data-bottom-nav
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 items-end">
        {MOBILE_SIDE.left.map((href) => (
          <MobileItem key={href} href={href} pathname={pathname} />
        ))}
        <li className="flex justify-center">
          <Link
            href="/hari-ini"
            aria-current={todayActive ? "page" : undefined}
            className="group -mt-7 flex flex-col items-center gap-1 pb-1.5 text-[11px] font-semibold outline-none"
          >
            <span
              className={cn(
                "grid size-15 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-card transition-transform group-focus-visible:outline-3 group-focus-visible:outline-offset-2 group-focus-visible:outline-ring group-active:scale-95 motion-reduce:transition-none",
                todayActive && "outline-2 outline-offset-2 outline-primary/40",
              )}
            >
              <CalendarCheck className="size-7" strokeWidth={2} aria-hidden />
            </span>
            <span className={todayActive ? "text-primary" : "text-foreground"}>Hari ini</span>
          </Link>
        </li>
        {MOBILE_SIDE.right.map((href) => (
          <MobileItem key={href} href={href} pathname={pathname} />
        ))}
      </ul>
    </nav>
  );
}
