import { Clock, ShieldCheck, Sprout } from "lucide-react";
import { maturationStatus, formatDuration } from "@/lib/commitment";
import { VISION_MATURATION_HOURS } from "@/lib/constants";
import { VisionFixButton } from "./vision-fix-button";

/** Panel status pematangan visi minimal 2 hari dan tombol "Visi fix" (PRD F14.4). */
export function VisionFixPanel({ startedAt, fixedAt }: { startedAt: string | null | undefined; fixedAt: string | null | undefined }) {
  if (fixedAt) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success/40 bg-success/10 p-4" aria-label="Status visi">
        <div className="flex items-start gap-2 text-sm">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <p>
            <strong>Visi sudah fix.</strong> Dikunci pada{" "}
            {new Date(fixedAt).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })}. Visi dan peta tidak bisa diubah lagi pada siklus ini.
          </p>
        </div>
        <VisionFixButton fixed disabled={false} />
      </section>
    );
  }

  const status = maturationStatus(startedAt);
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4" aria-label="Status pematangan visi">
      <div className="flex items-start gap-2 text-sm">
        {status.ready ? (
          <Sprout className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
        ) : (
          <Clock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
        )}
        <div className="grid gap-0.5">
          <p className="font-medium">
            {status.ready ? "Visi sudah melewati masa pematangan 2 hari" : `Masa pematangan visi: kurang ${formatDuration(status.remainingMs)}`}
          </p>
          <p className="text-muted-foreground">
            {status.ready
              ? "Baca ulang visimu, rapikan peta jaringan, lalu kunci dengan tombol Visi fix."
              : `Minimal ${VISION_MATURATION_HOURS} jam sejak visi mulai ditulis. Kamu tetap bisa membaca dan merapikan peta selama menunggu.`}
          </p>
        </div>
      </div>
      <VisionFixButton fixed={false} disabled={!status.ready} />
    </section>
  );
}
