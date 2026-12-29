"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encrypt } from "@/lib/crypto";
import { requireUser } from "@/lib/data";

export type AdminTicketActionState = { ok?: boolean; error?: string; message?: string };

const replySchema = z.object({
  ticketId: z.uuid("Tiket tidak valid."),
  body: z.string().trim().min(1, "Tulis balasan terlebih dahulu.").max(4000, "Balasan terlalu panjang."),
});

/** Balasan admin untuk tiket bantuan. Isi dienkripsi sebelum disimpan lewat RPC admin. */
export async function adminReplyTicket(input: { ticketId: string; body: string }): Promise<AdminTicketActionState> {
  const { supabase, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };
  const parsed = replySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { error } = await supabase.rpc("admin_reply_ticket", {
    p_ticket: parsed.data.ticketId,
    p_body: encrypt(parsed.data.body),
  });
  if (error) return { error: (error.message || "").trim() || "Balasan gagal dikirim. Coba lagi." };

  revalidatePath("/admin/tiket");
  revalidatePath(`/admin/tiket/${parsed.data.ticketId}`);
  revalidatePath("/tiket");
  revalidatePath(`/tiket/${parsed.data.ticketId}`);
  return { ok: true, message: "Balasan admin terkirim." };
}

const planChangeSchema = z.object({
  ticketId: z.uuid("Tiket tidak valid."),
  approve: z.boolean(),
  reason: z.string().trim().max(500, "Alasan maksimal 500 karakter.").optional().default(""),
});

/** Admin menyetujui/menolak permintaan perubahan rencana yang terkait tiket. */
export async function adminReviewTicketPlanChange(input: z.input<typeof planChangeSchema>): Promise<AdminTicketActionState> {
  const { supabase, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };
  const parsed = planChangeSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!parsed.data.approve && parsed.data.reason.length < 3) return { error: "Tulis alasan penolakan minimal 3 karakter." };

  const { data, error } = await supabase.rpc("admin_review_ticket_plan_change", {
    p_ticket: parsed.data.ticketId,
    p_approve: parsed.data.approve,
    p_reason: parsed.data.reason || null,
  });
  if (error) {
    if (error.code === "PGRST202") return { error: "Fitur persetujuan perubahan rencana belum tersedia. Jalankan migrasi terbaru di Supabase." };
    return { error: (error.message || "").trim() || "Permintaan perubahan rencana gagal ditinjau." };
  }

  revalidatePath("/admin/tiket");
  revalidatePath(`/admin/tiket/${parsed.data.ticketId}`);
  revalidatePath("/tiket");
  revalidatePath(`/tiket/${parsed.data.ticketId}`);
  revalidatePath("/rencana/target");
  revalidatePath("/dashboard");
  const result = (data ?? {}) as { status?: string };
  return {
    ok: true,
    message:
      result.status === "approved"
        ? "Permintaan disetujui. Pengguna bisa mengedit rencana selama 24 jam dan sudah diberi notifikasi."
        : "Permintaan ditolak dan pengguna sudah diberi notifikasi.",
  };
}

/** Admin mengonfirmasi/menolak permintaan perubahan progres tanpa membaca isi progres. */
export async function adminReviewTicketProgressChange(input: z.input<typeof planChangeSchema>): Promise<AdminTicketActionState> {
  const { supabase, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };
  const parsed = planChangeSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!parsed.data.approve && parsed.data.reason.length < 3) return { error: "Tulis alasan penolakan minimal 3 karakter." };

  const { data, error } = await supabase.rpc("admin_review_ticket_progress_change", {
    p_ticket: parsed.data.ticketId,
    p_approve: parsed.data.approve,
    p_reason: parsed.data.reason || null,
  });
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883") {
      return { error: "Fitur konfirmasi perubahan progres belum tersedia. Jalankan migrasi terbaru di Supabase." };
    }
    return { error: (error.message || "").trim() || "Permintaan perubahan progres gagal ditinjau." };
  }

  revalidatePath("/admin/tiket");
  revalidatePath(`/admin/tiket/${parsed.data.ticketId}`);
  revalidatePath("/tiket");
  revalidatePath(`/tiket/${parsed.data.ticketId}`);
  revalidatePath("/hari-ini");
  revalidatePath("/dashboard");
  revalidatePath("/skor");
  const result = (data ?? {}) as { status?: string };
  return {
    ok: true,
    message:
      result.status === "approved"
        ? "Permintaan dikonfirmasi. Kunci edit progres dibuka 24 jam untuk pengguna dan notifikasi sudah dikirim."
        : "Permintaan ditolak dan pengguna sudah diberi notifikasi.",
  };
}
