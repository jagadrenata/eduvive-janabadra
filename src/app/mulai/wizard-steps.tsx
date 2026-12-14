"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { WIZARD_STEPS } from "@/lib/constants";

export function WizardSteps({ reached }: { reached: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Langkah penyusunan rencana">
      <ol className="flex items-center gap-1 text-xs sm:gap-2 sm:text-sm">
        {WIZARD_STEPS.map((step, i) => {
          const n = i + 1;
          const current = pathname === `/mulai/${step.slug}`;
          const done = n < reached && !current;
          const enabled = n <= reached;
          const content = (
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-1",
                current && "bg-primary text-primary-foreground",
                !current && enabled && "text-foreground hover:bg-muted",
                !enabled && "text-muted-foreground",
              )}
            >
              <span className={cn("grid size-5 place-items-center rounded-full border text-[11px] tabular", current && "border-primary-foreground/40")}>
                {done ? <Check className="size-3" aria-hidden /> : n}
              </span>
              <span className="hidden sm:inline">{step.label}</span>
            </span>
          );
          return (
            <li key={step.slug}>
              {enabled ? (
                <Link href={`/mulai/${step.slug}`} aria-current={current ? "step" : undefined} aria-label={`Langkah ${n}: ${step.label}`}>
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
