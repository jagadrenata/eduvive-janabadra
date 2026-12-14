import { Logo } from "@/components/common";
import { getProfile, requireUser } from "@/lib/data";
import { logout } from "../(auth)/actions";
import { AppNav, MobileNav } from "./nav";

// Membaca sesi per permintaan; boleh menunggu server (Cache Components).
export const instant = false;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { email, isAdmin } = await requireUser();
  const profile = await getProfile();
  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden border-r bg-card lg:flex lg:flex-col lg:gap-6 lg:px-3 lg:py-5">
        <Logo href="/dashboard" className="px-2" />
        <AppNav isAdmin={isAdmin} />
        <div className="mt-auto grid gap-2 border-t px-2 pt-4 text-sm">
          <p className="truncate font-medium">{profile.full_name || email}</p>
          <form action={logout}>
            <button type="submit" className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Keluar
            </button>
          </form>
        </div>
      </aside>
      <div className="flex min-h-svh flex-col">
        <header className="flex items-center justify-between border-b bg-card px-4 py-3 lg:hidden">
          <Logo href="/dashboard" />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-10 lg:pt-8">{children}</main>
      </div>
      <MobileNav />
    </div>
  );
}
