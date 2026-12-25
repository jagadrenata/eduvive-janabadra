import { CardSkeleton, PageLoading, Skeleton } from "@/components/page-skeleton";

export default function ScoreLoading() {
  return (
    <PageLoading title="Skor eksekusi" description="Grafik dan rincian skor mingguan">
      <div className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-hidden>
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
      <div className="grid gap-2" aria-hidden>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="surface flex items-center justify-between gap-3 rounded-2xl p-4">
            <div className="grid gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
            <Skeleton className="h-7 w-16 rounded-full" />
          </div>
        ))}
      </div>
      <CardSkeleton lines={4} />
    </PageLoading>
  );
}
