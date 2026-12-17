"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { LIFE_AREAS } from "@/lib/constants";
import type { Vision } from "@/lib/data";
import { deleteVision, upsertVision } from "./actions";

export function VisionCrud({ visions, horizonLabel }: { visions: Vision[]; horizonLabel: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Vision | null>(null);
  const [adding, setAdding] = useState(false);
  const [pendingDelete, startDelete] = useTransition();
  const [state, action] = useActionState(upsertVision, {});

  function handleDelete(v: Vision) {
    if (!window.confirm(`Hapus visi area "${v.area}"?`)) return;
    startDelete(async () => {
      const res = await deleteVision(v.id);
      if (res.ok) {
        toast.success("Visi dihapus.");
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Daftar visi per area</h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setEditing(null);
            setAdding((v) => !v);
          }}
          aria-expanded={adding}
        >
          {adding ? <X aria-hidden /> : <Plus aria-hidden />}
          {adding ? "Tutup form" : "Tambah visi"}
        </Button>
      </div>

      {adding || editing ? (
        <form
          key={editing?.id ?? "new-vision"}
          action={async (fd) => {
            await action(fd);
            setAdding(false);
            setEditing(null);
          }}
          className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5"
        >
          {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">{editing ? `Edit visi: ${editing.area}` : "Tambah visi baru"}</h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setAdding(false);
                setEditing(null);
              }}
            >
              Batal
            </Button>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="vision-area">Area hidup</Label>
            <Input
              id="vision-area"
              name="area"
              list="vision-crud-areas"
              defaultValue={editing?.area ?? ""}
              placeholder="Contoh: Studi/Karier"
              maxLength={60}
              required
            />
            <datalist id="vision-crud-areas">
              {LIFE_AREAS.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="vision-long">Visi jangka panjang ({horizonLabel})</Label>
            <Textarea id="vision-long" name="long_term_text" rows={3} defaultValue={editing?.long_term_text ?? ""} required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="vision-12w">Visi 12 minggu</Label>
            <Textarea id="vision-12w" name="twelve_week_text" rows={2} defaultValue={editing?.twelve_week_text ?? ""} maxLength={600} required />
          </div>
          <FormMessage state={state} />
          <div className="flex gap-2">
            <SubmitButton pendingText="Menyimpan…">{editing ? "Simpan perubahan" : "Tambah visi"}</SubmitButton>
          </div>
        </form>
      ) : (
        <FormMessage state={state} />
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {visions.map((v) => (
          <article key={v.id} className="flex flex-col justify-between gap-3 rounded-xl border bg-card p-4">
            <div className="grid gap-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-medium">{v.area}</h3>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      setAdding(false);
                      setEditing(v);
                    }}
                    aria-label={`Edit visi ${v.area}`}
                  >
                    <Pencil aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={pendingDelete || visions.length <= 1}
                    onClick={() => handleDelete(v)}
                    aria-label={`Hapus visi ${v.area}`}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              </div>
              <p className="whitespace-pre-line text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Visi {horizonLabel}:</span> {v.long_term_text}
              </p>
              <p className="text-sm">
                <span className="font-medium text-primary">12 minggu:</span> {v.twelve_week_text}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
