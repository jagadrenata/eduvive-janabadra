"use client";

import { useActionState, useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage, ScoreBadge } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { saveReview } from "./actions";

type ReviewValues = { intentions: string; successful_techniques: string; encouragement: string };

export function ReviewForm({
  cycleId,
  week,
  initial,
  previousIntentions,
  toDate,
  weekScore,
  weekCompleted,
  weekPlanned,
  submittedAt,
  timezone,
}: {
  cycleId: string;
  week: number;
  initial: ReviewValues;
  previousIntentions: string;
  toDate: number | null;
  weekScore: number | null;
  weekCompleted: number | null;
  weekPlanned: number | null;
  submittedAt: string | null;
  timezone: string;
}) {
  const [state, action] = useActionState(saveReview, {});
  const [values, setValues] = useState<ReviewValues>(initial);
  const [hydrated, setHydrated] = useState(false);
  const [draftAt, setDraftAt] = useState<string | null>(null);
  const storageKey = `eduvive:review-draft:v1:${cycleId}:${week}`;

  // Pulihkan draf lokal (auto-save untuk UX) bila ada. Ditunda satu tick agar hidrasi server selesai dulu.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<ReviewValues>;
          setValues((current) => ({
            intentions: typeof parsed.intentions === "string" ? parsed.intentions : current.intentions,
            successful_techniques: typeof parsed.successful_techniques === "string" ? parsed.successful_techniques : current.successful_techniques,
            encouragement: typeof parsed.encouragement === "string" ? parsed.encouragement : current.encouragement,
          }));
          setDraftAt("dipulihkan");
        }
      } catch {
        // localStorage tidak tersedia atau draf rusak: abaikan.
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);

  // Simpan otomatis ke localStorage setiap kali isian berubah.
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      try {
        const hasContent = values.intentions.trim() || values.successful_techniques.trim() || values.encouragement.trim();
        if (hasContent) {
          window.localStorage.setItem(storageKey, JSON.stringify(values));
          setDraftAt(new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
        } else {
          window.localStorage.removeItem(storageKey);
          setDraftAt(null);
        }
      } catch {
        // Abaikan kegagalan penyimpanan lokal.
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [values, hydrated, storageKey]);

  // Setelah berhasil disimpan ke server, draf lokal tidak diperlukan lagi.
  useEffect(() => {
    if (!state.ok) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // abaikan
      }
      setDraftAt(null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [state, storageKey]);

  const update = (field: keyof ReviewValues, value: string) => setValues((current) => ({ ...current, [field]: value }));

  return (
    <form key={week} action={action} className="grid gap-4">
      <input type="hidden" name="week" value={week} />
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table className="min-w-[40rem]">
          <caption className="sr-only">Refleksi mingguan format Pertemuan Pertanggungjawaban Mingguan (PPM) minggu {week}</caption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col" className="w-44">Bagian</TableHead>
              <TableHead scope="col" className="w-56">Uraian</TableHead>
              <TableHead scope="col">Isian</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell rowSpan={3} className="align-top font-medium">
                1. Laporan Individual
              </TableCell>
              <TableCell className="align-top">Hasil 12 week year Anda sampai saat itu</TableCell>
              <TableCell>
                <ScoreBadge score={toDate} />
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="align-top">Skor eksekusi mingguan</TableCell>
              <TableCell>
                <ScoreBadge score={weekScore} />
                {weekCompleted !== null && weekPlanned !== null ? (
                  <span className="ml-2 text-xs text-muted-foreground tabular">
                    {weekCompleted} dari {weekPlanned} item
                  </span>
                ) : null}
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="align-top">
                <Label htmlFor="intentions">Niat-niat untuk minggu yang akan datang</Label>
                <p id="intentions-hint" className="mt-1 text-xs font-normal text-muted-foreground">
                  Apa yang akan kamu ubah agar skor naik? Contoh: menghapus aplikasi video pendek supaya tidak lupa waktu.
                </p>
              </TableCell>
              <TableCell>
                <Textarea
                  id="intentions"
                  name="intentions"
                  rows={4}
                  value={values.intentions}
                  onChange={(e) => update("intentions", e.target.value)}
                  aria-describedby="intentions-hint"
                  required
                />
                {previousIntentions ? (
                  <p className="mt-2 rounded-md bg-muted p-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Niatmu minggu lalu:</span> {previousIntentions}
                  </p>
                ) : null}
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="align-top font-medium">2. Teknik yang sukses</TableCell>
              <TableCell colSpan={2}>
                <Label htmlFor="successful_techniques" className="sr-only">
                  Teknik yang sukses
                </Label>
                <Textarea
                  id="successful_techniques"
                  name="successful_techniques"
                  rows={3}
                  value={values.successful_techniques}
                  onChange={(e) => update("successful_techniques", e.target.value)}
                  placeholder="Apa yang berhasil minggu ini? Contoh: mengerjakan tugas yang ringan lebih dulu."
                />
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="align-top font-medium">3. Penyemangat</TableCell>
              <TableCell colSpan={2}>
                <Label htmlFor="encouragement" className="sr-only">
                  Penyemangat untuk diri sendiri
                </Label>
                <Textarea
                  id="encouragement"
                  name="encouragement"
                  rows={3}
                  value={values.encouragement}
                  onChange={(e) => update("encouragement", e.target.value)}
                  placeholder="Penyemangat untuk diri sendiri minggu depan."
                />
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
          {draftAt === "dipulihkan"
            ? "Draf lokal dipulihkan dari perangkat ini."
            : draftAt
              ? `Draf tersimpan otomatis di perangkat ini pukul ${draftAt}.`
              : submittedAt
                ? `Terakhir disimpan ${new Date(submittedAt).toLocaleString("id-ID", { timeZone: timezone })}.`
                : "Isian tersimpan otomatis di perangkat ini sebelum kamu menekan simpan."}
        </p>
      </div>
      <FormMessage state={state} />
      <SubmitButton className="justify-self-start">Simpan refleksi</SubmitButton>
    </form>
  );
}
