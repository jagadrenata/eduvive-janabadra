"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { LayoutDashboard } from "lucide-react";
import type { AuthChangeEvent } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { getBrowserClient } from "@/lib/supabase/client";
import { UserMenu, type MenuUser } from "@/components/user-menu";

type User = MenuUser | null;

/**
 * Bagian kanan navbar publik. Server sudah merender status login yang benar; komponen ini
 * menjaga agar tetap benar saat halaman diambil dari cache router atau bfcache (tombol Back),
 * saat tab kembali difokuskan, dan saat login/logout terjadi di tab lain.
 */
export function AuthNav({ user }: { user: User }) {
  const router = useRouter();
  const pathname = usePathname();
  const current = pathname === "/login" ? "login" : pathname === "/register" ? "register" : undefined;
  const loggedIn = Boolean(user);
  const lastRefresh = useRef(0);

  useEffect(() => {
    const supabase = getBrowserClient();
    let cancelled = false;

    async function sync() {
      const { data } = await supabase.auth.getClaims();
      const actual = Boolean(data?.claims?.sub);
      // Batasi refresh agar tidak berulang bila server dan browser sempat berbeda pendapat.
      if (!cancelled && actual !== loggedIn && Date.now() - lastRefresh.current > 10_000) {
        lastRefresh.current = Date.now();
        router.refresh();
      }
    }

    const onPageShow = (e: PageTransitionEvent) => e.persisted && sync();
    const onVisible = () => document.visibilityState === "visible" && sync();
    const { data: sub } = supabase.auth.onAuthStateChange((event: AuthChangeEvent) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") sync();
    });

    sync();
    addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
      removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loggedIn, router]);

  if (user) {
    return (
      <div className="flex items-center gap-3">
        <Button asChild variant="outline" className="hidden sm:inline-flex">
          <Link href="/dashboard">
            <LayoutDashboard aria-hidden /> Dashboard
          </Link>
        </Button>
        <UserMenu user={user} />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {current === "login" ? (
        <span className="hidden text-sm text-muted-foreground sm:inline">Belum punya akun?</span>
      ) : current === "register" ? (
        <span className="hidden text-sm text-muted-foreground sm:inline">Sudah punya akun?</span>
      ) : null}
      {current !== "login" ? (
        <Button asChild variant={current === "register" ? "outline" : "ghost"}>
          <Link href="/login">Masuk</Link>
        </Button>
      ) : null}
      {current !== "register" ? (
        <Button asChild>
          <Link href="/register">Daftar</Link>
        </Button>
      ) : null}
    </div>
  );
}
