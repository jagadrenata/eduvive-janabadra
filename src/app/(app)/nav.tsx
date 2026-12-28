"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarCheck,
  ChartLine,
  Eye,
  LayoutDashboard,
  Menu,
  Bell,
  Package,
  Palette,
  Printer,
  ShieldCheck,
  Target,
  Ticket,
  Trophy,
  Upload,
  UserCheck,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/hari-ini", label: "Hari ini", icon: CalendarCheck, group: "Harian" },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Harian" },
  { href: "/skor", label: "Skor & Refleksi", icon: ChartLine, group: "Harian" },
  { href: "/siklus", label: "Laporan siklus", icon: Trophy, group: "Harian" },
  { href: "/rencana/visi", label: "Visi", icon: Eye, group: "Rencana" },
  { href: "/rencana/target", label: "Target", icon: Target, group: "Rencana" },
  { href: "/impor", label: "Impor progres", icon: Upload, group: "Rencana" },
  { href: "/cetak", label: "Cetak", icon: Printer, group: "Rencana" },
  { href: "/partner", label: "Partner & PPM", icon: Users, group: "Sosial" },
  { href: "/persetujuan", label: "Persetujuan", icon: UserCheck, group: "Sosial" },
  { href: "/dompet", label: "Dompet EV Coin", icon: Wallet, group: "Sosial" },
  { href: "/paket", label: "Paket layanan", icon: Package, group: "Sosial" },
  { href: "/tiket", label: "Tiket", icon: Ticket, group: "Sosial" },
  { href: "/notifikasi", label: "Notifikasi", icon: Bell, group: "Sosial" },
  { href: "/pengaturan/tampilan", label: "Tampilan", icon: Palette, group: "Akun" },
  { href: "/profil", label: "Profil", icon: UserRound, group: "Akun" },
] as const;

const BOTTOM_NAV = ["/dashboard", "/rencana/target", "/skor"];
const GROUP_ORDER = ["Harian", "Rencana", "Sosial", "Akun", "Admin"] as const;

