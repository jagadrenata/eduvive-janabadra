"use client";

import { useActionState } from "react";
import { ArrowRight, Check, CircleCheck, CircleDollarSign, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/common";
import { PACKAGE_CATALOG, packageFeatureList } from "@/lib/packages";
import { completePackageStep } from "./actions";

const freeDef = PACKAGE_CATALOG.free;

export function FreePackageCard({ currentCode }: { currentCode: string }) {
  const [state, action, pending] = useActionState(completePackageStep, {});
  const isCurrent = currentCode === "free";
  const onPaid = currentCode !== "free";

  return (
    <article className="surface grid content-start gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="paket-free">
      <div className="flex items-start justify-between gap-2">
        <div className="grid gap-1">
          <h2 id="paket-free" className="section-title text-xl">
            {freeDef.name}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{freeDef.tagline}</p>
        </div>
        {isCurrent ? (
          <Badge className="shrink-0">
            <CircleCheck aria-hidden /> Aktif
          </Badge>
        ) : onPaid ? (
          <Badge variant="outline" className="shrink-0">
            Dasar
          </Badge>
        ) : null}
      </div>
      <div className="grid gap-0.5">
        <p className="text-2xl font-bold tracking-[-0.03em] tabular">Rp0</p>
        <p className="text-xs text-muted-foreground">Tanpa biaya · tanpa EV Coin · fitur dasar</p>
      </div>
      <ul className="grid gap-2 text-sm">
        {packageFeatureList(freeDef).map((feature) => (
          <li key={feature} className="flex items-start gap-2 leading-snug">
            <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      <form action={action}>
        <Button type="submit" variant="outline" className="w-full" disabled={pending || onPaid}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : onPaid ? <CircleDollarSign aria-hidden /> : <ArrowRight aria-hidden />}
          {pending ? "Menyimpan…" : onPaid ? "Termasuk di paket berbayar" : "Lanjut dengan paket Free"}
        </Button>
      </form>
      <FormMessage state={state} />
    </article>
  );
}

export function PackageContinueButton() {
  const [state, action, pending] = useActionState(completePackageStep, {});
  return (
    <div className="grid gap-2">
      <form action={action}>
        <Button type="submit" size="lg" className="max-sm:w-full" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
          {pending ? "Menyimpan…" : "Lanjut pilih tanggal mulai"}
        </Button>
      </form>
      <FormMessage state={state} />
    </div>
  );
}
