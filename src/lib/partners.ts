import "server-only";
import type { Supabase } from "@/lib/data";

export type AcceptedPartner = {
  id: string;
  name: string;
  connectionId: string;
};

type PartnerOverviewRow = {
  id: string;
  status: string;
  other_id: string;
  full_name?: string | null;
};

/** Daftar partner yang sudah menerima koneksi (lewat RPC partner_overviewyang aman). */
export async function loadAcceptedPartners(supabase: Supabase): Promise<AcceptedPartner[]> {
  const { data, error } = await supabase.rpc("partner_overview");
  if (error || !data) return [];
  const raw = data as { connections?: PartnerOverviewRow[] } | null;
  return (raw?.connections ?? [])
    .filter((connection) => connection.status === "accepted")
    .map((connection) => ({
      id: connection.other_id,
      name: connection.full_name?.trim() || "Partner",
      connectionId: connection.id,
    }));
}

export async function isAcceptedPartner(supabase: Supabase, otherId: string): Promise<boolean> {
  if (!otherId) return false;
  const partners = await loadAcceptedPartners(supabase);
  return partners.some((partner) => partner.id === otherId);
}
