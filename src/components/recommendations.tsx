import Link from "next/link";
import { ArrowRight, CircleCheck, Lightbulb, TriangleAlert } from "lucide-react";
import type { Insight } from "@/lib/insights";
import { cn } from "@/lib/utils";

const TONE = {
  warning: { icon: TriangleAlert, box: "border-warning/50 bg-warning/10", iconClass: "text-warning" },
  success: { icon: CircleCheck, box: "border-success/40 bg-success/10", iconClass: "text-success" },
  info: { icon: Lightbulb, box: "bg-card", iconClass: "text-primary" },
} as const;

/** Daftar saran dari mesin rekomendasi berbasis aturan. */
export function Recommendations({ insights, title = "Rekomendasi untukmu", caption }: { insights: Insight[]; title?: string; caption?: string }) {
  if (!insights.length) return null;
  return (
    <section className="grid gap-3" aria-labelledby="rekomendasi">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="rekomendasi" className="section-title text-lg">
          {title}
        </h2>
        {caption ? <p className="text-xs text-muted-foreground">{caption}</p> : null}
      </div>
      <ul className="grid gap-2">
        {insights.map((insight) => (
          <RecommendationItem key={insight.id} insight={insight} />
        ))}
      </ul>
    </section>
  );
}

export function RecommendationItem({ insight, as: Tag = "li" }: { insight: Insight; as?: "li" | "div" }) {
  const tone = TONE[insight.tone];
  const Icon = tone.icon;
  return (
    <Tag className={cn("flex items-start gap-3 rounded-2xl border p-3.5 text-sm shadow-[0_1px_2px_color-mix(in_oklch,var(--foreground)_4%,transparent)] sm:p-4", tone.box)} role={insight.tone === "warning" && Tag === "div" ? "status" : undefined}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", tone.iconClass)} aria-hidden />
      <div className="grid flex-1 gap-1">
        <p className="font-medium text-pretty">{insight.title}</p>
        <p className="text-pretty text-muted-foreground">{insight.body}</p>
        {insight.href && insight.cta ? (
          <Link href={insight.href} className="inline-flex min-h-10 items-center gap-1 justify-self-start font-medium text-primary underline-offset-4 hover:underline">
            {insight.cta} <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        ) : null}
      </div>
    </Tag>
  );
}
