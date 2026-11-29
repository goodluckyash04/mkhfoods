import { Container } from "@/components/Container";
import { SiteHeader } from "@/components/SiteHeader";

export default function CatalogLoading() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1 py-6 sm:py-8">
        <Container>
          <div className="mb-6 h-12 w-full animate-pulse rounded-2xl bg-surface-muted" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-80 animate-pulse rounded-2xl border border-border bg-surface"
              />
            ))}
          </div>
        </Container>
      </main>
    </div>
  );
}
