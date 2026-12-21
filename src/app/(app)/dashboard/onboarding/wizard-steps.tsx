"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { WIZARD_STEPS } from "@/lib/constants";

export function WizardSteps({ reached, current }: { reached: number; current: string }) {
  return (
    <nav aria-label="Langkah penyusunan rencana">
      <ol className="scrollbar-none -mx-1 flex items-center gap-1 overflow-x-auto px-1 pb-0.5 text-xs sm:flex-wrap sm:gap-2 sm:text-sm">
        {WIZARD_STEPS.map((step, i) => {
          const n = i + 1;
          const isCurrent = current === step.slug;
          const done = n < reached && !isCurrent;
          const enabled = n <= reached;
          const content = (
            <span
              className={cn(
                "flex min-h-10 items-center gap-1.5 rounded-xl px-2.5 py-1.5 transition-colors sm:min-h-9",
                isCurrent && "bg-primary text-primary-foreground",
                !isCurrent && enabled && "text-foreground hover:bg-muted",
                !enabled && "text-muted-foreground",
              )}
            >
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border text-[11px] font-semibold tabular", isCurrent && "border-primary-foreground/40")}>
                {done ? <Check className="size-3" aria-hidden /> : n}
              </span>
              <span className="hidden sm:inline">{step.label}</span>
            </span>
          );
          return (
            <li key={step.slug}>
              {enabled ? (
                <Link href={`/dashboard?langkah=${step.slug}`} aria-current={isCurrent ? "step" : undefined} aria-label={`Langkah ${n}: ${step.label}`}>
                  {content}
                </Link>
              ) : (
                <span aria-disabled="true" aria-label={`Langkah ${n}: ${step.label}, belum tersedia`}>{content}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
