"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormMessage, type ActionState } from "@/components/common";
import { WIZARD_STEPS } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

export const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base shadow-[0_1px_2px_color-mix(in_oklch,var(--foreground)_4%,transparent)] outline-none transition-[border-color,box-shadow] hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 md:h-10 md:text-sm dark:bg-input/30";

function Buttons({ submitLabel, backHref }: { submitLabel: string; backHref?: string }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      {backHref ? (
        <Button asChild variant="ghost" className="max-sm:w-full">
          <Link href={backHref}>
            <ArrowLeft aria-hidden /> Kembali
          </Link>
        </Button>
      ) : (
        <span className="hidden sm:block" />
      )}
      <div className="grid grid-cols-2 gap-2 sm:flex">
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
    <div className="space-y-2.5">
      <p className="text-[11px] font-semibold tracking-[0.12em] text-primary uppercase">Langkah {step} dari {WIZARD_STEPS.length}</p>
      <h1 className="display-title text-2xl text-balance sm:text-3xl">{title}</h1>
      {children ? <div className="max-w-prose space-y-2 text-sm leading-relaxed text-muted-foreground sm:text-base">{children}</div> : null}
    </div>
  );
}

export function newId() {
  return crypto.randomUUID();
}
