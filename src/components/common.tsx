import Link from "next/link";
import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { scoreStatus, STATUS_LABEL } from "@/lib/schedule";

export type ActionState = { error?: string; message?: string; ok?: boolean };

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <span aria-hidden className="grid size-6 place-items-center rounded-md bg-primary text-[11px] font-bold text-primary-foreground">
        12
      </span>
      Eduvive
    </Link>
  );
}

/** Pesan hasil aksi form. Error memakai role="alert" agar langsung dibacakan. */
export function FormMessage({ state }: { state?: ActionState }) {
  if (state?.error) {
    return (
      <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-label="Error" />
        {state.error}
      </p>
    );
  }
  if (state?.message) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-md border border-success/30 bg-success/5 px-3 py-2 text-sm">
        <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
        {state.message}
      </p>
    );
  }
  return null;
}

const STATUS_CLASS = {
  baik: "border-success/40 bg-success/10 text-foreground",
  cukup: "border-warning/50 bg-warning/15 text-foreground",
  kurang: "border-destructive/40 bg-destructive/10 text-foreground",
} as const;

const DOT_CLASS = { baik: "bg-success", cukup: "bg-warning", kurang: "bg-destructive" } as const;

/** Skor + label teks; warna tidak pernah jadi satu-satunya penanda. */
export function ScoreBadge({ score, className }: { score: number | null; className?: string }) {
  if (score === null) {
    return <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-xs text-muted-foreground", className)}>Belum ada data</span>;
  }
  const status = scoreStatus(score);
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium tabular", STATUS_CLASS[status], className)}>
      <span aria-hidden className={cn("size-2 rounded-full", DOT_CLASS[status])} />
      {score}% · {STATUS_LABEL[status]}
    </span>
  );
}

export function PageHeader({ title, description, children }: { title: string; description?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function EmptyState({ text, action }: { text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-6">
      <p className="text-sm text-muted-foreground">{text}</p>
      {action}
    </div>
  );
}
