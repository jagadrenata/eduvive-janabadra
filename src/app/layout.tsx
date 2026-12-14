import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TAGLINE } from "@/lib/constants";
import "./globals.css";

// Hampir semua halaman bergantung pada sesi dan data per pengguna, jadi boleh menunggu server (Cache Components).
export const instant = false;

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: `Eduvive — ${TAGLINE}`, template: "%s · Eduvive" },
  description: `${TAGLINE} Susun visi, target, dan taktik 12 minggu, lalu ukur eksekusimu setiap minggu dengan metode The 12 Week Year.`,
  applicationName: "Eduvive",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
