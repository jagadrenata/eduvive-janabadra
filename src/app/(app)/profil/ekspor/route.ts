import { NextResponse } from "next/server";
import { decryptOpt } from "@/lib/crypto";
import { requireUser } from "@/lib/data";

/** Ekspor seluruh data pengguna dalam bentuk terdekripsi (PRD F13.8). */
const ENCRYPTED: Record<string, string[]> = {
  cycles: ["accountability_actions", "partner_name", "partner_email", "commitment_name"],
  visions: ["long_term_text", "twelve_week_text"],
  ownership_answers: ["answer"],
  goals: ["title", "why_important", "what_changes"],
  tactics: ["title"],
  tactic_logs: ["note"],
  daily_notes: ["note"],
  weekly_reviews: ["intentions", "successful_techniques", "encouragement"],
};

const TABLES = ["profiles", "cycles", "visions", "ownership_answers", "goals", "tactics", "tactic_logs", "daily_notes", "weekly_reviews", "vision_views", "share_links"];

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
