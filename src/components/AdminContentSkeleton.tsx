export function AdminContentSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading section">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-44 animate-pulse rounded-xl bg-surface-muted motion-reduce:animate-none" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-lg bg-surface-muted motion-reduce:animate-none" />
        </div>
        <div className="h-10 w-28 shrink-0 animate-pulse rounded-xl bg-surface-muted motion-reduce:animate-none" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-2xl border border-border bg-surface p-4 motion-reduce:animate-none"
          />
        ))}
      </div>

      <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface p-5 motion-reduce:animate-none" />
    </div>
  );
}
