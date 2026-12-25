import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/auth/", "/admin/", "/dashboard", "/hari-ini", "/skor", "/siklus", "/rencana/", "/partner", "/dompet", "/profil", "/paket", "/tiket", "/notifikasi", "/pengaturan/", "/kalender", "/laporan/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
