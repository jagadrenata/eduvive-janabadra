"use client";

import { useActionState, useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { TIMEZONES } from "@/lib/constants";
import { fieldClass } from "../../mulai/wizard-form";
import { deleteAccount, updateProfile } from "./actions";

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
      <SubmitButton className="justify-self-start">Simpan profil</SubmitButton>
    </form>
  );
}

export function CopyLink({ url }: { url: string }) {
  return (
    <div className="flex gap-2">
      <Label htmlFor="share-url" className="sr-only">
        Tautan laporan
      </Label>
      <Input id="share-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
      <Button
        type="button"
        variant="outline"
        size="lg"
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
      <div className="grid max-w-xs gap-1.5">
        <Label htmlFor="confirm">Ketik HAPUS untuk mengonfirmasi</Label>
        <Input id="confirm" name="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
      </div>
      <FormMessage state={state} />
      <SubmitButton variant="destructive" className="justify-self-start" pendingText="Menghapus…">
        Hapus akun dan semua data
      </SubmitButton>
    </form>
  );
}
