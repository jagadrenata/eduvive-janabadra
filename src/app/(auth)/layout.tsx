import { Logo } from "@/components/common";

// Membaca sesi per permintaan; boleh menunggu server (Cache Components).
export const instant = false;

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-8 px-4 py-12">
      <Logo />
      <div className="w-full max-w-sm rounded-xl border bg-card p-6">{children}</div>
    </main>
  );
}
