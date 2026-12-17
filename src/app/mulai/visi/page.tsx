import type { Metadata } from "next";
import Link from "next/link";
import { Network } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadPlan, requireUser } from "@/lib/data";
import { TAGLINE, type HorizonValue } from "@/lib/constants";
import { requireStep } from "../guard";
import { StepIntro } from "../wizard-form";
import { VisionForm } from "./vision-form";

export const metadata: Metadata = { title: "Visi" };

export default async function VisionPage() {
  const cycle = await requireStep(1);
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);
  return (
    <div className="grid gap-8">
      <StepIntro step={1} title={TAGLINE}>
        <p>
          Mulai dari gambaran besar: hidup seperti apa yang kamu kejar. Lalu persempit ke apa yang harus terlihat dalam 12 minggu ke depan. Dua belas
          minggu ini adalah &ldquo;tahun&rdquo;-mu.
        </p>
      </StepIntro>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href="/peta-visi">
            <Network aria-hidden /> Buka peta jaringan visi
          </Link>
        </Button>
        <span className="text-xs text-muted-foreground">Tulis visi di sini, lalu rapikan hubungan 10 tahun → 12 minggu di peta. Visi baru bisa dikunci setelah 2 hari.</span>
      </div>
      <VisionForm
        initial={plan.visions.map(({ id, area, long_term_text, twelve_week_text }) => ({ id, area, long_term_text, twelve_week_text }))}
        horizon={cycle.long_term_horizon as HorizonValue}
        until={cycle.long_term_until}
      />
    </div>
  );
}
