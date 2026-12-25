import { PageLoading, Skeleton } from "@/components/page-skeleton";

export default function TodayLoading() {
  return (
    <PageLoading title="Hari ini" description="Checklist taktik hari ini">
      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-16 min-w-[3.35rem] rounded-xl" />
        ))}
      </div>
      <div className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-hidden>
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-2 w-full" />
      </div>
      <div className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-hidden>
        <Skeleton className="h-4 w-40" />
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="flex items-start gap-3">
            <Skeleton className="size-11 shrink-0 rounded-xl" />
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-40" />
            </div>
          </div>
        ))}
      </div>
    </PageLoading>
  );
}
