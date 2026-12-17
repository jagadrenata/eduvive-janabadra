import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Network } from "lucide-react";
import { PageHeader } from "@/components/common";
import { VisionFixPanel } from "@/components/vision-fix";
import { Button } from "@/components/ui/button";
import { getCurrentCycle, loadPlan, requireUser } from "@/lib/data";
import { loadVisionMap } from "@/lib/vision-map-data";
import { LIFE_AREAS } from "@/lib/constants";
import { VisionMapEditor } from "./vision-map-editor";

export const instant = false;

export const metadata: Metadata = { title: "Peta jaringan visi" };

export default async function VisionMapPage() {
  const cycle = await getCurrentCycle();
  if (!cycle) redirect("/mulai/visi");
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);
  const map = await loadVisionMap(supabase, cycle, plan);
  const areas = Array.from(new Set([...plan.visions.map((v) => v.area), ...LIFE_AREAS]));

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Peta jaringan visi"
        description="Hubungkan visi 10 tahun → 5 tahun → 3 tahun → 1 tahun → 12 minggu. Geser node, hubungkan, atau ubah lewat tabel dan teks bebas."
      >
        <Button asChild variant="outline">
          <Link href={cycle.status === "active" ? "/rencana" : "/mulai/visi"}>
            <ArrowLeft aria-hidden /> {cycle.status === "active" ? "Ke rencana" : "Ke langkah visi"}
          </Link>
        </Button>
      </PageHeader>

      <VisionFixPanel startedAt={cycle.vision_started_at} fixedAt={cycle.vision_fixed_at} />

      {!plan.visions.length ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed p-6">
          <Network className="size-5 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground">Tulis visi 12 minggu per area dulu, nanti peta jaringan terisi otomatis dari visimu.</p>
          <Button asChild>
            <Link href="/mulai/visi">Tulis visi</Link>
          </Button>
        </div>
      ) : (
        <VisionMapEditor
          initialNodes={map.nodes}
          initialLinks={map.links}
          seeded={map.seeded}
          locked={Boolean(cycle.vision_fixed_at)}
          freeText={cycle.vision_free_text ?? ""}
          areaOptions={areas}
        />
      )}
    </div>
  );
}
