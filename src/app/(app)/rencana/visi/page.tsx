import type { Metadata } from "next";
import Link from "next/link";
import { Info, Printer, Target } from "lucide-react";
import { PageHeader } from "@/components/common";
import { VisionWorkspace } from "@/components/vision-workspace";
import { Button } from "@/components/ui/button";
import { loadPlan, requirePageCycle, requireUser } from "@/lib/data";
import { loadVisionMap } from "@/lib/vision-map-data";

export const metadata: Metadata = { title: "Visi & peta jaringan" };

export default async function PlanVisionPage() {
  const cycle = await requirePageCycle();
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);
  const map = await loadVisionMap(supabase, cycle, plan);

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Rencana 12 minggu"
        title="Visi & peta jaringan"
        description="Kelola visi 10 tahun hingga 12 minggu dalam mode teks atau mode jaringan interaktif."
      >
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/rencana/target">
              <Target aria-hidden /> Target & taktik
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/cetak">
              <Printer aria-hidden /> Cetak lembar A4
            </Link>
          </Button>
        </div>
      </PageHeader>

      <p className="flex items-start gap-2 rounded-2xl border border-border bg-muted/40 p-3.5 text-sm leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <span>Tidak ada penguncian visi. Kamu dapat menambahkan, mengubah, atau menghapus visi kapan saja; perubahan diterapkan mulai minggu berikutnya.</span>
      </p>

      <VisionWorkspace initialNodes={map.nodes} initialLinks={map.links} seeded={map.seeded} initialMode="network" />
    </div>
  );
}
