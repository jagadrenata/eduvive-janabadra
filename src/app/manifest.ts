import type { MetadataRoute } from "next";
import { cookies } from "next/headers";
import { THEME_COOKIE, THEME_HEX, parseTheme } from "@/lib/theme";

/**
 * Manifest PWA. Warna tema mengikuti preset tampilan pengguna dari cookie
 * (ditulis saat preferensi disimpan di Pengaturan → Tampilan).
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  let theme = parseTheme(undefined);
  try {
    const store = await cookies();
    theme = parseTheme(store.get(THEME_COOKIE)?.value);
  } catch {
    // Tanpa cookie (mis. crawler): pakai tema default merah.
  }
  return {
    name: "Eduvive — Persingkat target tahunanmu menjadi 12 minggu",
    short_name: "Eduvive",
    description: "Susun visi, target, dan taktik 12 minggu lalu ukur eksekusimu setiap minggu.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "id",
    background_color: "#fafafa",
    theme_color: THEME_HEX[theme],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/logo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Hari ini", url: "/hari-ini", description: "Checklist taktik harian" },
      { name: "Dashboard", url: "/dashboard", description: "Ringkasan komitmen" },
      { name: "Cetak", url: "/cetak", description: "Lembar cetak A4" },
    ],
  };
}
