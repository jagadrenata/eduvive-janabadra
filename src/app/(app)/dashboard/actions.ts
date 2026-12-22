"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encryptOpt } from "@/lib/crypto";
import { getActiveCycle, requireUser } from "@/lib/data";

const schema = z.object({
  schedule: z.string().trim().max(1000, "Catatan jadwal terlalu panjang (maksimal 1000 karakter)."),
  link: z
    .string()
    .trim()
    .max(500, "Tautan terlalu panjang.")
    .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Tautan harus berupa URL lengkap yang diawali http:// atau https://."),
});

export type MeetingActionState = { ok?: boolean; error?: string; message?: string };

/** Simpan catatan jadwal dan tautan pertemuan pertanggungjawaban opsional (PRD F16.8). Kolom `[enc]`. */
export async function saveMeetingNote(_: MeetingActionState, formData: FormData): Promise<MeetingActionState> {
  const parsed = schema.safeParse({
    schedule: formData.get("meeting_schedule") ?? "",
    link: formData.get("meeting_link") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const cycle = await getActiveCycle();
  if (!cycle) return { error: "Siklus belum aktif. Selesaikan onboarding dan tentukan tanggal mulai terlebih dahulu." };
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("cycles")
    .update({
      meeting_schedule: encryptOpt(parsed.data.schedule),
      meeting_link: encryptOpt(parsed.data.link),
    })
    .eq("id", cycle.id);
  if (error) {
    return {
      error:
        error.code === "42703" || error.code === "PGRST204"
          ? "Kolom pertemuan belum ada. Jalankan migrasi commitment di Supabase."
          : "Catatan pertemuan gagal disimpan. Coba lagi.",
    };
  }
  revalidatePath("/dashboard");
  return { ok: true, message: "Jadwal pertemuan tersimpan." };
}
