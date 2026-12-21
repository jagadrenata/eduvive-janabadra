"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage, type ActionState } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { adminAccountAction } from "../actions";

const COPY = {
  ban: { trigger: "Nonaktifkan", title: "Nonaktifkan akun", body: "Pengguna tidak bisa masuk sampai diaktifkan kembali. Data tetap tersimpan." },
  unban: { trigger: "Aktifkan", title: "Aktifkan kembali akun", body: "Pengguna bisa masuk lagi." },
  delete: { trigger: "Hapus", title: "Hapus akun permanen", body: "Akun dan seluruh data rencananya dihapus. Lakukan hanya atas permintaan pengguna." },
};

export function AccountAction({ action, userId, email }: { action: keyof typeof COPY; userId: string; email: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(async (prev: ActionState, formData: FormData) => {
    const result = await adminAccountAction(prev, formData);
    if (result.ok) {
      toast.success(result.message);
      setOpen(false);
    }
    return result;
  }, {});
  const copy = COPY[action];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={action === "delete" ? "destructive" : "outline"} size="sm" className="max-sm:h-10">
          {copy.trigger}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>
            {email}. {copy.body}
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <input type="hidden" name="action" value={action} />
          <input type="hidden" name="user_id" value={userId} />
          <input type="hidden" name="email" value={email} />
          <div className="grid gap-1.5">
            <Label htmlFor={`reason-${action}-${userId}`}>Alasan (dicatat di audit log)</Label>
            <Textarea id={`reason-${action}-${userId}`} name="reason" rows={3} minLength={3} required />
          </div>
          <FormMessage state={state.error ? state : undefined} />
          <DialogFooter>
            <SubmitButton variant={action === "delete" ? "destructive" : "default"}>{copy.trigger}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
