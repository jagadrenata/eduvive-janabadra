"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encryptOpt } from "@/lib/crypto";
import { getProfile, requireActiveCycle, requireUser } from "@/lib/data";
import { editableDates, todayIn } from "@/lib/schedule";
import { localParts, parseClock, zonedToUtcIso } from "@/lib/time";

const logSchema = z.object({
  tactic_id: z.uuid(),
  date: z.iso.date(),
  done: z.boolean().optional(),
  count: z.number().int().min(0).max(99).optional(),
  note: z.string().max(2000).optional(),
  client_id: z.string().trim().min(8).max(80).optional(),
});

/** completedMinutes: jam selesai (menit-dalam-hari, zona waktu pengguna), null bila belum ada. */
export type LogResult = { ok: true; done: boolean; count: number; completedMinutes: number | null } | { ok: false; error: string };

/** Kolom completed_at belum ada di database (migrasi belum dijalankan). */
const missingColumn = (code?: string) => code === "42703" || code === "PGRST204";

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

    const { timezone } = await getProfile();
    type ExistingLog = { count: number; note: string | null; done: boolean; completed_at?: string | null; client_id?: string | null };
    const fullExisting = await supabase
      .from("tactic_logs")
      .select("count, note, done, completed_at, client_id")
      .eq("tactic_id", tactic_id)
      .eq("log_date", date)
      .maybeSingle();
    let existingData: ExistingLog | null = (fullExisting.data as ExistingLog | null) ?? null;
    if (fullExisting.error && missingColumn(fullExisting.error.code)) {
      const fallback = await supabase.from("tactic_logs").select("count, note, done, client_id").eq("tactic_id", tactic_id).eq("log_date", date).maybeSingle();
      existingData = (fallback.data as ExistingLog | null) ?? null;
    }
    // Idempotensi sinkronisasi offline: client_id yang sama sudah diterapkan → kembalikan state sekarang.
    if (parsed.data.client_id && existingData?.client_id === parsed.data.client_id) {
      const at = existingData.completed_at;
      return {
        ok: true,
        done: existingData.done,
        count: existingData.count,
        completedMinutes: at ? localParts(at, timezone).minutes : null,
      };
    }
    const existing = existingData;
    const count = parsed.data.count ?? existing?.count ?? 0;
    const note = parsed.data.note;

    let done: boolean;
    if (tactic.evidence_type === "count") done = count >= (tactic.count_target ?? 1);
    else if (tactic.evidence_type === "note") done = note !== undefined ? note.trim().length > 0 : Boolean(existing?.note);
    else done = parsed.data.done ?? false;

    const row: Record<string, unknown> = { tactic_id, log_date: date, done, count };
    if (note !== undefined) row.note = encryptOpt(note);
    if (parsed.data.client_id) row.client_id = parsed.data.client_id;

    // Jam selesai: dicatat saat berubah menjadi selesai di hari ini; dihapus bila dibatalkan.
    // Untuk hari yang sudah lewat, pengguna mengisinya sendiri lewat setCompletionTime.
    const nowIso = new Date().toISOString();
    let completedMinutes: number | null | undefined;
    if (!done) {
      row.completed_at = null;
      completedMinutes = null;
    } else if (!existing?.done) {
      const isToday = date === todayIn(timezone);
      row.completed_at = isToday ? nowIso : null;
      completedMinutes = isToday ? localParts(nowIso, timezone).minutes : null;
    }

    let { error } = await supabase.from("tactic_logs").upsert(row);
    if (error && missingColumn(error.code) && ("completed_at" in row || "client_id" in row)) {
      delete row.completed_at;
      delete row.client_id;
      completedMinutes = null;
      ({ error } = await supabase.from("tactic_logs").upsert(row));
    }
    if (error && error.code === "23505" && parsed.data.client_id) {
      // Balapan dua kiriman dengan client_id sama: baris sudah tersimpan oleh kiriman lain.
      const { data } = await supabase
        .from("tactic_logs")
        .select("done, count, completed_at")
        .eq("tactic_id", tactic_id)
        .eq("log_date", date)
        .maybeSingle();
      if (data) {
        const at = (data as { completed_at?: string | null }).completed_at;
        return { ok: true, done: Boolean(data.done), count: Number(data.count) || 0, completedMinutes: at ? localParts(at, timezone).minutes : null };
      }
    }
    if (error) return { ok: false, error: "Gagal menyimpan. Coba lagi." };
    if (completedMinutes === undefined) {
      // Tetap selesai (misalnya hitungan bertambah): pertahankan jam yang sudah tercatat.
      const { data } = await supabase.from("tactic_logs").select("completed_at").eq("tactic_id", tactic_id).eq("log_date", date).maybeSingle();
      const at = (data as { completed_at?: string | null } | null)?.completed_at;
      completedMinutes = at ? localParts(at, timezone).minutes : null;
    }

    await supabase.from("profiles").update({ last_active_at: new Date().toISOString() }).eq("id", userId);
    revalidatePath("/dashboard");
    revalidatePath("/hari-ini");
    revalidatePath("/rencana/target");
    revalidatePath("/dompet");
    return { ok: true, done, count, completedMinutes };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menyimpan." };
  }
}

/** Ubah jam selesai sebuah taktik ("HH:MM", zona waktu pengguna), atau hapus dengan null. */
export async function setCompletionTime(tacticId: string, date: string, time: string | null): Promise<{ ok: true; completedMinutes: number | null } | { ok: false; error: string }> {
  if (!z.uuid().safeParse(tacticId).success || !z.iso.date().safeParse(date).success) return { ok: false, error: "Data tidak valid." };
  const minutes = time === null ? null : parseClock(time);
  if (time !== null && minutes === null) return { ok: false, error: "Format jam tidak valid." };
  try {
    const cycle = await assertEditable(date);
    const { supabase } = await requireUser();
    const { timezone } = await getProfile();
    const iso = time === null ? null : zonedToUtcIso(date, time, timezone);
    if (iso && iso > new Date().toISOString()) return { ok: false, error: "Jam selesai tidak boleh di masa depan." };

    const { data: tactic } = await supabase.from("tactics").select("id").eq("id", tacticId).eq("cycle_id", cycle.id).maybeSingle();
    if (!tactic) return { ok: false, error: "Taktik tidak ditemukan." };
    const { data: updated, error } = await supabase
      .from("tactic_logs")
      .update({ completed_at: iso })
      .eq("tactic_id", tacticId)
      .eq("log_date", date)
      .eq("done", true)
      .select("tactic_id");
    if (error) return { ok: false, error: missingColumn(error.code) ? "Fitur jam selesai belum aktif: jalankan migrasi database terbaru." : "Jam gagal disimpan." };
    if (!updated?.length) return { ok: false, error: "Centang taktiknya dulu sebelum mengisi jam selesai." };
    revalidatePath("/dashboard");
    return { ok: true, completedMinutes: minutes };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Jam gagal disimpan." };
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
