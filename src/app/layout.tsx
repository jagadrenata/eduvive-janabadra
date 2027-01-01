import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { cookies } from "next/headers";
import { Plus_Jakarta_Sans } from "next/font/google";
import { PwaManager } from "@/components/pwa";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TAGLINE } from "@/lib/constants";
import { SITE_DESCRIPTION, SITE_EMAIL, SITE_KEYWORDS, SITE_LOCALE, SITE_NAME, SITE_ORGANIZATION, SITE_URL } from "@/lib/site";
import { getPreferencesOptional } from "@/lib/preferences";
import { MODE_COOKIE, ORNAMENT_COOKIE, THEME_COOKIE, parseMode, parseOrnament, parseTheme } from "@/lib/theme";
import "./globals.css";

// Hampir semua halaman bergantung pada sesi dan data per pengguna, jadi boleh menunggu server (Cache Components).
export const instant = false;

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const META_TITLE = `Eduvive — ${TAGLINE}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: META_TITLE, template: "%s · Eduvive" },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_ORGANIZATION, url: SITE_URL }],
  creator: SITE_ORGANIZATION,
  publisher: SITE_ORGANIZATION,
  category: "education",
  alternates: { canonical: "/" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
  formatDetection: { telephone: false, email: false, address: false },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any", type: "image/x-icon" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/logo.svg", sizes: "any", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    url: "/",
    siteName: SITE_NAME,
    title: META_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Eduvive — persingkat target tahunanmu menjadi 12 minggu" }],
  },
  twitter: {
    card: "summary_large_image",
    title: META_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/og-image.png"],
  },
  other: {
    "contact": SITE_EMAIL,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf8" },
    { media: "(prefers-color-scheme: dark)", color: "#141312" },
  ],
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Tema diterapkan dari cookie sebelum render pertama agar tidak berkedip (PRD F17.3).
  const store = await cookies();
  const [storedTheme, storedMode, storedOrnament] = [store.get(THEME_COOKIE)?.value, store.get(MODE_COOKIE)?.value, store.get(ORNAMENT_COOKIE)?.value];
  const prefersCookie = Boolean(storedTheme);
  const preferences = prefersCookie ? null : await getPreferencesOptional();
  const theme = storedTheme ? parseTheme(storedTheme) : (preferences?.theme ?? "merah");
  const mode = storedMode ? parseMode(storedMode) : (preferences?.mode ?? "system");
  const ornament = storedOrnament ? parseOrnament(storedOrnament) : (preferences?.ornament ?? "off");
  return (
    <html
      lang="id"
      data-theme={theme}
      data-mode={mode === "system" ? undefined : mode}
      data-ornament={ornament}
      className={`${jakarta.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        {/* Tangkap ajakan pasang PWA sebelum hidrasi agar tidak hilang. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              'window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__evInstallPrompt=e;window.dispatchEvent(new Event("eduvive:installprompt"));});',
          }}
        />
        <PwaManager />
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster position="top-center" />
        <Analytics />
      </body>
    </html>
  );
}
