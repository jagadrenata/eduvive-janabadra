"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Backpack, BookOpen, Compass, GraduationCap, Megaphone, type LucideIcon } from "lucide-react";

/** Dua huruf awal nama: "Kadek Riyan" -> "KR", "budi" -> "B". */
export function initials(name: string) {
  const parts = name.trim().split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase() || "?";
}

const PRESET_ICONS: Record<string, { icon: LucideIcon; label: string; className: string }> = {
  pelajar: { icon: Backpack, label: "Pelajar", className: "bg-primary/10 text-primary" },
  sarjana: { icon: GraduationCap, label: "Sarjana", className: "bg-success/15 text-success" },
  pembaca: { icon: BookOpen, label: "Pembaca", className: "bg-warning/20 text-foreground" },
  penjelajah: { icon: Compass, label: "Penjelajah", className: "bg-primary/10 text-primary" },
  penggerak: { icon: Megaphone, label: "Penggerak", className: "bg-warning/20 text-foreground" },
};

export function avatarPresetLabel(value: string | null | undefined): string | null {
  return value ? (PRESET_ICONS[value]?.label ?? null) : null;
}

/** Avatar pengguna: foto Supabase Storage, karakter preset (F17.2), atau inisial nama. */
export function UserAvatar({ name, src, preset, size = "default", className }: {
  name: string;
  src: string | null;
  preset?: string | null;
  size?: "sm" | "default" | "lg";
  className?: string;
}) {
  const character = !src && preset ? PRESET_ICONS[preset] : undefined;
  const Icon = character?.icon;
  return (
    <Avatar size={size} className={className}>
      {src ? <AvatarImage src={src} alt="" /> : null}
      {Icon ? (
        <AvatarFallback className={character?.className} aria-label={`Karakter ${character?.label}`}>
          <Icon className="size-[60%]" strokeWidth={1.75} aria-hidden />
        </AvatarFallback>
      ) : (
        <AvatarFallback className="bg-primary/10 font-medium text-primary" aria-hidden>
          {initials(name)}
        </AvatarFallback>
      )}
    </Avatar>
  );
}
