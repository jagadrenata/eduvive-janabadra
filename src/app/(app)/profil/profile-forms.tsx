"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Camera, Copy, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { TIMEZONES } from "@/lib/constants";
import { fieldClass } from "@/app/(app)/dashboard/onboarding/wizard-form";
import { UserAvatar } from "@/components/user-avatar";
import { deleteAccount, removeAvatar, updateAvatar, updateProfile, type AvatarState } from "./actions";

export function ProfileForm({ fullName, timezone }: { fullName: string; timezone: string }) {
  const [state, action] = useActionState(updateProfile, {});
  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="full_name">Nama lengkap</Label>
        <Input id="full_name" name="full_name" autoComplete="name" defaultValue={fullName} required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="timezone">Zona waktu</Label>
        <select id="timezone" name="timezone" className={fieldClass} defaultValue={timezone}>
          {TIMEZONES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <FormMessage state={state} />
      <SubmitButton className="justify-self-start max-sm:w-full">Simpan profil</SubmitButton>
    </form>
  );
}

export function CopyLink({ url }: { url: string }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Label htmlFor="share-url" className="sr-only">
        Tautan laporan
      </Label>
      <Input id="share-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 font-mono text-xs sm:text-sm" />
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="max-sm:w-full"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          toast.success("Tautan disalin.");
        }}
      >
        <Copy aria-hidden /> Salin
      </Button>
    </div>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteAccount, {});
  const [confirm, setConfirm] = useState("");
  return (
    <form action={action} className="grid gap-3">
      <div className="grid w-full gap-1.5 sm:max-w-xs">
        <Label htmlFor="confirm">Ketik HAPUS untuk mengonfirmasi</Label>
        <Input id="confirm" name="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
      </div>
      <FormMessage state={state} />
      <SubmitButton variant="destructive" className="justify-self-start max-sm:w-full" pendingText="Menghapus…">
        Hapus akun dan semua data
      </SubmitButton>
    </form>
  );
}

const AVATAR_SIZE = 256;

/** Potong tengah jadi persegi dan perkecil ke 256 px di browser; unggahan jadi puluhan KB saja. */
async function resizeAvatar(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file); // orientasi EXIF ikut diterapkan
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();
  // Browser tanpa encoder WebP (Safari lama) mengembalikan PNG; server menerima keduanya.
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
  if (!blob) throw new Error("encode");
  return blob;
}

export function AvatarForm({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  const [url, setUrl] = useState(avatarUrl);
  const [preview, setPreview] = useState<string | null>(null);
  const [state, setState] = useState<AvatarState>({});
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  // Lepaskan object URL pratinjau saat diganti atau komponen dilepas.
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    let blob: Blob;
    try {
      blob = await resizeAvatar(file);
    } catch {
      setState({ error: "Foto tidak bisa dibaca. Pakai file JPG, PNG, atau WebP." });
      return;
    }
    setPreview(URL.createObjectURL(blob));
    const data = new FormData();
    data.set("avatar", new File([blob], `avatar.${blob.type.split("/")[1]}`, { type: blob.type }));
    startTransition(async () => {
      const result = await updateAvatar({}, data);
      setState(result);
      if (result.ok) {
        setUrl(result.url ?? null);
        toast.success("Foto profil diperbarui.");
      }
      setPreview(null);
    });
  }

  function onRemove() {
    startTransition(async () => {
      const result = await removeAvatar();
      setState(result);
      if (result.ok) setUrl(null);
    });
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative">
          <UserAvatar name={name} src={preview ?? url} className="size-20 text-xl" />
          {pending ? (
            <span className="absolute inset-0 grid place-items-center rounded-full bg-background/60" role="status" aria-label="Menyimpan foto">
              <Loader2 className="size-5 animate-spin" aria-hidden />
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            id="avatar"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={pending}
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = ""; // file yang sama bisa dipilih ulang
            }}
          />
          <Button type="button" variant="outline" disabled={pending} className="max-sm:h-10" onClick={() => input.current?.click()}>
            <Camera aria-hidden /> {url ? "Ganti foto" : "Unggah foto"}
          </Button>
          {url ? (
            <Button type="button" variant="ghost" disabled={pending} className="max-sm:h-10" onClick={onRemove}>
              <Trash2 aria-hidden /> Hapus foto
            </Button>
          ) : null}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">JPG, PNG, atau WebP. Foto dipotong persegi dan diperkecil otomatis sebelum diunggah.</p>
      {state.error ? <FormMessage state={{ error: state.error }} /> : null}
    </div>
  );
}
