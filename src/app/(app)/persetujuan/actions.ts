"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encryptOpt } from "@/lib/crypto";
import { requireUser } from "@/lib/data";

export type DecideApprovalResult =
  | { ok: true; status: "approved" | "rejected" }
  | { ok: false; error: string };

const decideSchema = z.object({
  approval_id: z.uuid(),
  approve: z.boolean(),
  note: z.string().max(1000).optional(),
});

/** Verifikator menyetujui atau menolak pengajuan penyelesaian taktik. */
export async function decideApproval(input: z.input<typeof decideSchema>): Promise<DecideApprovalResult> {
  const parsed = decideSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Data keputusan tidak valid." };
  const { approval_id, approve } = parsed.data;
  const note = parsed.data.note?.trim() ?? "";
  if (!approve && !note) return { ok: false, error: "Tulis alasan penolakan terlebih dahulu." };

  try {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.rpc("decide_tactic_approval", {
      p_approval: approval_id,
      p_approve: approve,
      p_note: note ? encryptOpt(note) : null,
    });
    if (error) {
      if (error.code === "PGRST202" || error.code === "42883") {
        return { ok: false, error: "Fitur persetujuan belum aktif di database. Jalankan migrasi terbaru di Supabase." };
      }
      return { ok: false, error: error.message || "Keputusan gagal disimpan. Coba lagi." };
    }
    revalidatePath("/persetujuan");
    revalidatePath("/hari-ini");
    revalidatePath("/dashboard");
    revalidatePath("/dompet");
    const status = (data as { status?: string } | null)?.status === "approved" ? "approved" : "rejected";
    return { ok: true, status };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Keputusan gagal disimpan. Coba lagi." };
  }
}
