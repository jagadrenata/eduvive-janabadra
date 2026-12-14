"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormMessage, type ActionState } from "@/components/common";
import { cn } from "@/lib/utils";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

export const fieldClass =
  "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

function Buttons({ submitLabel, backHref }: { submitLabel: string; backHref?: string }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-6">
      {backHref ? (
        <Button asChild variant="ghost">
          <Link href={backHref}>
            <ArrowLeft aria-hidden /> Kembali
          </Link>
        </Button>
      ) : (
        <span />
      )}
      <div className="flex gap-2">
        <Button type="submit" name="intent" value="draft" variant="outline" size="lg" disabled={pending} formNoValidate>
          Simpan draf
        </Button>
        <Button type="submit" name="intent" value="next" size="lg" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}

/** Form langkah wizard: state klien dikirim sebagai JSON di field "payload". */
export function WizardForm({ action, payload, children, submitLabel = "Simpan & lanjut", backHref, className, validate }: {
  action: Action;
  payload: unknown;
  children: React.ReactNode;
  submitLabel?: string;
  backHref?: string;
  className?: string;
  /** Validasi di browser sebelum "Simpan & lanjut"; kembalikan false untuk membatalkan kirim. */
  validate?: () => boolean;
}) {
  const [state, formAction] = useActionState(action, {});
  useEffect(() => {
    if (state.message) toast.success(state.message);
  }, [state]);

  return (
    <form
      action={formAction}
      className={cn("grid gap-8", className)}
      onSubmit={(e) => {
        const intent = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
        if (intent === "next" && validate && !validate()) e.preventDefault();
      }}
    >
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />
      {children}
      {state.error ? <FormMessage state={{ error: state.error }} /> : null}
      <Buttons submitLabel={submitLabel} backHref={backHref} />
    </form>
  );
}

export function StepIntro({ step, title, children }: { step: number; title: string; children?: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wide text-primary">Langkah {step} dari 5</p>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      {children ? <div className="max-w-prose space-y-2 text-muted-foreground">{children}</div> : null}
    </div>
  );
}

export function newId() {
  return crypto.randomUUID();
}
