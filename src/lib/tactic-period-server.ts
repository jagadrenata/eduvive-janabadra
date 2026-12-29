import "server-only";
import type { Supabase } from "@/lib/data";
import { periodDateRange } from "@/lib/schedule";

/**
 * Isi tanggal efektif active_from/active_until dari pilihan minggu periode taktik
 * setelah tanggal mulai siklus ditetapkan. Taktik yang periodenya sudah tercatat
 * diselaraskan agar jadwal hari ini, skor, dan base coin memakai rentang minggu
 * yang dipilih pengguna.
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
          row.period_end_week !== null,
      )
      .map((row) => {
        const dates = periodDateRange(startDate, row.period_start_week!, row.period_end_week!);
        if (row.active_from === dates.start && row.active_until === dates.end) return Promise.resolve();
        return supabase
          .from("tactics")
          .update({ active_from: dates.start, active_until: dates.end })
          .eq("id", row.id)
          .eq("cycle_id", cycleId);
      }),
  );
}
