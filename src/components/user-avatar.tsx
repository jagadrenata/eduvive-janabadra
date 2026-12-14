"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

/** Dua huruf awal nama: "Kadek Riyan" -> "KR", "budi" -> "B". */
export function initials(name: string) {
  const parts = name.trim().split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase() || "?";
}

/** Foto profil dari Supabase Storage, dengan inisial bila belum ada foto atau gagal dimuat. */
export function UserAvatar({ name, src, size = "default", className }: { name: string; src: string | null; size?: "sm" | "default" | "lg"; className?: string }) {
  return (
    <Avatar size={size} className={className}>
      {src ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback className="bg-primary/10 font-medium text-primary" aria-hidden>
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
