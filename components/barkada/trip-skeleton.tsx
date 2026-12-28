export function TripSkeleton() {
  return (
    <div className="flex min-h-dvh w-full flex-col bg-surface" aria-busy="true" aria-label="Loading trip">
      <div className="flex items-center justify-between px-4 py-5">
        <span className="size-10 animate-pulse rounded-header bg-card" />
        <div className="flex flex-col items-center gap-2">
          <span className="h-5 w-32 animate-pulse rounded-full bg-card" />
          <span className="h-3 w-20 animate-pulse rounded-full bg-card" />
        </div>
        <span className="size-10 animate-pulse rounded-header bg-card" />
      </div>
      <div className="flex flex-col gap-4 px-2 pt-2">
        <div className="mx-auto h-5 w-36 animate-pulse rounded-full bg-card" />
        <div className="h-11 w-full animate-pulse rounded-2xl bg-card" />
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="flex flex-col gap-4 rounded-4xl bg-card p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="size-12 shrink-0 animate-pulse rounded-2xl bg-muted" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <span className="h-4 w-2/3 animate-pulse rounded-full bg-muted" />
                  <span className="h-3 w-1/2 animate-pulse rounded-full bg-muted" />
                </div>
              </div>
              <span className="h-5 w-16 shrink-0 animate-pulse rounded-full bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