function navItems(isAdmin: boolean) {
  return isAdmin ? [...ITEMS, { href: "/admin", label: "Admin", icon: ShieldCheck, group: "Admin" as const }] : [...ITEMS];
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function itemActive(pathname: string, href: string) {
  return isActive(pathname, href) || (href === "/pengaturan/tampilan" && pathname.startsWith("/pengaturan"));
}

export function AppNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const items = navItems(isAdmin);
  return (
    <nav aria-label="Navigasi utama" className="grid gap-5">
      {GROUP_ORDER.map((group) => {
        const groupItems = items.filter((i) => i.group === group);
        if (!groupItems.length) return null;
        return (
          <div key={group} className="grid gap-0.5">
            <p className="px-2.5 pb-1.5 text-[10.5px] font-semibold tracking-[0.1em] text-muted-foreground/80 uppercase">{group}</p>
            <ul className="grid gap-0.5">
              {groupItems.map(({ href, label, icon: Icon }) => {
                const active = itemActive(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[0.8125rem] font-medium transition-[background-color,color] duration-150 ease-out-soft outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                        active ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
                      )}
                    >
                      <Icon
                        className={cn("size-[1.15rem] shrink-0 transition-colors", active ? "text-primary" : "text-muted-foreground/80 group-hover:text-foreground")}
                        strokeWidth={active ? 2.15 : 1.75}
                        aria-hidden
                      />
                      {label}
                      {active ? <span aria-hidden className="ml-auto size-1.5 rounded-full bg-primary" /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function MobileItem({ href, pathname }: { href: string; pathname: string }) {
  const item = ITEMS.find((i) => i.href === href)!;
  const active = itemActive(pathname, href);
  const Icon = item.icon;
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex min-h-15 flex-col items-center justify-center gap-1 px-1 text-[11px] transition-colors duration-150 outline-none focus-visible:bg-muted/60",
          active ? "font-semibold text-primary" : "text-muted-foreground active:text-foreground",
        )}
      >
        <span
          className={cn(
            "grid h-7 w-12 place-items-center rounded-full transition-colors duration-200 ease-out-soft",
            active ? "bg-primary/12" : "bg-transparent",
          )}
        >
          <Icon className="size-[1.2rem]" strokeWidth={active ? 2.2 : 1.75} aria-hidden />
        </span>
        {item.label === "Skor & Refleksi" ? "Skor" : item.label}
      </Link>
    </li>
  );
}

export function MobileNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const todayActive = isActive(pathname, "/hari-ini");
  const items = navItems(isAdmin);
  const menuActive =
    pathname.startsWith("/admin") ||
    items.some((i) => !BOTTOM_NAV.includes(i.href as (typeof BOTTOM_NAV)[number]) && i.href !== "/hari-ini" && itemActive(pathname, i.href));
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <>
      <nav
        aria-label="Navigasi utama"
        data-bottom-nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-card/90 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] shadow-[0_-10px_30px_-22px_color-mix(in_oklch,var(--foreground)_45%,transparent)] backdrop-blur-xl supports-[backdrop-filter]:bg-card/80 lg:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5 items-end">
          <MobileItem href="/dashboard" pathname={pathname} />
          <MobileItem href="/rencana/target" pathname={pathname} />
          <li className="flex justify-center">
            <Link
              href="/hari-ini"
              aria-current={todayActive ? "page" : undefined}
              className="group flex flex-col items-center gap-1 rounded-xl pb-1.5 text-[11px] font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            >
              <span
                className={cn(
                  "-mt-6 grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background transition-transform duration-150 ease-out-soft group-active:scale-95 group-focus-visible:ring-ring/40",
                  todayActive && "ring-primary/20 outline-2 outline-offset-2 outline-primary/50",
                )}
              >
                <CalendarCheck className="size-6" strokeWidth={2.1} aria-hidden />
              </span>
              <span className={todayActive ? "text-primary" : "text-foreground"}>Hari ini</span>
            </Link>
          </li>
          <MobileItem href="/skor" pathname={pathname} />
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={open}
              onClick={() => setOpen(true)}
              className={cn(
                "relative flex min-h-15 w-full flex-col items-center justify-center gap-1 px-1 text-[11px] transition-colors duration-150 outline-none focus-visible:bg-muted/60",
                menuActive ? "font-semibold text-primary" : "text-muted-foreground active:text-foreground",
              )}
            >
              <span
                className={cn(
                  "grid h-7 w-12 place-items-center rounded-full transition-colors duration-200 ease-out-soft",
                  menuActive ? "bg-primary/12" : "bg-transparent",
                )}
              >
                <Menu className="size-[1.2rem]" strokeWidth={menuActive ? 2.2 : 1.75} aria-hidden />
              </span>
              Menu
            </button>
          </li>
        </ul>
      </nav>
      <dialog
        ref={dialogRef}
        data-sheet="sheet"
        aria-labelledby="mobile-menu-title"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="fixed inset-x-0 bottom-0 z-40 m-0 mt-auto max-h-[86svh] w-full max-w-none rounded-t-3xl border border-border bg-popover p-0 text-popover-foreground shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-[2px] sm:m-auto sm:max-w-md sm:rounded-2xl"
      >
        <div className="flex max-h-[86svh] flex-col">
          <div className="grid shrink-0 gap-3 border-b border-border/70 px-5 pt-3 pb-4">
            <span aria-hidden className="mx-auto h-1 w-10 rounded-full bg-border" />
            <div className="flex items-center justify-between gap-2">
              <div className="grid gap-0.5">
                <h2 id="mobile-menu-title" className="text-base font-semibold tracking-[-0.015em]">
                  Menu
                </h2>
                <p className="text-xs text-muted-foreground">Semua ruang di Eduvive</p>
              </div>
              <button
                type="button"
                aria-label="Tutup menu"
                onClick={() => dialogRef.current?.close()}
                className="grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
          </div>
          <nav aria-label="Semua menu" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <ul className="grid gap-1">
              {items.map(({ href, label, icon: Icon }) => {
                const active = itemActive(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 active:bg-muted",
                        active ? "bg-primary/8 font-semibold text-primary" : "text-foreground hover:bg-muted/70",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-lg",
                          active ? "bg-primary/12 text-primary" : "bg-muted text-muted-foreground",
                        )}
                      >
                        <Icon className="size-[1.15rem]" strokeWidth={active ? 2.15 : 1.75} aria-hidden />
                      </span>
                      <span className="flex-1">{label}</span>
                      {active ? <span aria-hidden className="size-1.5 rounded-full bg-primary" /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </dialog>
    </>
  );
}
