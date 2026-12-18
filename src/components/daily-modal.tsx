"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, CircleAlert, Loader2, Target } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { submitDailyCheckin } from "@/app/(app)/actions";

export type DailyModalData = {
  userId: string;
  today: string;
  dateLabel: string;
  level: number;
  visions: { id: string; area: string; twelveWeek: string }[];
  tactics: { id: string; title: string; goal: string }[];
};

/**
 * Modal harian: visi 12 minggu dan taktik hari ini, dengan tombol OK.
 * Menekan OK mengisi kotak hijau hari ini; warna mengikuti jam menekan.
 * Dismiss disimpan di localStorage per pengguna dan tanggal.
 */
export function DailyModal({ data }: { data: DailyModalData }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [level, setLevel] = useState(data.level);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const storageKey = `eduvive:daily-ok:v1:${data.userId}:${data.today}`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    let dismissed = false;
    try {
      dismissed = window.localStorage.getItem(storageKey) === "1";
    } catch {
      dismissed = false;
    }
    if (!dismissed && !dialog.open) dialog.showModal();
  }, [storageKey]);

  function finish() {
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // localStorage tidak tersedia (mode privat): tetap tutup modal.
    }
    dialogRef.current?.close();
  }

  function handleOk() {
    if (level > 0) {
      finish();
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await submitDailyCheckin();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setLevel(result.level);
      toast.success("Kotak hijau hari ini terisi.");
      finish();
      router.refresh();
    });
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="daily-modal-title"
      aria-describedby="daily-modal-desc"
      onClick={(event) => {
        if (event.target === dialogRef.current) dialogRef.current?.close();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl bg-popover p-0 text-popover-foreground shadow-xl ring-1 ring-foreground/10 backdrop:bg-black/40 backdrop:backdrop-blur-xs"
    >
      <div className="grid max-h-[85svh] gap-4 overflow-y-auto p-5">
        <div className="grid gap-1">
          <p className="text-xs font-medium text-muted-foreground">{data.dateLabel}</p>
          <h2 id="daily-modal-title" className="text-lg font-semibold">
            Mulai hari ini dengan visi dan taktikmu
          </h2>
          <p id="daily-modal-desc" className="text-sm text-muted-foreground">
            Baca visimu, lihat taktik hari ini, lalu tekan OK. Kotak hijau hari ini terisi dengan warna sesuai waktu kamu menekan OK.
          </p>
        </div>

        <section className="grid gap-2" aria-labelledby="daily-modal-visi">
          <h3 id="daily-modal-visi" className="text-sm font-semibold">
            Visi 12 minggu
          </h3>
          {data.visions.length ? (
            <ul className="grid gap-2 text-sm">
              {data.visions.map((v) => (
                <li key={v.id} className="rounded-lg border bg-background/50 p-3">
                  <span className="font-medium">{v.area}:</span> {v.twelveWeek}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Belum ada visi 12 minggu.</p>
          )}
        </section>

        <section className="grid gap-2" aria-labelledby="daily-modal-taktik">
          <h3 id="daily-modal-taktik" className="flex items-center gap-1.5 text-sm font-semibold">
            <Target className="size-4 text-primary" aria-hidden /> Taktik hari ini
          </h3>
          {data.tactics.length ? (
            <ul className="grid gap-1.5 text-sm">
              {data.tactics.map((t) => (
                <li key={t.id} className="flex items-start gap-2 rounded-lg border bg-background/50 p-2.5">
                  <CalendarCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <span>
                    {t.title}
                    <span className="block text-xs text-muted-foreground">{t.goal}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Tidak ada taktik terjadwal hari ini.</p>
          )}
        </section>

        <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
          Warna kotak hijau: menekan OK pukul 02.00–09.00 = hijau banget, 09.00–12.00 = hijau, 12.00–02.00 hari berikutnya = hijau muda.
        </p>

        {error ? (
          <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-4">
          {level > 0 ? (
            <p role="status" className="mr-auto text-xs text-muted-foreground">
              Kotak hijau hari ini sudah terisi.
            </p>
          ) : null}
          <Button type="button" size="lg" onClick={handleOk} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {pending ? "Mengisi…" : "OK"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
