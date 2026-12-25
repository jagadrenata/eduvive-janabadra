import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block animate-pulse rounded-lg bg-muted motion-reduce:animate-none", className)} />;
}

/** Kerangka halaman saat data server masih dimuat (loading.tsx). */
export function PageLoading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div role="status" aria-live="polite" className="grid gap-5">
      <span className="sr-only">Memuat {title}…</span>
      <div className="grid gap-2" aria-hidden>
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-56 max-w-full motion-reduce:animate-none" />
        {description ? <Skeleton className="h-4 w-80 max-w-full" /> : null}
      </div>
      {children}
    </div>
  );
}

export function CardSkeleton({ className, lines = 3 }: { className?: string; lines?: number }) {
  return (
    <div aria-hidden className={cn("surface grid gap-3 rounded-2xl p-4 sm:p-5", className)}>
      <Skeleton className="h-4 w-32" />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn("h-3", i === lines - 1 ? "w-2/3" : "w-full")} />
      ))}
    </div>
  );
}
