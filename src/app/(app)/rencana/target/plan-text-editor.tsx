"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PlanTextFields } from "@/components/plan-text-fields";
import { savePlanText } from "./actions";

export function PlanTextEditor({ initialText }: { initialText: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function apply() {
    setError(null);
    startTransition(async () => {
      const result = await savePlanText(draft);
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  }

  return (
    <PlanTextFields
      value={draft}
      onChange={(value) => {
        setDraft(value);
        if (error) setError(null);
      }}
      error={error}
      footer={
        <>
          <Button type="button" onClick={apply} disabled={pending || !draft.trim()} className="max-sm:w-full">
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
            {pending ? "Menyimpan…" : "Terapkan teks"}
          </Button>
          <span className="text-xs text-muted-foreground">Target dan taktik yang ditulis di sini langsung tersimpan ke rencana.</span>
        </>
      }
    />
  );
}
