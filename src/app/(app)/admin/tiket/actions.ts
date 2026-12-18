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
