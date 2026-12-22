import type { Metadata } from "next";
import Link from "next/link";
import { Lock, Users } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { decryptOpt } from "@/lib/crypto";
import { getProfile, requireUser } from "@/lib/data";
import { loadUserPackage } from "@/lib/package-data";
import { addDays, isoWeekday, todayIn } from "@/lib/schedule";
import { PartnerWorkspace, type PartnerConnectionView, type PartnerDailyScore, type PartnerGroupView, type PartnerMeetingView, type PartnerMessageView } from "./partner-client";

export const instant = false;

export const metadata: Metadata = { title: "Partner & PPM" };

type RawReminder = {
  id: string;
  sender_id: string;
  kind: string;
  note: string | null;
  created_at: string;
  acknowledged_at: string | null;
};

type RawConnection = Omit<PartnerConnectionView, "reminders"> & { reminders?: RawReminder[] };
type RawGroup = Omit<PartnerGroupView, "name" | "description"> & { name: string; description: string | null; members?: PartnerGroupView["members"] };

type RawOverview = {
  connections?: RawConnection[];
  groups?: RawGroup[];
};

type RawMeeting = {
  id: string;
  group_id: string;
  day_of_week: number;
  start_time: string;
  duration_minutes: number;
  timezone: string;
  meet_link: string | null;
  note: string | null;
  active: boolean;
  created_at: string;
};

