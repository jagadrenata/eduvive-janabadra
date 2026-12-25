"use client";

import Link from "next/link";
import { useTransition } from "react";
import { CalendarCheck, ChevronsUpDown, LayoutDashboard, Loader2, LogOut, Palette, UserRound } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/user-avatar";
import { logout } from "@/app/(auth)/actions";
import { clearPrivateServiceWorkerCache } from "@/lib/sw-cache";
import { cn } from "@/lib/utils";

export type MenuUser = { name: string; email: string; avatarUrl: string | null; avatarPreset?: string | null };

/**
 * Avatar pengguna yang membuka menu akun.
 * - "icon": hanya avatar (navbar atas, header mobile).
 * - "sidebar": avatar + nama + email selebar sidebar, menu membuka ke atas.
 */
export function UserMenu({ user, variant = "icon", className }: { user: MenuUser; variant?: "icon" | "sidebar"; className?: string }) {
  const [pending, startTransition] = useTransition();
  const sidebar = variant === "sidebar";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          sidebar && "flex min-h-14 w-full items-center gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-muted data-[state=open]:bg-muted",
          className,
        )}
        aria-label={sidebar ? undefined : `Menu akun ${user.name}`}
      >
        <UserAvatar name={user.name} src={user.avatarUrl} preset={user.avatarPreset} size={sidebar ? "lg" : "default"} className={sidebar ? undefined : "size-10"} />
        {sidebar ? (
          <>
            <span className="grid min-w-0 flex-1 leading-tight">
              <span className="truncate text-sm font-medium">{user.name}</span>
              <span className="truncate text-xs text-muted-foreground">{user.email}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60" side={sidebar ? "top" : "bottom"} align={sidebar ? "start" : "end"} sideOffset={8}>
        <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2 font-normal">
          <UserAvatar name={user.name} src={user.avatarUrl} preset={user.avatarPreset} />
          <span className="grid min-w-0 leading-tight">
            <span className="truncate text-sm font-medium text-foreground">{user.name}</span>
            <span className="truncate text-xs text-muted-foreground">{user.email}</span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href="/hari-ini">
              <CalendarCheck aria-hidden /> Hari ini
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/dashboard">
              <LayoutDashboard aria-hidden /> Dashboard
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/pengaturan/tampilan">
              <Palette aria-hidden /> Tema dan tampilan
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/profil">
              <UserRound aria-hidden /> Profil dan foto
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={pending}
          onSelect={(e) => {
            e.preventDefault(); // biarkan menu terbuka sampai redirect agar status "Keluar…" terlihat
            startTransition(async () => {
              clearPrivateServiceWorkerCache();
              await logout();
            });
          }}
        >
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <LogOut aria-hidden />}
          {pending ? "Keluar…" : "Keluar"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
