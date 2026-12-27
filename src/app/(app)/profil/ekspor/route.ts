import { NextResponse } from "next/server";
import { decryptOpt } from "@/lib/crypto";
import { requireUser } from "@/lib/data";

/** Ekspor seluruh data pengguna dalam bentuk terdekripsi (PRD F13.8). */
const ENCRYPTED: Record<string, string[]> = {
  cycles: [
    "accountability_actions",
    "partner_name",
    "partner_email",
    "commitment_name",
    "vision_free_text",
    "meeting_schedule",
    "meeting_link",
  ],
  visions: ["long_term_text", "twelve_week_text"],
  vision_nodes: ["text"],
  vision_links: ["label"],
  ownership_answers: ["answer"],
  goals: ["title", "why_important", "what_changes"],
  tactics: ["title", "evidence_question"],
  tactic_logs: ["note"],
  tactic_subtasks: ["title"],
  tactic_files: ["file_name", "answer"],
  tactic_approvals: ["note", "review_note"],
  daily_notes: ["note"],
  weekly_reviews: ["intentions", "successful_techniques", "encouragement"],
  tickets: ["subject"],
  ticket_messages: ["body"],
  partner_messages: ["body"],
  partner_reminders: ["note"],
  ppm_groups: ["name", "description"],
  ppm_meetings: ["meet_link", "note"],
};

// Include newer tables (own rows only via RLS) so "ekspor seluruh data" covers F14–F20.
const TABLES = [
  "profiles",
  "user_preferences",
  "cycles",
  "visions",
  "vision_nodes",
  "vision_links",
  "ownership_answers",
  "goals",
  "metric_history",
  "tactics",
  "tactic_logs",
  "tactic_subtasks",
  "tactic_subtask_logs",
  "tactic_files",
  "tactic_activities",
  "tactic_approvals",
  "daily_notes",
  "weekly_reviews",
  "vision_views",
  "checkins",
  "share_links",
  "tickets",
  "ticket_messages",
  "user_packages",
  "package_payments",
  "ev_coin_wallets",
  "ev_coin_ledger",
  "ev_coin_withdrawals",
  "partner_connections",
  "partner_sharing",
  "partner_messages",
  "partner_reminders",
  "partner_streaks",
  "ppm_groups",
  "ppm_group_members",
  "ppm_meetings",
  "ppm_attendance",
  "notifications",
  "push_tokens",
];

export async function GET() {
  const { supabase, email } = await requireUser();
  const result: Record<string, unknown> = { exported_at: new Date().toISOString(), email };

  for (const table of TABLES) {
    const { data } = await supabase.from(table).select("*");
    const columns = ENCRYPTED[table] ?? [];
    result[table] = (data ?? []).map((row: Record<string, unknown>) => {
      const copy = { ...row };
      for (const c of columns) copy[c] = decryptOpt(copy[c] as string | null);
      return copy;
    });
  }

  return new NextResponse(JSON.stringify(result, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="eduvive-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
