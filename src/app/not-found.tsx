import Link from "next/link";
import { UtensilsCrossed } from "lucide-react";
import { BrandName } from "@/components/BrandName";
import { Container } from "@/components/Container";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex flex-1 items-center py-12">
        <Container>
          <div className="mx-auto max-w-lg rounded-2xl border border-border bg-surface p-8 text-center shadow-sm sm:p-12">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-brand-to">
              <UtensilsCrossed className="h-6 w-6" />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-brand-to">
              404 · Page Not Found
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
              We couldn&apos;t find that page
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              This item may have been removed or is no longer available on{" "}
              <BrandName as="span" />.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/catalog"
                className="brand-gradient-bg inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
              >
                Browse catalog
              </Link>
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                Back to home
              </Link>
            </div>
          </div>
        </Container>
      </main>
    </div>
  );
}
