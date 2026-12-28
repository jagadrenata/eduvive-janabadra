"use server";

import { revalidatePath } from "next/cache";
import { encrypt } from "@/lib/crypto";
import { requireUser, type Supabase } from "@/lib/data";
import { parseProgressImport } from "@/lib/progress-import";
import { addDays, todayIn, WEEKS } from "@/lib/schedule";
import { saveVisionText } from "@/app/(app)/rencana/visi/actions";
import { savePlanText } from "@/app/(app)/rencana/target/actions";
import { materializeTacticPeriods } from "@/lib/tactic-period-server";

export type ImportProgressResult =
  | { ok: true; message: string; redirectTo: string }
  | { ok: false; error: string };

type CycleRow = { id: string; status: "draft" | "active"; start_date: string | null; wizard_step: number };
type TacticRow = {
  id: string;
  evidence_type: "check" | "count" | "note";
  count_target: number | null;
  completion_method: string;
};

function revalidateImport() {
  revalidatePath("/", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/hari-ini");
  revalidatePath("/skor");
  revalidatePath("/rencana/visi");
  revalidatePath("/rencana/target");
  revalidatePath("/cetak");
  revalidatePath("/paket");
  revalidatePath("/dompet");
}

/**
 * Impor siklus yang sudah berjalan: peta visi, target, taktik, dan log progres.
 * Rencana disusun saat siklus masih draf tanpa start_date agar lolos kunci
 * rencana, log disimpan sebelum siklus aktif agar tidak memicu reward lampau,
 * lalu siklus diaktifkan dengan tanggal mulai historis.
 */
export async function importProgress(raw: string): Promise<ImportProgressResult> {
  if (typeof raw !== "string" || raw.length > 300_000) {
    return { ok: false, error: "Teks impor tidak valid atau terlalu panjang." };
  }

  const { supabase, userId } = await requireUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, timezone")
    .eq("id", userId)
    .maybeSingle<{ full_name: string | null; timezone: string | null }>();
  const timezone = profile?.timezone ?? "Asia/Jakarta";
  const today = todayIn(timezone);
  const parsed = parseProgressImport(raw, today);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const earliest = addDays(today, -(WEEKS * 7 - 1));
  const startDate = parsed.cycle.startDate;
  if (startDate > today) {
    return { ok: false, error: "Tanggal mulai impor tidak boleh di masa depan. Impor dipakai untuk siklus yang sudah berjalan." };
  }
  if (startDate < earliest) {
    return { ok: false, error: "Tanggal mulai impor paling lama 12 minggu lalu karena siklus Eduvive berlangsung 12 minggu." };
  }

  const { data: cycles, error: cycleQueryError } = await supabase
    .from("cycles")
    .select("id, status, start_date, wizard_step")
    .in("status", ["active", "draft"])
    .returns<CycleRow[]>();
  if (cycleQueryError) return { ok: false, error: "Data siklus gagal dibaca. Coba lagi." };
  if ((cycles ?? []).some((cycle) => cycle.status === "active")) {
    return { ok: false, error: "Kamu masih punya siklus aktif. Impor progres hanya untuk siklus baru sebelum ada siklus aktif." };
  }

  let cycle = (cycles ?? []).find((item) => item.status === "draft");
  if (!cycle) {
    const { data: created, error: createError } = await supabase
      .from("cycles")
      .insert({ status: "draft", wizard_step: 1, start_date: null })
      .select("id, status, start_date, wizard_step")
      .single<CycleRow>();
    if (createError || !created) return { ok: false, error: "Draf siklus gagal dibuat. Coba lagi." };
    cycle = created;
  }

  const nowIso = new Date().toISOString();
  const { data: prepared, error: prepareError } = await supabase
    .from("cycles")
    .update({
      status: "draft",
      start_date: null,
      plan_edit_until: null,
      wizard_step: 7,
      commitment_name: encrypt(parsed.cycle.commitmentName || profile?.full_name?.trim() || "Pemilik siklus"),
      accountability_actions: encrypt(parsed.cycle.accountabilityActions || "Mencatat progres dan mengevaluasi target setiap minggu."),
      commitment_signed_at: nowIso,
      rules_read_at: nowIso,
    })
    .eq("id", cycle.id)
    .eq("user_id", userId)
    .eq("status", "draft")
    .select("id")
    .maybeSingle<{ id: string }>();
  if (prepareError || !prepared) return { ok: false, error: "Siklus draf gagal disiapkan untuk impor. Coba lagi." };

  // Simpan peta visi lebih dulu agar kode 12W.xx tersedia untuk target.
  const visionResult = await saveVisionText(parsed.visionText);
  if (!visionResult.ok) return { ok: false, error: visionResult.error };

  // Simpan target dan taktik memakai parser teks yang sama dengan halaman Rencana.
  const planResult = await savePlanText(parsed.planText);
  if (!planResult.ok) return { ok: false, error: planResult.error };

  const { data: tacticRows, error: tacticError } = await supabase
    .from("tactics")
    .select("id, evidence_type, count_target, completion_method")
    .eq("cycle_id", cycle.id)
    .order("sort_order")
    .returns<TacticRow[]>();
  if (tacticError || !tacticRows) return { ok: false, error: "Taktik hasil impor gagal dibaca ulang. Coba lagi." };

  // Urutan taktik hasil savePlanText sama dengan parsed.plan.tactics, termasuk kode asli.
  const tacticByCode = new Map<string, TacticRow>();
  for (let i = 0; i < parsed.plan.tactics.length; i++) {
    const row = tacticRows[i];
    if (!row) return { ok: false, error: `Taktik ${parsed.plan.tactics[i].code} gagal dipetakan setelah impor.` };
    tacticByCode.set(parsed.plan.tactics[i].code.toUpperCase(), row);
  }

  await clearLogsForTactics(supabase, tacticRows.map((row) => row.id));

  const logRows = new Map<
    string,
    {
      tactic_id: string;
      log_date: string;
      done: boolean;
      count: number;
      note: string | null;
      workflow_status: string | null;
    }
  >();

  for (const entry of parsed.progress) {
    const tactic = tacticByCode.get(entry.tacticCode.toUpperCase());
    if (!tactic) return { ok: false, error: `Baris ${entry.lineNo}: taktik ${entry.tacticCode} tidak ditemukan.` };
    for (const date of entry.dates) {
      const count = entry.count ?? (entry.done && tactic.evidence_type === "count" ? (tactic.count_target ?? 1) : 0);
      let workflowStatus: string | null = null;
      if (tactic.completion_method === "status") {
        workflowStatus = entry.done
          ? "DONE"
          : entry.workflowStatus && entry.workflowStatus !== "DONE"
            ? entry.workflowStatus
            : "TODO";
      }
      logRows.set(`${tactic.id}|${date}`, {
        tactic_id: tactic.id,
        log_date: date,
        done: entry.done,
        count,
        note: entry.note ? encrypt(entry.note) : null,
        workflow_status: workflowStatus,
      });
    }
  }

  if (logRows.size) {
    const rows = [...logRows.values()];
    for (let i = 0; i < rows.length; i += 400) {
      const chunk = rows.slice(i, i + 400);
      const { error: insertError } = await supabase.from("tactic_logs").insert(chunk);
      if (insertError) {
        return { ok: false, error: "Sebagian log progres gagal disimpan. Periksa format lalu coba lagi." };
      }
    }
  }

  const { data: activated, error: activateError } = await supabase
    .from("cycles")
    .update({ status: "active", start_date: startDate, wizard_step: 7 })
    .eq("id", cycle.id)
    .eq("user_id", userId)
    .eq("status", "draft")
    .select("id")
    .maybeSingle<{ id: string }>();
  if (activateError || !activated) {
    return { ok: false, error: "Siklus hasil impor gagal diaktifkan. Coba lagi atau muat ulang halaman." };
  }

  await materializeTacticPeriods(supabase, cycle.id, startDate);
  revalidateImport();
  return {
    ok: true,
    message: `Impor selesai: ${planResult.goals} target, ${planResult.tactics} taktik, dan ${logRows.size} catatan progres sejak ${startDate}.`,
    redirectTo: "/paket?impor=1",
  };
}

async function clearLogsForTactics(supabase: Supabase, tacticIds: string[]): Promise<void> {
  if (!tacticIds.length) return;
  await supabase.from("tactic_logs").delete().in("tactic_id", tacticIds);
}
