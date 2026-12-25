"use client";

import { LogOut } from "lucide-react";
import { logout } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { clearPrivateServiceWorkerCache } from "@/lib/sw-cache";

/** Tombol keluar yang juga membersihkan cache halaman privat di service worker. */
export function LogoutButton() {
  return (
    <form action={logout} onSubmit={() => clearPrivateServiceWorkerCache()}>
      <Button type="submit" variant="outline" className="max-sm:w-full">
        <LogOut aria-hidden /> Keluar
      </Button>
    </form>
  );
}
