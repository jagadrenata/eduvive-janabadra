"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encrypt, encryptOpt } from "@/lib/crypto";
import { getProfile, requireUser, type Supabase } from "@/lib/data";
import { loadUserPackage } from "@/lib/package-data";
import type { ActionState } from "@/components/common";

const uuid = z.uuid();
const REMINDER_KINDS = ["checklist", "skor", "ppm", "hadir"] as const;

function messageFor(error: { message?: string; code?: string } | null | undefined, fallback: string) {
  if (!error) return fallback;
  if (error.code === "42P01" || error.code === "PGRST205") {
    return "Fitur partner belum disiapkan. Jalankan migrasi partner_ppm di Supabase.";
  }
  return error.message || fallback;
}

async function partnershipError(supabase: Supabase, userId: string): Promise<string | null> {
  const pkg = await loadUserPackage(supabase, userId);
  return pkg.partnership ? null : "Fitur partner hanya tersedia untuk paket Junior dan Senior.";
}

async function acceptedPartnerRecipient(supabase: Supabase, userId: string, connectionId: string) {
  const { data, error } = await supabase
    .from("partner_connections")
    .select("requester_id, addressee_id, status")
    .eq("id", connectionId)
    .maybeSingle<{ requester_id: string; addressee_id: string; status: string }>();
  if (error) return { error: messageFor(error, "Koneksi partner gagal dibaca.") };
  if (!data || data.status !== "accepted" || (data.requester_id !== userId && data.addressee_id !== userId)) {
    return { error: "Partner tidak ditemukan atau belum menerima permintaan." };
  }
  return { recipientId: data.requester_id === userId ? data.addressee_id : data.requester_id };
}

function revalidatePartner() {
  revalidatePath("/partner");
  revalidatePath("/dashboard");
}

// ---------------------------------------------------------------------------
// Koneksi partner dan berbagi skor
// ---------------------------------------------------------------------------

export async function addPartner(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.email("Masukkan email partner yang valid.").safeParse(String(formData.get("email") ?? "").trim());
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await requireUser();
  const gate = await partnershipError(supabase, userId);
  if (gate) return { error: gate };
  const { data, error } = await supabase.rpc("request_partner", { p_email: parsed.data });
  if (error) return { error: messageFor(error, "Permintaan partner gagal dikirim.") };
  const result = (data ?? {}) as { status?: string };
  revalidatePartner();
  if (result.status === "accepted") return { ok: true, message: "Kalian sekarang terhubung sebagai partner." };
  return { ok: true, message: "Permintaan partner terkirim. Tunggu jawaban dari temanmu." };
}

export async function respondPartnerRequest(connectionId: string, accept: boolean): Promise<ActionState> {
  if (!uuid.safeParse(connectionId).success) return { error: "Permintaan partner tidak valid." };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("respond_partner_request", { p_connection: connectionId, p_accept: accept });
  if (error) return { error: messageFor(error, "Jawaban partner gagal disimpan.") };
  revalidatePartner();
  return { ok: true, message: accept ? "Permintaan partner diterima." : "Permintaan partner ditolak." };
}

export async function updatePartnerSharing(connectionId: string, share: boolean, minScore: number): Promise<ActionState> {
  if (!uuid.safeParse(connectionId).success) return { error: "Koneksi partner tidak valid." };
  const min = Math.min(100, Math.max(0, Math.round(Number(minScore) || 0)));
  const { supabase, userId } = await requireUser();
  const gate = await partnershipError(supabase, userId);
  if (gate) return { error: gate };
  const { error } = await supabase.rpc("set_partner_sharing", {
    p_connection: connectionId,
    p_share: share,
    p_min_score: min,
  });
  if (error) return { error: messageFor(error, "Pengaturan berbagi skor gagal disimpan.") };
  revalidatePartner();
  return { ok: true, message: share ? "Berbagi skor harian diaktifkan." : "Berbagi skor harian dimatikan." };
}

// ---------------------------------------------------------------------------
// Obrolan dan pengingat partner
// ---------------------------------------------------------------------------