type RawMessage = {
  id: string;
  connection_id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

type DailyScoreRow = {
  partner_id: string;
  score_date: string;
  planned: number;
  completed: number;
  score: number | null;
};

function nextOccurrence(dayOfWeek: number, today: string): string {
  const delta = (dayOfWeek - isoWeekday(today) + 7) % 7;
  return addDays(today, delta);
}

export default async function PartnerPage() {
  const { supabase, userId } = await requireUser();
  const [profile, userPackage] = await Promise.all([getProfile(), loadUserPackage(supabase, userId)]);

  if (!userPackage.partnership) {
    return (
      <div className="grid gap-6">
        <PageHeader title="Partner & PPM" description="Obrolan, streak, pengingat, dan Pertemuan Pertanggungjawaban Mingguan (PPM)." />
        <section className="surface grid gap-3 rounded-2xl p-5" aria-labelledby="partner-terkunci">
          <h2 id="partner-terkunci" className="section-title flex items-center gap-2 text-lg">
            <Lock className="size-4 text-muted-foreground" aria-hidden /> Partnership tersedia di paket Junior dan Senior
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Paketmu saat ini {userPackage.name}. Upgrade ke Junior atau Senior untuk menambah partner, mengobrol realtime, mengirim pengingat,
            membangun streak harian, dan mengatur grup PPM mingguan.
          </p>
          <Button asChild className="w-fit max-sm:w-full">
            <Link href="/paket">Lihat paket Junior dan Senior</Link>
          </Button>
        </section>
      </div>
    );
  }

  const [overviewRes, scoresRes] = await Promise.all([
    supabase.rpc("partner_overview"),
    supabase.rpc("partner_daily_scores", { p_days: 14 }),
  ]);

  if (overviewRes.error) {
    const missing = overviewRes.error.code === "42P01" || overviewRes.error.code === "PGRST205" || overviewRes.error.code === "42883";
    return (
      <div className="grid gap-6">
        <PageHeader title="Partner & PPM" description="Obrolan, skor eksekusi harian, dan Pertemuan Pertanggungjawaban Mingguan." />
        <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm leading-relaxed text-destructive">
          {missing
            ? "Fitur partner belum disiapkan di database. Jalankan migrasi partner_ppm di Supabase terlebih dahulu."
            : "Data partner gagal dimuat. Coba muat ulang halaman ini."}
        </p>
      </div>
    );
  }

  const rawOverview = (overviewRes.data ?? {}) as RawOverview;

  const connections: PartnerConnectionView[] = (rawOverview.connections ?? []).map((c) => ({
    ...c,
    reminders: (c.reminders ?? []).map((r) => ({
      ...r,
      kind: r.kind as PartnerConnectionView["reminders"][number]["kind"],
      note: decryptOpt(r.note),
    })),
  }));

  const groups: PartnerGroupView[] = (rawOverview.groups ?? []).map((g) => ({
    ...g,
    name: decryptOpt(g.name),
    description: decryptOpt(g.description),
    members: g.members ?? [],
  }));

  const acceptedIds = connections.filter((c) => c.status === "accepted").map((c) => c.id);
  const groupIds = groups.map((g) => g.id);

  const [messagesRes, meetingsRes] = await Promise.all([
    acceptedIds.length
      ? supabase
          .from("partner_messages")
          .select("id, connection_id, sender_id, recipient_id, body, read_at, created_at")
          .in("connection_id", acceptedIds)
          .order("created_at", { ascending: false })
          .limit(500)
      : Promise.resolve({ data: [], error: null }),
    groupIds.length
      ? supabase
          .from("ppm_meetings")
          .select("id, group_id, day_of_week, start_time, duration_minutes, timezone, meet_link, note, active, created_at")
          .in("group_id", groupIds)
          .order("day_of_week")
          .order("start_time")
      : Promise.resolve({ data: [], error: null }),
  ]);

  const messages: PartnerMessageView[] = ((messagesRes.data ?? []) as RawMessage[])
    .map((m) => ({ ...m, body: decryptOpt(m.body) }))
    .reverse();

  const rawMeetings = (meetingsRes.data ?? []) as RawMeeting[];
  const meetingIds = rawMeetings.map((m) => m.id);
  const attendanceRes = meetingIds.length
    ? await supabase
        .from("ppm_attendance")
        .select("meeting_id, occurrence_date, user_id, status")
        .in("meeting_id", meetingIds)
    : { data: [], error: null };
  const attendance = (attendanceRes.data ?? []) as { meeting_id: string; occurrence_date: string; user_id: string; status: string }[];

  const groupMemberCount = new Map(groups.map((g) => [g.id, g.members.length]));
  const meetings: PartnerMeetingView[] = rawMeetings.map((m) => {
    const occurrence = nextOccurrence(m.day_of_week, todayIn(m.timezone || profile.timezone));
    const rows = attendance.filter((a) => a.meeting_id === m.id && a.occurrence_date === occurrence);
    return {
      id: m.id,
      group_id: m.group_id,
      day_of_week: m.day_of_week,
      start_time: m.start_time.slice(0, 5),
      duration_minutes: m.duration_minutes,
      timezone: m.timezone,
      meet_link: decryptOpt(m.meet_link),
      note: decryptOpt(m.note),
      created_at: m.created_at,
      occurrence_date: occurrence,
      my_status: (rows.find((r) => r.user_id === userId)?.status as PartnerMeetingView["my_status"]) ?? null,
      present_count: rows.filter((r) => r.status === "hadir").length,
      excused_count: rows.filter((r) => r.status === "izin").length,
      absent_count: rows.filter((r) => r.status === "tidak_hadir").length,
      member_count: groupMemberCount.get(m.group_id) ?? 0,
    };
  });

  const dailyScores: PartnerDailyScore[] = ((scoresRes.data ?? []) as DailyScoreRow[]).map((row) => ({
    partner_id: row.partner_id,
    score_date: row.score_date,
    planned: Number(row.planned) || 0,
    completed: Number(row.completed) || 0,
    score: row.score === null || row.score === undefined ? null : Number(row.score),
  }));

  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Akuntabilitas bersama"
        title="Partner & PPM"
        description="Saling mengingatkan lewat obrolan, pengingat, streak harian, skor eksekusi timbal balik, dan jadwal Pertemuan Pertanggungjawaban Mingguan (PPM)."
      >
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="size-4 text-primary" aria-hidden /> {connections.filter((c) => c.status === "accepted").length} partner terhubung
        </div>
      </PageHeader>

      <PartnerWorkspace
        connections={connections}
        groups={groups}
        messages={messages}
        dailyScores={dailyScores}
        meetings={meetings}
        currentUserId={userId}
        currentUserName={profile.full_name}
      />
    </div>
  );
}
