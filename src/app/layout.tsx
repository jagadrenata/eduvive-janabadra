import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Plus_Jakarta_Sans } from "next/font/google";
import { PwaManager } from "@/components/pwa";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TAGLINE } from "@/lib/constants";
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

export const metadata: Metadata = {
  title: { default: `Eduvive — ${TAGLINE}`, template: "%s · Eduvive" },
  description: `${TAGLINE} Susun visi, target, dan taktik 12 minggu, lalu ukur eksekusimu setiap minggu dengan metode The 12 Week Year.`,
  applicationName: "Eduvive",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Eduvive", statusBarStyle: "default" },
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
        <PwaManager />
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
