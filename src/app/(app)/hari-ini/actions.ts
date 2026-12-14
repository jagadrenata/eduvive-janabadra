"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encryptOpt } from "@/lib/crypto";
import { getProfile, requireActiveCycle, requireUser } from "@/lib/data";
import { editableDates } from "@/lib/progress";
import { todayIn } from "@/lib/schedule";

const logSchema = z.object({
  tactic_id: z.uuid(),
  date: z.iso.date(),
  done: z.boolean().optional(),
  count: z.number().int().min(0).max(99).optional(),
  note: z.string().max(2000).optional(),
});

export type LogResult = { ok: true; done: boolean; count: number } | { ok: false; error: string };

async function assertEditable(date: string) {
  const cycle = await requireActiveCycle();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  if (!editableDates(cycle.start_date, today).includes(date)) {
    throw new Error("Tanggal ini sudah terkunci atau belum tiba.");
  }
  return cycle;
}

export async function setLog(input: z.input<typeof logSchema>): Promise<LogResult> {
  const parsed = logSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Data tidak valid." };
  const { tactic_id, date } = parsed.data;

  try {
    const cycle = await assertEditable(date);
    const { supabase, userId } = await requireUser();
    const { data: tactic } = await supabase
      .from("tactics")
      .select("id, evidence_type, count_target")
      .eq("id", tactic_id)
      .eq("cycle_id", cycle.id)
      .maybeSingle();
    if (!tactic) return { ok: false, error: "Taktik tidak ditemukan." };

    const { data: existing } = await supabase.from("tactic_logs").select("count, note").eq("tactic_id", tactic_id).eq("log_date", date).maybeSingle();
    const count = parsed.data.count ?? existing?.count ?? 0;
    const note = parsed.data.note;

    let done: boolean;
    if (tactic.evidence_type === "count") done = count >= (tactic.count_target ?? 1);
    else if (tactic.evidence_type === "note") done = note !== undefined ? note.trim().length > 0 : Boolean(existing?.note);
    else done = parsed.data.done ?? false;

    const row: Record<string, unknown> = { tactic_id, log_date: date, done, count };
    if (note !== undefined) row.note = encryptOpt(note);
    const { error } = await supabase.from("tactic_logs").upsert(row);
    if (error) return { ok: false, error: "Gagal menyimpan. Coba lagi." };

    await supabase.from("profiles").update({ last_active_at: new Date().toISOString() }).eq("id", userId);
    revalidatePath("/dashboard");
    return { ok: true, done, count };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menyimpan." };
  }
}

export async function saveDailyNote(date: string, note: string): Promise<{ ok: boolean; error?: string }> {
  if (!z.iso.date().safeParse(date).success || note.length > 4000) return { ok: false, error: "Data tidak valid." };
  try {
    const cycle = await assertEditable(date);
    const { supabase } = await requireUser();
    const { error } = await supabase.from("daily_notes").upsert({ cycle_id: cycle.id, note_date: date, note: encryptOpt(note) });
    if (error) return { ok: false, error: "Catatan gagal disimpan." };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Catatan gagal disimpan." };
  }
}
