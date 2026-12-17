"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fixVision } from "@/app/(app)/peta-visi/actions";

export function VisionFixButton({ disabled, fixed }: { disabled: boolean; fixed: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (fixed) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-success/40 bg-success/10 px-2.5 py-1 text-xs font-medium">
        <ShieldCheck className="size-3.5 text-success" aria-hidden /> Visi sudah fix
      </span>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      disabled={disabled || pending}
      onClick={() => {
        if (!window.confirm("Kunci visimu? Setelah dikunci, visi dan peta tidak bisa diubah lagi pada siklus ini.")) return;
        startTransition(async () => {
          const result = await fixVision();
          if (result.ok) {
            toast.success("Visi dikunci. Kamu bisa lanjut ke surat komitmen.");
            router.refresh();
          } else toast.error(result.error);
        });
      }}
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <LockKeyhole aria-hidden />}
      {pending ? "Mengunci…" : "Visi fix"}
    </Button>
  );
}