export async function sendPartnerMessage(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      connection_id: z.uuid("Koneksi partner tidak valid."),
      body: z.string().trim().min(1, "Tulis pesan terlebih dahulu.").max(4000, "Pesan maksimal 4000 karakter."),
    })
    .safeParse({
      connection_id: formData.get("connection_id"),
      body: formData.get("body"),
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await requireUser();
  const gate = await partnershipError(supabase, userId);
  if (gate) return { error: gate };
  const recipient = await acceptedPartnerRecipient(supabase, userId, parsed.data.connection_id);
  if ("error" in recipient) return { error: recipient.error };
  const { error } = await supabase.from("partner_messages").insert({
    connection_id: parsed.data.connection_id,
    sender_id: userId,
    recipient_id: recipient.recipientId,
    body: encrypt(parsed.data.body),
  });
  if (error) return { error: messageFor(error, "Pesan gagal dikirim.") };
  revalidatePartner();
  return { ok: true, message: "Pesan terkirim." };
}

export async function markPartnerMessagesRead(connectionId: string): Promise<ActionState> {
  if (!uuid.safeParse(connectionId).success) return { error: "Koneksi partner tidak valid." };
  const { supabase, userId } = await requireUser();
  const { error } = await supabase
    .from("partner_messages")
    .update({ read_at: new Date().toISOString() })
    .eq("connection_id", connectionId)
    .eq("recipient_id", userId)
    .is("read_at", null);
  if (error) return { error: messageFor(error, "Status baca gagal disimpan.") };
  revalidatePartner();
  return { ok: true };
}

export async function sendPartnerReminder(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      connection_id: z.uuid("Koneksi partner tidak valid."),
      kind: z.enum(REMINDER_KINDS, "Jenis pengingat tidak valid."),
      note: z.string().trim().max(500, "Catatan pengingat maksimal 500 karakter.").default(""),
    })
    .safeParse({
      connection_id: formData.get("connection_id"),
      kind: formData.get("kind"),
      note: formData.get("note") ?? "",
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await requireUser();
  const gate = await partnershipError(supabase, userId);
  if (gate) return { error: gate };
  const recipient = await acceptedPartnerRecipient(supabase, userId, parsed.data.connection_id);
  if ("error" in recipient) return { error: recipient.error };
  const { error } = await supabase.from("partner_reminders").insert({
    connection_id: parsed.data.connection_id,
    sender_id: userId,
    recipient_id: recipient.recipientId,
    kind: parsed.data.kind,
    note: encryptOpt(parsed.data.note),
  });
  if (error) return { error: messageFor(error, "Pengingat gagal dikirim.") };
  revalidatePartner();
  return { ok: true, message: "Pengingat terkirim ke partner." };
}

export async function acknowledgePartnerReminder(reminderId: string): Promise<ActionState> {
  if (!uuid.safeParse(reminderId).success) return { error: "Pengingat tidak valid." };
  const { supabase, userId } = await requireUser();
  const { error } = await supabase
    .from("partner_reminders")
    .update({ acknowledged_at: new Date().toISOString() })
    .eq("id", reminderId)
    .eq("recipient_id", userId);
  if (error) return { error: messageFor(error, "Pengingat gagal ditandai.") };
  revalidatePartner();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Grup PPM, jadwal mingguan, kehadiran
// ---------------------------------------------------------------------------

export async function createPpmGroup(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Nama grup wajib diisi.").max(120, "Nama grup maksimal 120 karakter."),
      description: z.string().trim().max(1000, "Deskripsi maksimal 1000 karakter.").default(""),
    })
    .safeParse({
      name: formData.get("name"),
      description: formData.get("description") ?? "",
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await requireUser();
  const gate = await partnershipError(supabase, userId);
  if (gate) return { error: gate };
  const { error } = await supabase.from("ppm_groups").insert({
    owner_id: userId,
    name: encrypt(parsed.data.name),
    description: encryptOpt(parsed.data.description),
  });
  if (error) return { error: messageFor(error, "Grup PPM gagal dibuat.") };
  revalidatePartner();
  return { ok: true, message: "Grup PPM dibuat. Kamu otomatis menjadi anggotanya." };
}

export async function addPpmGroupMember(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      group_id: z.uuid("Grup PPM tidak valid."),
      user_id: z.uuid("Pilih partner yang ingin ditambahkan."),
    })
    .safeParse({
      group_id: formData.get("group_id"),
      user_id: formData.get("user_id"),
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await requireUser();
  const gate = await partnershipError(supabase, userId);
  if (gate) return { error: gate };
  const { error } = await supabase.rpc("add_ppm_group_member", {
    p_group: parsed.data.group_id,
    p_user: parsed.data.user_id,
  });
  if (error) return { error: messageFor(error, "Anggota grup gagal ditambahkan.") };
  revalidatePartner();
  return { ok: true, message: "Partner ditambahkan ke grup PPM." };
}

export async function schedulePpmMeeting(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      group_id: z.uuid("Grup PPM tidak valid."),
      day_of_week: z.coerce.number().int().min(1, "Pilih hari PPM.").max(7, "Pilih hari PPM."),
      start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam PPM tidak valid."),
      duration_minutes: z.coerce.number().int().min(15, "Durasi minimal 15 menit.").max(480, "Durasi maksimal 8 jam."),
      meet_link: z
        .string()
        .trim()
        .max(500, "Tautan terlalu panjang.")
        .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Tautan harus diawali http:// atau https://."),
      note: z.string().trim().max(1000, "Catatan maksimal 1000 karakter.").default(""),
    })
    .safeParse({
      group_id: formData.get("group_id"),
      day_of_week: formData.get("day_of_week"),
      start_time: formData.get("start_time"),
      duration_minutes: formData.get("duration_minutes") ?? 60,
      meet_link: formData.get("meet_link") ?? "",
      note: formData.get("note") ?? "",
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { supabase, userId } = await requireUser();
  const gate = await partnershipError(supabase, userId);
  if (gate) return { error: gate };
  const profile = await getProfile();
  const { data: group } = await supabase
    .from("ppm_groups")
    .select("id, owner_id")
    .eq("id", parsed.data.group_id)
    .eq("owner_id", userId)
    .maybeSingle<{ id: string; owner_id: string }>();
  if (!group) return { error: "Hanya pemilik grup yang bisa menjadwalkan PPM." };

  const { error } = await supabase.from("ppm_meetings").insert({
    group_id: parsed.data.group_id,
    created_by: userId,
    day_of_week: parsed.data.day_of_week,
    start_time: parsed.data.start_time,
    duration_minutes: parsed.data.duration_minutes,
    timezone: profile.timezone,
    meet_link: encryptOpt(parsed.data.meet_link),
    note: encryptOpt(parsed.data.note),
  });
  if (error) return { error: messageFor(error, "Jadwal PPM gagal disimpan.") };
  revalidatePartner();
  return { ok: true, message: "Jadwal PPM mingguan tersimpan." };
}

export async function deletePpmMeeting(meetingId: string): Promise<ActionState> {
  if (!uuid.safeParse(meetingId).success) return { error: "Jadwal PPM tidak valid." };
  const { supabase, userId } = await requireUser();
  const gate = await partnershipError(supabase, userId);
  if (gate) return { error: gate };
  const { data, error } = await supabase.from("ppm_meetings").delete().eq("id", meetingId).select("id");
  if (error) return { error: messageFor(error, "Jadwal PPM gagal dihapus.") };
  if (!data?.length) return { error: "Hanya pemilik grup yang bisa menghapus jadwal PPM." };
  revalidatePartner();
  return { ok: true, message: "Jadwal PPM dihapus." };
}

export async function setPpmAttendance(meetingId: string, occurrenceDate: string, status: "hadir" | "izin" | "tidak_hadir"): Promise<ActionState> {
  if (!uuid.safeParse(meetingId).success || !z.iso.date().safeParse(occurrenceDate).success) {
    return { error: "Data kehadiran PPM tidak valid." };
  }
  if (!["hadir", "izin", "tidak_hadir"].includes(status)) return { error: "Status kehadiran tidak valid." };
  const { supabase, userId } = await requireUser();
  const gate = await partnershipError(supabase, userId);
  if (gate) return { error: gate };
  const { data: meeting } = await supabase.from("ppm_meetings").select("id").eq("id", meetingId).maybeSingle<{ id: string }>();
  if (!meeting) return { error: "Jadwal PPM tidak ditemukan atau kamu bukan anggota grup." };
  const { error } = await supabase.from("ppm_attendance").upsert(
    { meeting_id: meetingId, occurrence_date: occurrenceDate, user_id: userId, status },
    { onConflict: "meeting_id,occurrence_date,user_id" },
  );
  if (error) return { error: messageFor(error, "Kehadiran PPM gagal disimpan.") };
  revalidatePartner();
  return { ok: true, message: `Kehadiran PPM dicatat: ${status.replace("_", " ")}.` };
}

/** Kirim pengingat PPM ke semua partner yang menjadi anggota grup yang sama. */
export async function remindGroupMeeting(meetingId: string, occurrenceDate: string): Promise<ActionState> {
  if (!uuid.safeParse(meetingId).success || !z.iso.date().safeParse(occurrenceDate).success) {
    return { error: "Data jadwal PPM tidak valid." };
  }
  const { supabase, userId } = await requireUser();
  const gate = await partnershipError(supabase, userId);
  if (gate) return { error: gate };
  const { data: meeting } = await supabase
    .from("ppm_meetings")
    .select("id, group_id")
    .eq("id", meetingId)
    .maybeSingle<{ id: string; group_id: string }>();
  if (!meeting) return { error: "Jadwal PPM tidak ditemukan atau kamu bukan anggota grup." };

  const [{ data: members }, { data: connections }] = await Promise.all([
    supabase.from("ppm_group_members").select("user_id").eq("group_id", meeting.group_id),
    supabase
      .from("partner_connections")
      .select("id, requester_id, addressee_id")
      .eq("status", "accepted")
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
  ]);
  const memberIds = new Set((members ?? []).map((m) => m.user_id as string));
  const targets = (connections ?? [])
    .map((c) => ({
      connectionId: c.id as string,
      otherId: c.requester_id === userId ? (c.addressee_id as string) : (c.requester_id as string),
    }))
    .filter((c) => memberIds.has(c.otherId));
  if (!targets.length) return { error: "Belum ada partner di grup ini untuk diingatkan." };

  const note = encryptOpt(`Ayo hadir PPM pada ${occurrenceDate}. Sampai jumpa!`);
  const rows = targets.map((t) => ({
    connection_id: t.connectionId,
    sender_id: userId,
    recipient_id: t.otherId,
    kind: "hadir" as const,
    note,
  }));
  const { error } = await supabase.from("partner_reminders").insert(rows);
  if (error) return { error: messageFor(error, "Pengingat PPM gagal dikirim.") };
  revalidatePartner();
  return { ok: true, message: `Pengingat PPM terkirim ke ${targets.length} partner.` };
}
