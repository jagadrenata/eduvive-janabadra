import { CardSkeleton, PageLoading, Skeleton } from "@/components/page-skeleton";

export default function DashboardLoading() {
  return (
    <PageLoading title="Dashboard" description="Ringkasan siklus 12 minggu">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4" aria-hidden>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="surface grid gap-2 rounded-2xl p-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>
      <CardSkeleton className="min-h-48" lines={4} />
      <CardSkeleton className="min-h-56" lines={5} />
      <div className="grid gap-3 sm:grid-cols-2" aria-hidden>
        <CardSkeleton lines={3} />
        <CardSkeleton lines={3} />
      </div>
    </PageLoading>
  );
}
