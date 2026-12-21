"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin", label: "Ringkasan" },
  { href: "/admin/pengguna", label: "Pengguna" },
  { href: "/admin/keuangan", label: "Keuangan" },
  { href: "/admin/tiket", label: "Tiket" },
  { href: "/admin/audit", label: "Audit log" },
];

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu admin" className="scrollbar-none -mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5">
      {TABS.map((t) => {
        const active = pathname === t.href || (t.href !== "/admin" && pathname.startsWith(`${t.href}/`));
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn("inline-flex min-h-11 shrink-0 items-center rounded-xl px-3.5 text-sm transition-colors md:min-h-10", active ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
