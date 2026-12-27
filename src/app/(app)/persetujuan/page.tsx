import type { Metadata } from "next";
import { PageHeader } from "@/components/common";
import { actorNameMap, loadApprovalInbox } from "@/lib/completion-data";
import { getProfile, requireUser } from "@/lib/data";
import { loadAcceptedPartners } from "@/lib/partners";
import { ApprovalQueue } from "./approval-queue";

export const metadata: Metadata = { title: "Persetujuan" };

export default async function ApprovalPage() {
  const { supabase, userId } = await requireUser();
  const [profile, partners] = await Promise.all([getProfile(), loadAcceptedPartners(supabase)]);
  const inbox = await loadApprovalInbox(supabase, userId, actorNameMap(userId, partners));

  return (
    <div className="grid gap-6">
      <PageHeader
        eyebrow="Kolaborasi"
        title="Persetujuan"
        description="Tinjau pengajuan penyelesaian taktik dari partner, lalu setujui atau tolak dengan catatan yang jelas."
      />
      <ApprovalQueue inbox={inbox} timezone={profile.timezone} />
    </div>
  );
}
