"use client";

import { useActionState } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { saveReview } from "./actions";

export function ReviewForm({ week, initial }: { week: number; initial: { intentions: string; successful_techniques: string; encouragement: string } }) {
  const [state, action] = useActionState(saveReview, {});
  return (
    <form key={week} action={action} className="grid gap-6">
      <input type="hidden" name="week" value={week} />
      <div className="grid gap-1.5">
        <Label htmlFor="intentions">Niat untuk minggu depan</Label>
        <span id="intentions-hint" className="text-xs text-muted-foreground">
          Apa yang akan kamu ubah agar skor naik? Contoh: menghapus aplikasi video pendek supaya tidak lupa waktu.
        </span>
        <Textarea id="intentions" name="intentions" rows={4} defaultValue={initial.intentions} aria-describedby="intentions-hint" required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="successful_techniques">Teknik yang sukses</Label>
        <span id="tech-hint" className="text-xs text-muted-foreground">
          Apa yang berhasil minggu ini? Contoh: mengerjakan tugas yang ringan lebih dulu.
        </span>
        <Textarea id="successful_techniques" name="successful_techniques" rows={3} defaultValue={initial.successful_techniques} aria-describedby="tech-hint" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="encouragement">Penyemangat untuk diri sendiri</Label>
        <Textarea id="encouragement" name="encouragement" rows={3} defaultValue={initial.encouragement} />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="justify-self-start">Simpan refleksi</SubmitButton>
    </form>
  );
}
