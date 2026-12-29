"use server";

import { revalidatePath } from "next/cache";
import { encrypt } from "@/lib/crypto";
import { loadPlan, requireUser, type Supabase } from "@/lib/data";
import {
  buildProgressImportTactics,
  parseProgressImport,
  parseProgressImportForm,
  type ProgressImportRequest,
  type ProgressImportTactic,
} from "@/lib/progress-import";
import { addDays, todayIn, WEEKS } from "@/lib/schedule";
import { materializeTacticPeriods } from "@/lib/tactic-period-server";

export type ImportProgressResult =
  | { ok: true; message: string; redirectTo: string }
  | { ok: false; error: string };

type CycleRow = { id: string; status: "draft" | "active"; start_date: string | null; wizard_step: number };

const PLAN_HINT = "Susun visi, target, dan taktik terlebih dahulu di Dashboard atau halaman Rencana.";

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
 * Impor siklus yang sudah berjalan: hanya tanggal mulai/identitas siklus dan
 * log progres. Visi, target, dan taktik dibaca dari rencana draf yang sudah
 * disusun di Dashboard/Rencana; log disimpan sebelum siklus aktif agar tidak
 * memicu reward lampau, lalu siklus diaktifkan dengan tanggal mulai historis.
 */
export async function importProgress(request: ProgressImportRequest): Promise<ImportProgressResult> {
  if (!request || typeof request !== "object") {
    return { ok: false, error: "Data impor tidak valid." };
  }
  if (request.mode === "text") {
    if (typeof request.text !== "string" || request.text.length > 300_000) {
      return { ok: false, error: "Teks impor tidak valid atau terlalu panjang." };
    }
  } else if (request.mode === "form") {
    if (!Array.isArray(request.rows)) return { ok: false, error: "Daftar progres tidak valid." };
  } else {
    return { ok: false, error: "Mode impor tidak dikenal." };
  }

  const { supabase, userId } = await requireUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, timezone")
    .eq("id", userId)
    .maybeSingle<{ full_name: string | null; timezone: string | null }>();
  const timezone = profile?.timezone ?? "Asia/Jakarta";
  const today = todayIn(timezone);

  const { data: cycles, error: cycleQueryError } = await supabase
    .from("cycles")
    .select("id, status, start_date, wizard_step")
    .in("status", ["active", "draft"])
    .returns<CycleRow[]>();
  if (cycleQueryError) return { ok: false, error: "Data siklus gagal dibaca. Coba lagi." };
  if ((cycles ?? []).some((cycle) => cycle.status === "active")) {
    return { ok: false, error: "Kamu masih punya siklus aktif. Impor progres hanya untuk siklus baru sebelum ada siklus aktif." };
  }

  const cycle = (cycles ?? []).find((item) => item.status === "draft");
  if (!cycle) {
    return { ok: false, error: `Belum ada rencana draf untuk diimpor. ${PLAN_HINT}` };
  }

  const plan = await loadPlan(supabase, cycle.id);
  if (!plan.goals.length || !plan.tactics.length) {
    return { ok: false, error: `Rencana belum punya target dan taktik. ${PLAN_HINT}` };
  }

  const codedTactics = buildProgressImportTactics(plan.goals, plan.tactics);
  const tacticOptions: ProgressImportTactic[] = codedTactics.map((tactic) => ({
    code: tactic.code,
    title: tactic.title,
    schedule_type: tactic.schedule_type,
    weekdays: tactic.weekdays,
    due_week: tactic.due_week,
    period_start_week: tactic.period_start_week,
    period_end_week: tactic.period_end_week,
    active_from: tactic.active_from,
    active_until: tactic.active_until,
    evidence_type: tactic.evidence_type,
    count_target: tactic.count_target,
  }));

  const parsed =
    request.mode === "text"
      ? parseProgressImport(request.text, { tactics: tacticOptions, today })
      : parseProgressImportForm(
          {
            startDate: request.startDate,
            commitmentName: request.commitmentName,
            accountabilityActions: request.accountabilityActions,
            rows: request.rows,
          },
          { tactics: tacticOptions, today },
        );
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const earliest = addDays(today, -(WEEKS * 7 - 1));
  const startDate = parsed.cycle.startDate;
  if (startDate > today) {
    return { ok: false, error: "Tanggal mulai impor tidak boleh di masa depan. Impor dipakai untuk siklus yang sudah berjalan." };
  }
  if (startDate < earliest) {
    return { ok: false, error: "Tanggal mulai impor paling lama 12 minggu lalu karena siklus Eduvive berlangsung 12 minggu." };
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

  const tacticByCode = new Map(codedTactics.map((tactic) => [tactic.code.toUpperCase(), tactic]));
  await clearLogsForTactics(supabase, plan.tactics.map((tactic) => tactic.id));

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
    if (!tactic) return { ok: false, error: `Baris ${entry.lineNo}: taktik ${entry.tacticCode} tidak ditemukan di rencana.` };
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
    message: `Impor selesai: ${logRows.size} catatan progres sejak ${startDate} untuk rencana yang sudah ada.`,
    redirectTo: "/paket?impor=1",
  };
}

async function clearLogsForTactics(supabase: Supabase, tacticIds: string[]): Promise<void> {
  if (!tacticIds.length) return;
  await supabase.from("tactic_logs").delete().in("tactic_id", tacticIds);
}
