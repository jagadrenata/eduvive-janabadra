import { Logo } from "@/components/common";
import { MorningCheckin } from "@/components/morning-checkin";
import { AppFooter } from "@/components/site-chrome";
import { UserMenu } from "@/components/user-menu";
import { getProfile, requireUser } from "@/lib/data";
import { getPreferencesOptional } from "@/lib/preferences";
import { AppNav, MobileNav } from "./nav";

// Membaca sesi per permintaan; boleh menunggu server (Cache Components).
export const instant = false;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { email, isAdmin } = await requireUser();
  const [profile, preferences] = await Promise.all([getProfile(), getPreferencesOptional()]);
  const user = { name: profile.full_name || email, email, avatarUrl: profile.avatar_url, avatarPreset: preferences.avatar };
  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[15rem_1fr]">
      <MorningCheckin timezone={profile.timezone} />
      {/* Sidebar menempel di viewport; isinya bisa digulir sendiri bila tinggi layar kurang. */}
      <aside className="hidden border-r bg-card lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:px-3 lg:py-5">
        <Logo href="/dashboard" className="px-2" />
        <AppNav isAdmin={isAdmin} />
        <div className="mt-auto border-t pt-3">
          <UserMenu user={user} variant="sidebar" />
        </div>
      </aside>
      <div className="flex min-h-svh flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-card/95 px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
          <Logo href="/dashboard" />
          <UserMenu user={user} />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-10 pt-6 sm:px-6 lg:pt-8">{children}</main>
        <AppFooter />
      </div>
      <MobileNav />
    </div>
  );
}
