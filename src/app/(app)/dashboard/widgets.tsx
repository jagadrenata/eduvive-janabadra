"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { logVisionView, updateMetric } from "../actions";

export function VisionDialog({ horizon, visions, preview = false }: { horizon: string; visions: { area: string; long: string; short: string }[]; preview?: boolean }) {
  return (
    <Dialog onOpenChange={(open) => open && !preview && void logVisionView()}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Eye aria-hidden /> Baca visi lengkap
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Visimu</DialogTitle>
          <DialogDescription>Visi {horizon} dan visi 12 minggu. Membacanya rutin membantu menjaga alasan di balik taktik harian.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          {visions.map((v) => (
            <section key={v.area} className="grid gap-2 rounded-xl border border-border bg-muted/25 p-4">
              <h3 className="text-xs font-semibold tracking-[0.07em] text-primary uppercase">{v.area}</h3>
              <p className="whitespace-pre-line text-sm leading-relaxed">{v.long}</p>
              <p className="rounded-lg border border-border bg-card p-3 text-sm leading-relaxed">
                <span className="block text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">12 minggu</span>
                {v.short}
              </p>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function MetricEditor({ goalId, current, unit, preview = false }: { goalId: string; current: number | null; unit: string; preview?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(current === null ? "" : String(current));
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        if (preview) {
          e.preventDefault();
          return;
        }
        e.preventDefault();
        const parsed = value.trim() === "" ? null : Number(value.replace(",", "."));
        if (parsed !== null && Number.isNaN(parsed)) return toast.error("Masukkan angka.");
        startTransition(async () => {
          try {
            const result = await updateMetric(goalId, parsed);
            if (result.ok) {
              toast.success("Nilai terbaru tersimpan.");
              router.refresh();
            } else toast.error(result.error);
          } catch {
            toast.error("Gagal menyimpan nilai. Periksa koneksi lalu coba lagi.");
          }
        });
      }}
    >
      <div className="grid flex-1 gap-1 sm:flex-none">
        <Label htmlFor={`metric-${goalId}`} className="text-xs font-normal text-muted-foreground">
          Nilai sekarang {unit ? `(${unit})` : ""}
        </Label>
        <Input
          id={`metric-${goalId}`}
          inputMode="decimal"
          className="h-10 w-full sm:w-28"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={preview}
          aria-describedby={preview ? `metric-preview-${goalId}` : undefined}
        />
        {preview ? (
          <p id={`metric-preview-${goalId}`} className="text-[11px] text-muted-foreground">
            Aktif setelah siklus dimulai.
          </p>
        ) : null}
      </div>
      <Button type="submit" variant="outline" disabled={pending || preview} aria-disabled={preview || undefined} className="max-sm:flex-1">
        Perbarui
      </Button>
    </form>
  );
}
