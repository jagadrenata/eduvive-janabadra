import { Logo } from "@/components/common";
import { DailyModal, type DailyModalData } from "@/components/daily-modal";
import { NotificationBell } from "@/components/notification-bell";
import { PushRegistration } from "@/components/push-registration";
import { AppFooter } from "@/components/site-chrome";
import { ServiceWorkerUser } from "@/components/sw-user";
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
  const [profile, preferences, cycle, unreadRes] = await Promise.all([
    getProfile(),
    getPreferencesOptional(),
    getCurrentCycle(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
  ]);
  const unread = unreadRes.error ? 0 : (unreadRes.count ?? 0);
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
      const level = checkinLevels.get(today) ?? 0;
      // Tampilkan modal selama kotak hijau hari ini belum di-OK.
      if (level === 0) {
        daily = {
          userId,
          today,
          dateLabel: formatDate(today, true),
          level,
          visions: plan.visions.map((v) => ({ id: v.id, area: v.area, twelveWeek: v.twelve_week_text })),
          tactics,
        };
      }
    }
  }

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <a
        href="#konten"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Lewati ke konten
      </a>
      {daily ? <DailyModal data={daily} /> : null}
      <ServiceWorkerUser userId={userId} />
      <PushRegistration />
      {/* Sidebar menempel di viewport; isinya bisa digulir sendiri bila tinggi layar kurang. */}
      <aside className="hidden border-r border-sidebar-border bg-sidebar lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:px-3.5 lg:py-5">
        <Logo href="/dashboard" className="px-2.5 pt-1" />
        <AppNav isAdmin={isAdmin} />
        <div className="mt-auto flex items-center gap-1 border-t border-sidebar-border pt-3">
          <div className="min-w-0 flex-1">
            <UserMenu user={user} variant="sidebar" />
          </div>
          <NotificationBell initialUnread={unread} userId={userId} />
        </div>
      </aside>
      <div className="flex min-h-svh flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-border/70 bg-background/85 px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 lg:hidden">
          <Logo href="/dashboard" />
          <div className="flex items-center gap-1">
            <NotificationBell initialUnread={unread} userId={userId} />
            <UserMenu user={user} />
          </div>
        </header>
        <main id="konten" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-12 sm:px-6 sm:pt-7 lg:px-10 lg:pt-9 lg:pb-16">
          <div className="animate-rise">{children}</div>
        </main>
        <AppFooter />
      </div>
      <MobileNav isAdmin={isAdmin} />
    </div>
  );
}
