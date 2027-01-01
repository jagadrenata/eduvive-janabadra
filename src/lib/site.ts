/** Identitas dan URL publik situs untuk metadata, sitemap, dan JSON-LD. */
export const SITE_NAME = "Eduvive";
export const SITE_DESCRIPTION = "Susun visi, target, dan taktik 12 minggu, lalu ukur eksekusimu setiap minggu dengan metode The 12 Week Year.";
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://eduvive.app").replace(/\/+$/, "");
export const SITE_LOCALE = "id_ID";
export const SITE_LANGUAGE = "id";
export const SITE_ORGANIZATION = "DigiKarta";
export const SITE_EMAIL = "halo@digikarta.id";
export const SITE_ADDRESS = {
  streetAddress: "Cibukan, Sumberadi, Mlati",
  addressLocality: "Sleman",
  addressRegion: "Daerah Istimewa Yogyakarta",
  addressCountry: "ID",
} as const;
export const SITE_KEYWORDS = [
  "Eduvive",
  "The 12 Week Year",
  "target 12 minggu",
  "perencanaan target tahunan",
  "manajemen waktu pelajar",
  "aplikasi produktivitas Indonesia",
  "tracker kebiasaan harian",
  "akuntabilitas partner",
  "skor eksekusi mingguan",
];
