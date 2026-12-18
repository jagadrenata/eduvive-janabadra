import { Logo } from "@/components/common";
import { DailyModal, type DailyModalData } from "@/components/daily-modal";
import { AppFooter } from "@/components/site-chrome";
import { UserMenu } from "@/components/user-menu";
import { getCurrentCycle, getProfile, loadLogs, loadPlan, requireUser } from "@/lib/data";
import { getPreferencesOptional } from "@/lib/preferences";
import { addDays, formatDate, itemsForDate, todayIn, WEEKS } from "@/lib/schedule";
import { loadCheckins } from "@/lib/wallet";
import { AppNav, MobileNav } from "./nav";

// Membaca sesi per permintaan; boleh menunggu server (Cache Components).
export const instant = false;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { supabase, userId, email, isAdmin } = await requireUser();
  const [profile, preferences, cycle] = await Promise.all([getProfile(), getPreferencesOptional(), getCurrentCycle()]);
  const user = { name: profile.full_name || email, email, avatarUrl: profile.avatar_url, avatarPreset: preferences.avatar };

  let daily: DailyModalData | null = null;
  if (cycle?.status === "active" && cycle.start_date) {
    const today = todayIn(profile.timezone);
    const start = cycle.start_date;
    const inCycle = today >= start && today < addDays(start, WEEKS * 7);
    if (inCycle) {
      const [plan, checkinLevels] = await Promise.all([
        loadPlan(supabase, cycle.id),
        loadCheckins(supabase, userId, today, today),
      ]);
      const logs = await loadLogs(supabase, plan.tactics.map((t) => t.id));
      const goalTitle = new Map(plan.goals.map((g) => [g.id, g.title]));
      const goalOrder = new Map(plan.goals.map((g, i) => [g.id, i]));
      const tactics = itemsForDate(plan.tactics, logs, start, today)
        .sort((a, b) => (goalOrder.get(a.goal_id) ?? 0) - (goalOrder.get(b.goal_id) ?? 0) || a.sort_order - b.sort_order)
        .map((t) => ({ id: t.id, title: t.title, goal: goalTitle.get(t.goal_id) ?? "Target" }));
      daily = {
        userId,
        today,
        dateLabel: formatDate(today, true),
        level: checkinLevels.get(today) ?? 0,
        visions: plan.visions.map((v) => ({ id: v.id, area: v.area, twelveWeek: v.twelve_week_text })),
        tactics,
      };
    }
  }

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[15rem_1fr]">
      {daily ? <DailyModal data={daily} /> : null}
      {/* Sidebar menempel di viewport; isinya bisa digulir sendiri bila tinggi layar kurang. */}
      <aside className="hidden border-r bg-card lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:px-3 lg:py-5">
        <Logo href="/dashboard" className="px-2" />
        <AppNav isAdmin={isAdmin} />
        <div className="mt-auto border-t pt-3">
          <UserMenu user={user} variant="sidebar" />
        </div>
      </aside>
      <div className="flex min-h-svh flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b bg-card/95 px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
          <Logo href="/dashboard" />
          <UserMenu user={user} />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-10 pt-6 sm:px-6 lg:pt-8">{children}</main>
        <AppFooter />
      </div>
      <MobileNav isAdmin={isAdmin} />
    </div>
  );
}
