import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Rute aplikasi terautentikasi dan endpoint internal tidak boleh dirayapi. */
const DISALLOW = [
  "/api/",
  "/auth/",
  "/admin/",
  "/dashboard",
  "/hari-ini",
  "/skor",
  "/siklus",
  "/rencana/",
  "/mulai",
  "/partner",
  "/persetujuan",
  "/impor",
  "/cetak",
  "/kalender",
  "/dompet",
  "/profil",
  "/paket",
  "/tiket",
  "/notifikasi",
  "/pengaturan/",
  "/laporan/",
];

/** Mesin pencari dan crawler AI yang diizinkan membaca halaman publik. */
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Amazonbot",
  "CCBot",
  "Bytespider",
  "Meta-ExternalAgent",
  "cohere-ai",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOW },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: DISALLOW },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
