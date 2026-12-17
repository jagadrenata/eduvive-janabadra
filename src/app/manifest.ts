import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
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
    theme_color: "#dc2626",
    icons: [
      { src: "/icons/icon-192.svg", sizes: "192x192", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-512.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-maskable.svg", sizes: "512x512", type: "image/svg+xml", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Hari ini", url: "/hari-ini", description: "Checklist taktik harian" },
      { name: "Dashboard", url: "/dashboard", description: "Ringkasan komitmen" },
      { name: "Cetak", url: "/cetak", description: "Lembar cetak A4" },
    ],
  };
}
