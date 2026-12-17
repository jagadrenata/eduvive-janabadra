import { redirect } from "next/navigation";
import { Logo } from "@/components/common";
import { UserMenu } from "@/components/user-menu";
import { getOrCreateDraft, getProfile, requireUser } from "@/lib/data";
import { WizardSteps } from "./wizard-steps";

// Membaca sesi per permintaan; boleh menunggu server (Cache Components).
export const instant = false;

export default async function WizardLayout({ children }: LayoutProps<"/mulai">) {
  const [cycle, profile, { email }] = await Promise.all([getOrCreateDraft(), getProfile(), requireUser()]);
  // Setelah tanda tangan, siklus wajib taruhan menunggu pembayaran di /taruhan (PRD F15.2).
  if (cycle.status === "draft" && cycle.commitment_signed_at && cycle.stake_required !== false) redirect("/taruhan");
  return (
    <div className="min-h-svh">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <Logo href="/mulai/visi" />
          <div className="flex items-center gap-4">
            <WizardSteps reached={cycle.wizard_step} />
            <UserMenu user={{ name: profile.full_name || email, email, avatarUrl: profile.avatar_url }} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:py-10">{children}</main>
    </div>
  );
}
