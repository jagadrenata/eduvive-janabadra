import { SiteFooter, SiteHeader } from "@/components/site-chrome";

// Membaca sesi per permintaan; boleh menunggu server (Cache Components).
export const instant = false;

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="grid flex-1 place-items-center px-4 py-12">
        <div className="w-full max-w-sm rounded-xl border bg-card p-6">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
