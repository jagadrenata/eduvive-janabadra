import Link from "next/link";
import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { scoreStatus, STATUS_LABEL } from "@/lib/schedule";

export type ActionState = { error?: string; message?: string; ok?: boolean };

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-lg font-bold tracking-[-0.03em] outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
        className,
      )}
    >
      <span
        aria-hidden
        className="grid size-8 place-items-center rounded-[0.65rem] bg-primary text-[12px] font-extrabold leading-none tracking-tight text-primary-foreground shadow-sm shadow-primary/25 ring-1 ring-white/15 ring-inset"
      >
        12
      </span>
      <span className="text-[1.0625rem]">Eduvive</span>
    </Link>
  );
}

/** Pesan hasil aksi form. Error memakai role="alert" agar langsung dibacakan. */
export function FormMessage({ state }: { state?: ActionState }) {
  if (state?.error) {
    return (
      <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-label="Error" />
        <span className="leading-snug">{state.error}</span>
      </p>
    );
  }
  if (state?.message) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-xl border border-success/30 bg-success/8 px-3 py-2.5 text-sm">
        <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
        <span className="leading-snug">{state.message}</span>
      </p>
    );
  }
  return null;
}

const STATUS_CLASS = {
  baik: "border-success/35 bg-success/8 text-foreground",
  cukup: "border-warning/45 bg-warning/12 text-foreground",
  kurang: "border-destructive/35 bg-destructive/8 text-foreground",
} as const;

const DOT_CLASS = { baik: "bg-success", cukup: "bg-warning", kurang: "bg-destructive" } as const;

/** Skor + label teks; warna tidak pernah jadi satu-satunya penanda. */
export function ScoreBadge({ score, className }: { score: number | null; className?: string }) {
  if (score === null) {
    return (
      <span className={cn("inline-flex items-center rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground", className)}>
        Belum ada data
      </span>
    );
  }
  const status = scoreStatus(score);
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tabular", STATUS_CLASS[status], className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", DOT_CLASS[status])} />
      {score}% · {STATUS_LABEL[status]}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  eyebrow,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-border/80 pb-5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="grid gap-1.5">
        {eyebrow ? <div className="text-xs font-semibold tracking-[0.08em] text-primary uppercase">{eyebrow}</div> : null}
        <h1 className="text-[1.65rem] leading-[1.12] font-bold tracking-[-0.035em] sm:text-[2rem]">{title}</h1>
        {description ? <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-[0.9375rem]">{description}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

export function EmptyState({ text, action, icon }: { text: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border bg-card/60 p-6 sm:p-8">
      {icon ? <div className="text-muted-foreground">{icon}</div> : null}
      <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">{text}</p>
      {action}
    </div>
  );
}
