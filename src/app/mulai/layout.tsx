import { Logo } from "@/components/common";
import { getOrCreateDraft } from "@/lib/data";
import { WizardSteps } from "./wizard-steps";

// Membaca sesi per permintaan; boleh menunggu server (Cache Components).
export const instant = false;

export default async function WizardLayout({ children }: LayoutProps<"/mulai">) {
  const cycle = await getOrCreateDraft();
  return (
    <div className="min-h-svh">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <Logo href="/mulai/visi" />
          <WizardSteps reached={cycle.wizard_step} />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:py-10">{children}</main>
    </div>
  );
}
