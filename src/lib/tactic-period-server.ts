import "server-only";
import type { Supabase } from "@/lib/data";
import { periodDateRange } from "@/lib/schedule";

/**
 * Isi tanggal efektif active_from/active_until dari pilihan minggu periode taktik
 * setelah tanggal mulai siklus ditetapkan. Taktik yang sudah punya tanggal aktif
 * (mis. versi lama atau hasil impor) tidak ditimpa.
 */
export async function materializeTacticPeriods(supabase: Supabase, cycleId: string, startDate: string): Promise<void> {
  const { data, error } = await supabase
    .from("tactics")
    .select("id, schedule_type, period_start_week, period_end_week, active_from, active_until")
    .eq("cycle_id", cycleId);
  if (error || !data) return;

  const rows = data as {
    id: string;
    schedule_type: string;
    period_start_week: number | null;
    period_end_week: number | null;
    active_from: string | null;
    active_until: string | null;
  }[];

  await Promise.all(
    rows
      .filter(
        (row) =>
          row.schedule_type !== "due_week" &&
          row.period_start_week !== null &&
          row.period_end_week !== null &&
          !row.active_from &&
          !row.active_until,
      )
      .map((row) => {
        const dates = periodDateRange(startDate, row.period_start_week!, row.period_end_week!);
        return supabase
          .from("tactics")
          .update({ active_from: dates.start, active_until: dates.end })
          .eq("id", row.id)
          .eq("cycle_id", cycleId);
      }),
  );
}
