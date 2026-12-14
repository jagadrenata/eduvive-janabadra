"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/data";
import type { ActionState } from "@/components/common";

const schema = z.object({
  action: z.enum(["ban", "unban", "delete"]),
  user_id: z.uuid(),
  email: z.string().max(320),
  reason: z.string().trim().min(3, "Tulis alasan minimal 3 karakter.").max(500),
});

/** Aksi akun oleh admin (PRD F12.4). Setiap aksi wajib beralasan dan tercatat di audit log. */
export async function adminAccountAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase, userId, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { action, user_id, email, reason } = parsed.data;
  if (user_id === userId) return { error: "Admin tidak bisa menjalankan aksi ini pada akunnya sendiri." };

  const admin = createAdminClient();
  const { error } =
    action === "delete"
      ? await admin.auth.admin.deleteUser(user_id)
      : await admin.auth.admin.updateUserById(user_id, { ban_duration: action === "ban" ? "876000h" : "none" });
  if (error) return { error: "Aksi gagal dijalankan di Supabase Auth." };

  // Ditulis dengan klien admin yang login: RLS memastikan hanya admin yang bisa menulis audit.
  const { error: auditError } = await supabase.from("admin_audit_logs").insert({ action, target_user_id: user_id, target_email: email, reason });
  if (auditError) return { error: "Aksi berhasil, tetapi audit log gagal ditulis. Laporkan ke tim teknis." };

  revalidatePath("/admin", "layout");
  const label = { ban: "dinonaktifkan", unban: "diaktifkan kembali", delete: "dihapus" }[action];
  return { ok: true, message: `Akun ${email} ${label}.` };
}
