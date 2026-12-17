import type { Metadata } from "next";
import Link from "next/link";
import { Info, Printer, Target } from "lucide-react";
import { PageHeader } from "@/components/common";
import { VisionMapEditor } from "@/components/vision-map-editor";
import { Button } from "@/components/ui/button";
import { LIFE_AREAS, horizonLabel } from "@/lib/constants";
import { loadPlan, requireActiveCycle, requireUser } from "@/lib/data";
import { loadVisionMap } from "@/lib/vision-map-data";
import { VisionCrud } from "./vision-crud";

export const metadata: Metadata = { title: "Visi & peta jaringan" };

export default async function PlanVisionPage() {
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);
  const map = await loadVisionMap(supabase, cycle, plan);
  const areas = Array.from(new Set([...plan.visions.map((v) => v.area), ...LIFE_AREAS]));
  const horizon = horizonLabel(cycle.long_term_horizon, cycle.long_term_until);

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Visi & peta jaringan"
        description="Kelola visi jangka panjang, visi 12 minggu, dan peta jaringan antarhorizon."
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

      <p className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <span>Tidak ada penguncian visi. Kamu dapat menambahkan, mengubah, atau menghapus visi kapan saja; perubahan diterapkan mulai minggu berikutnya.</span>
      </p>

      <VisionCrud visions={plan.visions} horizonLabel={horizon} />

      <section className="grid gap-3 border-t pt-6" aria-labelledby="peta-visi-interaktif">
        <div className="grid gap-1">
          <h2 id="peta-visi-interaktif" className="text-lg font-semibold">
            Peta jaringan visi interaktif
          </h2>
          <p className="text-sm text-muted-foreground">
            Hubungkan visi 10 tahun → 5 tahun → 3 tahun → 1 tahun → 12 minggu melalui daftar bernomor, kanvas peta, tabel, atau teks bebas.
          </p>
        </div>
        <VisionMapEditor
          initialNodes={map.nodes}
          initialLinks={map.links}
          seeded={map.seeded}
          freeText={cycle.vision_free_text ?? ""}
          areaOptions={areas}
          defaultView="map"
        />
      </section>
    </div>
  );
}
