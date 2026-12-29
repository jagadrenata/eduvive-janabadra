"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encrypt } from "@/lib/crypto";
import { requireUser } from "@/lib/data";

export type TicketActionResult = { ok?: boolean; error?: string; ticketId?: string; message?: string };

const createSchema = z.object({
  subject: z.string().trim().min(3, "Subjek tiket minimal 3 karakter.").max(200, "Subjek tiket terlalu panjang."),
  priority: z.enum(["rendah", "sedang", "tinggi"], "Pilih prioritas tiket."),
  body: z.string().trim().min(10, "Jelaskan alasan atau kendalamu minimal 10 karakter.").max(4000, "Pesan terlalu panjang."),
  attachmentPath: z.string().trim().max(300).optional().nullable(),
  attachmentName: z.string().trim().max(200).optional().nullable(),
  relatedKind: z.enum(["target", "taktik", "progress"]).optional(),
  relatedId: z.uuid().optional(),
});

const replySchema = z.object({
  ticketId: z.uuid("Tiket tidak valid."),
  body: z.string().trim().min(1, "Tulis balasan terlebih dahulu.").max(4000, "Pesan terlalu panjang."),
  attachmentPath: z.string().trim().max(300).optional().nullable(),
  attachmentName: z.string().trim().max(200).optional().nullable(),
});

function cleanAttachment(userId: string, path: string | null | undefined, name: string | null | undefined) {
  const value = path?.trim();
  if (!value) return { path: null, name: null };
  if (!value.startsWith(`${userId}/`) || value.includes("..")) {
    return { error: "Lampiran tidak valid." as const };
  }
  const cleanName = name?.trim().slice(0, 200) || value.split("/").pop() || "lampiran";
  return { path: value, name: cleanName };
}

function dbError(message: string | undefined, fallback: string) {
  return (message ?? "").trim() || fallback;
}

export async function createTicket(input: {
  subject: string;
  priority: string;
  body: string;
  attachmentPath?: string | null;
  attachmentName?: string | null;
  relatedKind?: "target" | "taktik" | "progress";
  relatedId?: string;
}): Promise<TicketActionResult> {
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await requireUser();
  const attachment = cleanAttachment(userId, parsed.data.attachmentPath, parsed.data.attachmentName);
  if ("error" in attachment) return { error: attachment.error };

  const { data, error } = await supabase.rpc("create_ticket", {
    p_subject: encrypt(parsed.data.subject),
    p_priority: parsed.data.priority,
    p_body: encrypt(parsed.data.body),
    p_attachment_path: attachment.path,
    p_attachment_name: attachment.name,
    p_related_kind: parsed.data.relatedKind ?? null,
    p_related_id: parsed.data.relatedKind === "progress" ? null : (parsed.data.relatedId ?? null),
  });
  if (error || !data) return { error: dbError(error?.message, "Tiket gagal dikirim. Coba lagi.") };

  revalidatePath("/tiket");
  revalidatePath("/admin/tiket");
  return { ok: true, ticketId: String(data), message: "Tiket terkirim." };
}

export async function replyTicket(input: {
  ticketId: string;
  body: string;
  attachmentPath?: string | null;
  attachmentName?: string | null;
}): Promise<TicketActionResult> {
  const parsed = replySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await requireUser();
  const attachment = cleanAttachment(userId, parsed.data.attachmentPath, parsed.data.attachmentName);
  if ("error" in attachment) return { error: attachment.error };

  const { error } = await supabase.rpc("reply_ticket", {
    p_ticket: parsed.data.ticketId,
    p_body: encrypt(parsed.data.body),
    p_attachment_path: attachment.path,
    p_attachment_name: attachment.name,
  });
  if (error) return { error: dbError(error.message, "Balasan gagal dikirim. Coba lagi.") };

  revalidatePath("/tiket");
  revalidatePath(`/tiket/${parsed.data.ticketId}`);
  revalidatePath("/admin/tiket");
  revalidatePath(`/admin/tiket/${parsed.data.ticketId}`);
  return { ok: true, message: "Balasan terkirim." };
}
