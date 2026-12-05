export function CatalogSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading catalog">
      {/* Mobile sticky bar skeleton (<= 88px total) */}
      <div className="-mx-4 border-b border-border/70 bg-surface md:hidden">
        <div className="flex h-12 items-center justify-between px-4">
          <div className="h-8 w-8 animate-pulse rounded-lg bg-surface-muted motion-reduce:animate-none" />
          <div className="flex items-center gap-1.5">
            <div className="h-9 w-9 animate-pulse rounded-xl bg-surface-muted motion-reduce:animate-none" />
            <div className="h-9 w-9 animate-pulse rounded-xl bg-surface-muted motion-reduce:animate-none" />
            <div className="h-9 w-12 animate-pulse rounded-xl bg-surface-muted motion-reduce:animate-none" />
          </div>
        </div>
        <div className="flex h-10 items-center gap-2 px-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-7 w-20 shrink-0 animate-pulse rounded-full bg-surface-muted motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>

      {/* Desktop toolbar + category chips skeleton */}
      <div className="hidden space-y-3 md:block">
        <div className="flex items-center gap-2.5">
          <div className="h-10 flex-1 animate-pulse rounded-xl bg-surface-muted motion-reduce:animate-none" />
          <div className="h-10 w-40 animate-pulse rounded-xl bg-surface-muted motion-reduce:animate-none" />
          <div className="h-10 w-24 animate-pulse rounded-xl bg-surface-muted motion-reduce:animate-none" />
          <div className="h-10 w-20 animate-pulse rounded-xl bg-surface-muted motion-reduce:animate-none" />
        </div>
        <div className="flex gap-2 border-b border-border/60 pb-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-9 w-24 shrink-0 animate-pulse rounded-full bg-surface-muted motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>

      {/* Section + fluid cards skeleton */}
      <div className="space-y-4">
        <div className="flex items-baseline gap-2 border-b border-border/60 pb-1.5">
          <div className="h-5 w-28 animate-pulse rounded bg-surface-muted motion-reduce:animate-none" />
          <div className="h-4 w-6 animate-pulse rounded bg-surface-muted motion-reduce:animate-none" />
        </div>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="flex max-w-[280px] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xs"
            >
              <div className="mx-2 mt-2 aspect-4/3 animate-pulse rounded-xl bg-surface-muted motion-reduce:animate-none" />
              <div className="space-y-2 p-2.5 sm:p-3">
                <div className="h-4 w-3/4 animate-pulse rounded bg-surface-muted motion-reduce:animate-none" />
                <div className="h-3 w-full animate-pulse rounded bg-surface-muted motion-reduce:animate-none" />
                <div className="flex gap-1">
                  <div className="h-5 w-16 animate-pulse rounded-md bg-surface-muted motion-reduce:animate-none" />
                  <div className="h-5 w-14 animate-pulse rounded-md bg-surface-muted motion-reduce:animate-none" />
                </div>
                <div className="flex items-center justify-between border-t border-border/60 pt-2">
                  <div className="h-5 w-14 animate-pulse rounded bg-surface-muted motion-reduce:animate-none" />
                  <div className="h-8 w-16 animate-pulse rounded-full bg-surface-muted motion-reduce:animate-none" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
