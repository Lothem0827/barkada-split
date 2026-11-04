export function AppShellSkeleton() {
  return (
    <div className="flex min-h-dvh min-h-[calc(100dvh+env(safe-area-inset-bottom))] w-full flex-col bg-surface">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-transparent px-4 pt-[max(12px,env(safe-area-inset-top))] py-5">
        <div className="h-8 w-48 animate-pulse rounded-md bg-muted" />
        <div className="flex h-10 w-16 items-center gap-1 rounded-xl bg-card p-1">
          <div className="size-8 animate-pulse rounded-lg bg-muted" />
          <div className="size-4 animate-pulse rounded-sm bg-muted" />
        </div>
      </header>
      <main className="flex flex-1 flex-col gap-5 px-2 py-4 pb-40">
        <div className="flex flex-col gap-4 rounded-4xl bg-card p-6">
          <div className="h-5 w-28 animate-pulse rounded-md bg-muted" />
          <div className="h-10 w-40 animate-pulse rounded-md bg-muted" />
          <div className="h-4 w-full animate-pulse rounded-md bg-muted" />
          <div className="flex justify-between">
            <div className="h-4 w-24 animate-pulse rounded-md bg-muted" />
            <div className="h-4 w-24 animate-pulse rounded-md bg-muted" />
          </div>
        </div>
        <div className="flex items-center justify-between px-2">
          <div className="h-6 w-28 animate-pulse rounded-md bg-muted" />
          <div className="h-5 w-20 animate-pulse rounded-md bg-muted" />
        </div>
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex min-h-32 flex-col justify-between rounded-4xl bg-card p-6">
            <div className="flex justify-between gap-3">
              <div className="flex flex-col gap-2">
                <div className="h-5 w-32 animate-pulse rounded-md bg-muted" />
                <div className="h-3 w-20 animate-pulse rounded-md bg-muted" />
              </div>
              <div className="h-5 w-16 animate-pulse rounded-md bg-muted" />
            </div>
            <div className="flex items-end justify-between">
              <div className="h-5 w-28 animate-pulse rounded-md bg-muted" />
              <div className="h-8 w-16 animate-pulse rounded-md bg-muted" />
            </div>
          </div>
        ))}
      </main>
      <div className="fixed inset-x-0 bottom-0 z-20 flex gap-2 px-2 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="h-14 flex-1 animate-pulse rounded-full bg-muted" />
        <div className="h-14 flex-1 animate-pulse rounded-full bg-muted" />
      </div>
    </div>
  )
}
