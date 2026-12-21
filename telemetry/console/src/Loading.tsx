import { Skeleton } from "@/components/ui/skeleton";

export function ConsoleLoading() {
  return (
    <div role="status" aria-label="Opening console" className="flex h-svh">
      <aside aria-hidden className="hidden w-[13.5rem] shrink-0 space-y-5 border-r bg-sidebar px-4 py-3.5 md:block">
        <Skeleton className="h-4 w-28" />
        <div className="space-y-1.5">
          <Skeleton className="h-7 w-full" />
          <Skeleton className="h-7 w-full" />
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div aria-hidden className="h-11 border-b" />
        <div className="p-3 sm:p-4">
          <OverviewSkeleton />
        </div>
      </div>
      <span className="sr-only">Opening console…</span>
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div role="status" aria-label="Loading telemetry" className="grid gap-3 xl:grid-cols-12">
      <span className="sr-only">Loading telemetry…</span>
      <div className="grid gap-3 xl:col-span-12 2xl:grid-cols-[4fr_5fr]">
        {[4, 5].map((cells) => (
          <div key={cells} className="grid gap-px overflow-hidden rounded-xl border bg-border" style={{ gridTemplateColumns: `repeat(${cells}, minmax(0, 1fr))` }}>
            {Array.from({ length: cells }, (_, i) => (
              <div key={i} className="space-y-2 bg-card px-3.5 py-3">
                <Skeleton className="h-3 w-16 max-w-full" />
                <Skeleton className="h-5 w-12 max-w-full" />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="space-y-4 rounded-xl border bg-card p-3.5 xl:col-span-8">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-52 w-full" />
      </div>
      <div className="grid gap-3 xl:col-span-4">
        {[0, 1].map((i) => (
          <div key={i} className="space-y-3 rounded-xl border bg-card p-3.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TableSkeleton({ columns = 5, rows = 4 }: { columns?: number; rows?: number }) {
  return (
    <div role="status" aria-label="Loading events" className="overflow-hidden rounded-xl border bg-card">
      <span className="sr-only">Loading events…</span>
      <div className="flex h-8 items-center gap-6 border-b px-3.5">
        {Array.from({ length: columns }, (_, i) => (
          <Skeleton key={i} className="h-2.5 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-9 items-center gap-6 border-b px-3.5 last:border-0">
          {Array.from({ length: columns }, (_, j) => (
            <Skeleton key={j} className="h-3 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}
