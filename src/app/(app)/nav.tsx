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
  Palette,
  Printer,
  ShieldCheck,
  Target,
  Ticket,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/hari-ini", label: "Hari ini", icon: CalendarCheck },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/rencana/visi", label: "Visi", icon: Eye },
  { href: "/rencana/target", label: "Target", icon: Target },
  { href: "/skor", label: "Skor & Refleksi", icon: ChartLine },
  { href: "/partner", label: "Partner & PPM", icon: Users },
  { href: "/dompet", label: "Dompet", icon: Wallet },
  { href: "/tiket", label: "Tiket", icon: Ticket },
  { href: "/cetak", label: "Cetak", icon: Printer },
  { href: "/pengaturan/tampilan", label: "Tampilan", icon: Palette },
  { href: "/profil", label: "Profil", icon: UserRound },
];

const BOTTOM_NAV = ["/dashboard", "/rencana/target", "/skor"];

function navItems(isAdmin: boolean) {
  return isAdmin ? [...ITEMS, { href: "/admin", label: "Admin", icon: ShieldCheck }] : ITEMS;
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
    <nav aria-label="Navigasi utama">
      <ul className="grid gap-0.5">
        {items.map(({ href, label, icon: Icon }) => {
          const active = itemActive(pathname, href);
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
  const active = itemActive(pathname, href);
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

export function MobileNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const todayActive = isActive(pathname, "/hari-ini");
  const items = navItems(isAdmin);
  const menuActive = pathname.startsWith("/admin") || items.some((i) => !BOTTOM_NAV.includes(i.href) && i.href !== "/hari-ini" && itemActive(pathname, i.href));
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
        className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] backdrop-blur lg:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5 items-end">
          <MobileItem href="/dashboard" pathname={pathname} />
          <MobileItem href="/rencana/target" pathname={pathname} />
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
          <MobileItem href="/skor" pathname={pathname} />
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={open}
              onClick={() => setOpen(true)}
              className={cn(
                "relative flex min-h-14 w-full flex-col items-center justify-center gap-1 text-[11px]",
                menuActive ? "font-medium text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span aria-hidden className={cn("absolute top-0 h-0.5 w-8 rounded-full", menuActive ? "bg-primary" : "bg-transparent")} />
              <Menu className="size-5" strokeWidth={menuActive ? 2.25 : 1.75} aria-hidden />
              Menu
            </button>
          </li>
        </ul>
      </nav>
      <dialog
        ref={dialogRef}
        aria-labelledby="mobile-menu-title"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-popover p-0 text-popover-foreground shadow-xl ring-1 ring-foreground/10 backdrop:bg-black/40 backdrop:backdrop-blur-xs"
      >
        <div className="grid gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="mobile-menu-title" className="font-semibold">
              Menu
            </h2>
            <button
              type="button"
              aria-label="Tutup menu"
              onClick={() => dialogRef.current?.close()}
              className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <nav aria-label="Semua menu">
            <ul className="grid max-h-[60svh] gap-0.5 overflow-y-auto">
              {items.map(({ href, label, icon: Icon }) => {
                const active = itemActive(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-md px-2.5 py-2.5 text-sm",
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
        </div>
      </dialog>
    </>
  );
}
