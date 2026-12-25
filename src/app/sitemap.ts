import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Hanya halaman publik; rute aplikasi terautentikasi tidak diindeks. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: `${SITE_URL}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/register`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/login`, lastModified, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE_URL}/lupa-password`, lastModified, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/offline`, lastModified, changeFrequency: "yearly", priority: 0.1 },
  ];
}
